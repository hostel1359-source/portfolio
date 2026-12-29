"""Sync portfolio project entries in src/data/projects.ts from GitHub.

Usage:
    py src/data/fetcher.py               # Fetch live repos for mnvvshu and update projects.ts
    py src/data/fetcher.py --dry-run     # Print synced summary without writing files
    py src/data/fetcher.py --username X  # Override target GitHub username
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

DEFAULT_USERNAME = "mnvvshu"
PROJECTS_TS_PATH = Path(__file__).resolve().parent / "projects.ts"

LANGUAGE_ACCENTS: dict[str, str] = {
    "TypeScript": "#4f9cf5",
    "Python": "#0ea5e9",
    "Go": "#00add8",
    "Rust": "#ea580c",
    "JavaScript": "#eab308",
    "Batchfile": "#8b5cf6",
    "PowerShell": "#6366f1",
    "HTML": "#f97316",
    "CSS": "#ec4899",
}

LANGUAGE_ICONS: dict[str, str] = {
    "TypeScript": "⚡",
    "Python": "🐍",
    "Go": "⚙️",
    "Rust": "🦀",
    "JavaScript": "✨",
    "Batchfile": "🚀",
}

ACCENT_PALETTE = [
    "#287a55",
    "#0ea5e9",
    "#4f9cf5",
    "#00add8",
    "#7c3aed",
    "#ec4899",
    "#f59e0b",
    "#38bdf8",
    "#8b5cf6",
]


def github_get(url: str, token: str | None = None) -> Any:
    """Perform an authenticated or public GitHub REST API GET request."""
    headers = {
        "Accept": "application/vnd.github+json",
        "User-Agent": "portfolio-github-fetcher/1.0",
    }
    if token:
        headers["Authorization"] = f"Bearer {token}"

    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req, timeout=20) as resp:
        return json.loads(resp.read().decode("utf-8"))


def slugify_repo_id(name: str) -> str:
    """Normalize a GitHub repository name into a kebab-case project ID."""
    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    return slug or name.lower()


def parse_existing_projects(ts_path: Path) -> dict[str, dict[str, Any]]:
    """Extract curated fields from existing projects.ts keyed by githubUrl (lowercase)."""
    if not ts_path.exists():
        return {}

    content = ts_path.read_text(encoding="utf-8")
    array_match = re.search(r"export const PROJECTS:\s*Project\[\]\s*=\s*\[(.*?)\n\];", content, flags=re.DOTALL)
    body = array_match.group(1) if array_match else content
    object_blocks = re.split(r"\n\s{2}\},", body)
    existing: dict[str, dict[str, Any]] = {}

    for block in object_blocks:
        url_match = re.search(r"githubUrl:\s*'([^']+)'", block)
        if not url_match:
            continue
        github_url = url_match.group(1).rstrip("/").lower()

        def grab_str(field: str) -> str | None:
            m = re.search(
                rf"{field}:\s*(?:\n\s*)?'((?:\\'|[^'])*)'",
                block,
                flags=re.DOTALL,
            )
            if not m:
                m = re.search(
                    rf'{field}:\s*(?:\n\s*)?"((?:\\"|[^"])*)"',
                    block,
                    flags=re.DOTALL,
                )
            if not m:
                return None
            return m.group(1).replace("\\'", "'").replace('\\"', '"')

        def grab_str_list(field: str) -> list[str]:
            m = re.search(rf"{field}:\s*\[([^\]]*)\]", block, flags=re.DOTALL)
            if not m:
                return []
            return [s.replace("\\'", "'") for s in re.findall(r"'((?:\\'|[^'])*)'", m.group(1))]

        proof_match = re.search(
            r"proof:\s*\{\s*value:\s*'([^']*)',\s*label:\s*'([^']*)'\s*\}",
            block,
            flags=re.DOTALL,
        )
        proof = (
            {"value": proof_match.group(1), "label": proof_match.group(2)}
            if proof_match
            else None
        )

        featured_match = re.search(r"featured:\s*(true|false)", block)
        featured = featured_match.group(1) == "true" if featured_match else False

        existing[github_url] = {
            "id": grab_str("id"),
            "title": grab_str("title"),
            "description": grab_str("description"),
            "longDescription": grab_str("longDescription"),
            "problem": grab_str("problem"),
            "how": grab_str_list("how"),
            "command": grab_str("command"),
            "proof": proof,
            "category": grab_str("category"),
            "featured": featured,
            "technologies": grab_str_list("technologies"),
            "liveUrl": grab_str("liveUrl"),
            "accentColor": grab_str("accentColor"),
            "icon": grab_str("icon"),
        }

    return existing


def ts_quote(value: str) -> str:
    """Safely single-quote a string for TypeScript source output."""
    escaped = value.replace("\\", "\\\\").replace("'", "\\'").replace("\n", " ").strip()
    return f"'{escaped}'"


def infer_category(name: str, desc: str, lang: str) -> str:
    lower = f"{name} {desc}".lower()
    if any(k in lower for k in ("agent", "ai", "mcp", "autoforge", "devos")):
        return "ai"
    if any(k in lower for k in ("solana", "memecoin", "defi", "crypto")):
        return "web3"
    if any(k in lower for k in ("windows", "batch", "tuner", "potatoboost")) or lang == "Batchfile":
        return "windows"
    return "systems"


def build_project_entry(
    repo: dict[str, Any],
    languages: list[str],
    existing: dict[str, Any] | None,
    index: int,
) -> dict[str, Any]:
    """Merge live GitHub repo metadata with curated local portfolio metadata."""
    name: str = repo["name"]
    primary_lang: str = repo.get("language") or (languages[0] if languages else "Code")
    raw_desc: str = (repo.get("description") or f"{name} — open-source repository.").strip()
    short_desc = raw_desc.rstrip(".")
    pushed_at: str = (repo.get("pushed_at") or repo.get("updated_at") or "")[:10]
    topics: list[str] = [t.title() if len(t) > 3 else t.upper() for t in (repo.get("topics") or [])]

    curated = existing or {}
    techs = curated.get("technologies") or []
    if not techs:
        merged_techs: list[str] = []
        for item in [primary_lang, *languages, *topics]:
            if item and item not in merged_techs:
                merged_techs.append(item)
        techs = merged_techs[:6] or ["Open Source"]

    entry: dict[str, Any] = {
        "id": curated.get("id") or slugify_repo_id(name),
        "title": curated.get("title") or name,
        "description": curated.get("description") or short_desc,
        "longDescription": curated.get("longDescription") or raw_desc,
        "problem": curated.get("problem"),
        "how": curated.get("how") or [],
        "command": curated.get("command"),
        "proof": curated.get("proof"),
        "category": curated.get("category") or infer_category(name, raw_desc, primary_lang),
        "featured": bool(curated.get("featured", False)),
        "technologies": techs,
        "githubUrl": repo["html_url"],
        "accentColor": curated.get("accentColor")
        or LANGUAGE_ACCENTS.get(primary_lang)
        or ACCENT_PALETTE[index % len(ACCENT_PALETTE)],
        "icon": curated.get("icon") or LANGUAGE_ICONS.get(primary_lang, "📦"),
        "language": primary_lang,
        "stars": int(repo.get("stargazers_count") or 0),
        "updatedAt": pushed_at,
    }
    homepage = (repo.get("homepage") or "").strip()
    live_url = curated.get("liveUrl") or (homepage if homepage.startswith("http") else None)
    if live_url:
        entry["liveUrl"] = live_url

    return entry


def render_projects_ts(projects: list[dict[str, Any]]) -> str:
    """Render src/data/projects.ts source code."""
    lines = [
        "export type ProjectCategory = 'ai' | 'systems' | 'windows' | 'web3';",
        "",
        "export interface ProjectProof {",
        "  value: string;",
        "  label: string;",
        "}",
        "",
        "export interface Project {",
        "  id: string;",
        "  title: string;",
        "  description: string;",
        "  longDescription: string;",
        "  problem?: string;",
        "  how?: string[];",
        "  command?: string;",
        "  proof?: ProjectProof;",
        "  category: ProjectCategory;",
        "  featured?: boolean;",
        "  technologies: string[];",
        "  githubUrl: string;",
        "  liveUrl?: string;",
        "  accentColor: string;",
        "  icon: string;",
        "  language?: string;",
        "  stars?: number;",
        "  updatedAt?: string;",
        "}",
        "",
        "export const PROJECTS: Project[] = [",
    ]

    for proj in projects:
        tech_items = ", ".join(ts_quote(t) for t in proj["technologies"])
        lines.extend(
            [
                "  {",
                f"    id: {ts_quote(proj['id'])},",
                f"    title: {ts_quote(proj['title'])},",
                f"    description: {ts_quote(proj['description'])},",
                "    longDescription:",
                f"      {ts_quote(proj['longDescription'])},",
            ]
        )
        if proj.get("problem"):
            lines.append("    problem:")
            lines.append(f"      {ts_quote(proj['problem'])},")
        if proj.get("how"):
            lines.append("    how: [")
            for step in proj["how"]:
                lines.append(f"      {ts_quote(step)},")
            lines.append("    ],")
        if proj.get("command"):
            lines.append(f"    command: {ts_quote(proj['command'])},")
        if proj.get("proof"):
            lines.append(
                f"    proof: {{ value: {ts_quote(proj['proof']['value'])}, label: {ts_quote(proj['proof']['label'])} }},"
            )
        lines.extend(
            [
                f"    category: {ts_quote(proj['category'])},",
                f"    featured: {'true' if proj['featured'] else 'false'},",
                f"    technologies: [{tech_items}],",
                f"    githubUrl: {ts_quote(proj['githubUrl'])},",
            ]
        )
        if proj.get("liveUrl"):
            lines.append(f"    liveUrl: {ts_quote(proj['liveUrl'])},")
        lines.extend(
            [
                f"    accentColor: {ts_quote(proj['accentColor'])},",
                f"    icon: {ts_quote(proj['icon'])},",
                f"    language: {ts_quote(proj['language'])},",
                f"    stars: {proj['stars']},",
                f"    updatedAt: {ts_quote(proj['updatedAt'])},",
                "  },",
            ]
        )

    lines.append("];")
    lines.append("")
    lines.append("export const CORRIDOR_PROJECTS: Project[] = PROJECTS.filter((p) => p.featured).slice(0, 4);")
    lines.append("")
    return "\n".join(lines)


def sync_projects(username: str, dry_run: bool = False) -> list[dict[str, Any]]:
    """Fetch public non-profile repositories from GitHub and sync projects.ts."""
    token = os.environ.get("GITHUB_TOKEN") or None
    repos: list[dict[str, Any]] = github_get(
        f"https://api.github.com/users/{username}/repos?sort=pushed&per_page=100",
        token=token,
    )

    filtered = [
        r
        for r in repos
        if not r.get("archived") and not r.get("fork") and r.get("name", "").lower() != username.lower()
    ]
    filtered.sort(key=lambda r: (r.get("pushed_at") or r.get("updated_at") or ""), reverse=True)

    existing_map = parse_existing_projects(PROJECTS_TS_PATH)
    featured_count = sum(1 for v in existing_map.values() if v.get("featured"))
    synced: list[dict[str, Any]] = []

    for idx, repo in enumerate(filtered):
        key = repo["html_url"].rstrip("/").lower()
        curated = existing_map.get(key)
        langs: list[str] = []
        if not curated:
            try:
                lang_map = github_get(repo["languages_url"], token=token)
                langs = list(lang_map.keys())
            except urllib.error.URLError:
                langs = []
        entry = build_project_entry(repo, langs, curated, idx)
        if featured_count == 0 and idx < 4:
            entry["featured"] = True
        synced.append(entry)

    # Keep featured corridor doors first, followed by archived repos
    synced.sort(key=lambda p: (not p["featured"],))

    rendered = render_projects_ts(synced)
    if dry_run:
        print(f"[dry-run] Fetched {len(synced)} repositories for @{username}:")
        for p in synced:
            tag = "[DOOR]" if p["featured"] else "[ARCHIVE]"
            print(f"  {tag} {p['title']} ({p['language']}, updated {p['updatedAt']}) -> {p['githubUrl']}")
    else:
        PROJECTS_TS_PATH.write_text(rendered, encoding="utf-8")
        print(f"Updated {PROJECTS_TS_PATH} with {len(synced)} repositories from @{username}.")

    return synced


def main() -> int:
    parser = argparse.ArgumentParser(description="Sync portfolio projects.ts from GitHub.")
    parser.add_argument("--username", default=DEFAULT_USERNAME, help="GitHub username to fetch")
    parser.add_argument("--dry-run", action="store_true", help="Preview changes without modifying files")
    args = parser.parse_args()

    try:
        sync_projects(args.username, dry_run=args.dry_run)
        return 0
    except urllib.error.HTTPError as exc:
        print(f"GitHub API HTTP error {exc.code}: {exc.reason}", file=sys.stderr)
        return 1
    except urllib.error.URLError as exc:
        print(f"Network error contacting GitHub API: {exc.reason}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
