export type ProjectCategory = 'ai' | 'systems' | 'windows' | 'web3';

export interface ProjectProof {
  value: string;
  label: string;
}

export interface Project {
  id: string;
  title: string;
  description: string;
  longDescription: string;
  problem?: string;
  how?: string[];
  command?: string;
  proof?: ProjectProof;
  category: ProjectCategory;
  featured?: boolean;
  technologies: string[];
  githubUrl: string;
  liveUrl?: string;
  accentColor: string;
  icon: string;
  language?: string;
  stars?: number;
  updatedAt?: string;
}

export const PROJECTS: Project[] = [
  {
    id: 'autoforge',
    title: 'AutoForge',
    description: 'Self-improving GitHub repositories while you sleep',
    longDescription:
      'Autonomous engineering engine that continuously inspects repositories, identifies reproducible bugs, test gaps, code quality issues, and dependency patches, executes verified changes in isolated Docker sandboxes, and opens atomic pull requests.',
    problem:
      'Missing tests, boundary bugs, and stale TODOs accumulate silently because routine maintenance always loses to feature work.',
    how: [
      'Pipeline runs analysis, discovery, ranking, baseline verification, implementation, validation, and PR publishing.',
      'Targets real defects: untested exports, zero-division/null paths, and documented TODOs while blocking edits to .env or workflows.',
      'Runs up to 3 isolated repair attempts before rolling back cleanly, streaming progress over SSE to a Next.js dashboard.',
    ],
    command: 'git clone https://github.com/mnvvshu/AutoForge.git',
    proof: { value: '3x', label: 'max autonomous repair & verify retries per PR' },
    category: 'ai',
    featured: true,
    technologies: ['TypeScript', 'Next.js 14', 'Prisma', 'Anthropic SDK', 'OpenAI API', 'Docker'],
    githubUrl: 'https://github.com/mnvvshu/AutoForge',
    accentColor: '#b4472c',
    icon: 'ðŸ”¥',
    language: 'TypeScript',
    stars: 0,
    updatedAt: '2026-11-17',
  },
  {
    id: 'hydraharness',
    title: 'HydraHarness',
    description: 'Verify AI coding agents while using fewer tokens',
    longDescription:
      'Autonomous AI coding-agent execution, verification, observability, and adversarial-testing platform. Pairs a Rust workspace runtime (Tokio, Axum, sandboxed process execution) with a Python orchestration CLI and context-token optimization.',
    problem:
      'Coding agents quietly introduce bugs that pass shallow tests, claim fixes without evidence, waste context tokens, and loop on failed repairs.',
    how: [
      'hydra brain runs a 7-stage verification pipeline (requirements, context, tests, mutation, evidence) with persistent run memory.',
      'AST mutation operators (ROR, AOR, LCR, BCF) expose weak tests that pass even when logic breaks.',
      '7-crate Rust runtime handles git-worktree sandboxing, fault-injection process proxying, secret redaction, and loop detection.',
    ],
    command: 'hydra mutate src/limiter.py --workspace path/to/repo --fail-on-survivor',
    proof: { value: '64', label: 'verified test suite assertions passing across Rust + Python' },
    category: 'ai',
    featured: true,
    technologies: ['Python', 'Rust', 'Tokio', 'Axum', 'Pydantic', 'WebSockets'],
    githubUrl: 'https://github.com/mnvvshu/HydraHarness',
    accentColor: '#2a251f',
    icon: 'ðŸ‰',
    language: 'Python',
    stars: 0,
    updatedAt: '2026-10-05',
  },
  {
    id: 'devos',
    title: 'DevOS',
    description: 'Local-first AI developer OS that actually does things',
    longDescription:
      'Local-first autonomous developer operating system built as a Turborepo monorepo with 11 packages and 3 apps. Reads repositories, runs tests, diagnoses bugs, enforces permissions, and pairs Fastify 5 with React 19, Next.js 15, Three.js, and Electron.',
    problem:
      'Most AI coding tools are chat wrappers detached from your repo and test runner, forcing constant copy-pasting without safety gates.',
    how: [
      'Selects repository, git, test, and system-diagnostic tools automatically while keeping read-only vs write/exec actions gated.',
      'Supports OpenAI, Anthropic, or fully offline local models via Ollama without leaving your machine.',
      'Organized as a strict Turborepo TypeScript monorepo across desktop (Electron), web (Next.js 15), and Fastify server.',
    ],
    command: 'pnpm dev',
    proof: { value: '11+', label: 'TypeScript monorepo packages & 3 runtime apps' },
    category: 'ai',
    featured: true,
    technologies: ['TypeScript', 'React 19', 'Next.js 15', 'Fastify', 'Electron', 'Three.js'],
    githubUrl: 'https://github.com/mnvvshu/DevOS',
    accentColor: '#e3cf9e',
    icon: 'âš¡',
    language: 'TypeScript',
    stars: 0,
    updatedAt: '2026-10-02',
  },
  {
    id: 'forgequeue',
    title: 'ForgeQueue',
    description: 'Distributed execution engine with crash recovery',
    longDescription:
      'Distributed multi-language code execution engine built for untrusted workloads. Combines a Go API server, PostgreSQL, Redis Streams/PubSub, Prometheus metrics, sandboxed Docker workers (Python, Node.js, Go, C++, Java), and a Next.js UI.',
    problem:
      'Running untrusted user code safely means isolating containers, streaming logs live, and recovering in-flight jobs if a worker crashes.',
    how: [
      'Writes jobs and outbox events inside a single PostgreSQL transaction before dispatching to Redis Streams (XREADGROUP / XACK / XAUTOCLAIM).',
      'A janitor monitors 3-second worker heartbeats and re-queues orphaned jobs in ~15 seconds without double-executing.',
      'Containers run locked down (--network none, --cap-drop ALL, 1 CPU, 256 MB, 64 PIDs, 10s timeout) with SSE output streaming.',
    ],
    command: 'docker compose up --build',
    proof: { value: '~15s', label: 'worker crash detection and automatic job reclaim' },
    category: 'systems',
    featured: true,
    technologies: ['Go', 'PostgreSQL', 'Redis', 'Docker', 'Next.js 14', 'Prometheus'],
    githubUrl: 'https://github.com/mnvvshu/ForgeQueue',
    accentColor: '#b4472c',
    icon: 'âš™ï¸',
    language: 'Go',
    stars: 0,
    updatedAt: '2026-09-28',
  },
  {
    id: 'torproxy',
    title: 'TorProxy',
    description: 'Proxying normal browsers through isolated Tor routes',
    longDescription:
      'Single-binary Go supervisor (TorProxyManager) that runs and manages a pool of up to 500 independent Tor SOCKS5 endpoints on Windows, featuring isolated circuits, exit-IP rotation, system tray controls, and a local web dashboard.',
    problem:
      'Booting 200 cold Tor processes hammers directory consensus downloads and leaves orphaned processes or unnoticed dead circuits.',
    how: [
      'Bootstraps a single seed instance first, clones its cached consensus, then brings up the pool concurrently.',
      'Marks endpoints ready only after both SOCKS port bind and Tor BOOTSTRAP PROGRESS=100, wrapping tor.exe in Windows Job Objects.',
      'Exposes per-endpoint SIGNAL NEWNYM identity rotation, a 300-cell live heatmap dashboard, and loopback CSRF/CSP protection.',
    ],
    command: 'curl.exe --proxy socks5h://127.0.0.1:9050 https://check.torproject.org/api/ip',
    proof: { value: '500', label: 'max independent SOCKS5 Tor endpoints in one Go binary' },
    category: 'systems',
    featured: false,
    technologies: ['Go', 'SOCKS5', 'Tor', 'Web Dashboard', 'Windows API', 'JavaScript'],
    githubUrl: 'https://github.com/mnvvshu/TorProxy',
    accentColor: '#2a251f',
    icon: 'ðŸ§…',
    language: 'Go',
    stars: 0,
    updatedAt: '2026-10-03',
  },
  {
    id: 'ateliermcp',
    title: 'Atelier MCP',
    description: 'MCP server giving coding assistants real design superpowers',
    longDescription:
      'Model Context Protocol (MCP v2) assistant sitting between AI coding agents and frontend codebases. Exposes 10 structured tools across a 5-package TypeScript monorepo for project inspection, motion recipes, planning, safe rollbacks, and a11y audits.',
    problem:
      'Generic AI styling prompts overwrite existing design tokens, ignore installed UI primitives, and leave behind bloated CSS.',
    how: [
      'Inspects tokens, frameworks, and motion libraries via stdio MCP tools before generating any markup.',
      'apply_changes snapshots every touched file with a record ID so rollback_changes can restore state cleanly.',
      'capture_preview and audit_ui verify responsive screenshots plus axe-core / contrast rules automatically.',
    ],
    command: 'npm run dev:server',
    proof: { value: '10', label: 'structured MCP v2 tools with transactional rollback' },
    category: 'ai',
    featured: false,
    technologies: ['TypeScript', 'MCP v2', 'Node.js', 'Monorepo', 'Vitest'],
    githubUrl: 'https://github.com/mnvvshu/atelierMCP',
    accentColor: '#b4472c',
    icon: 'ðŸŽ¨',
    language: 'TypeScript',
    stars: 0,
    updatedAt: '2026-10-02',
  },
  {
    id: 'wintuner',
    title: 'wintuner',
    description: 'Portable Go Windows tuner with reversible system tweaks',
    longDescription:
      'Modern Go rewrite of M4D Optimizer embedding a dark local dashboard directly inside a portable executable. Offers real system telemetry, scoped gaming/registry/power tweaks, Windows notifications, and one-click rollback.',
    problem:
      'Batch optimizer scripts modify Windows registry keys blindly without previewing diffs or recording rollback history.',
    how: [
      'Embeds the entire HTML/JS dashboard inside one portable Go executable with zero Node or Electron dependencies.',
      'Supports --dry-run Preview mode alongside Live Apply mode, logging previous values for one-click restore.',
      'Migrates 14 reviewed Windows optimizations while explicitly keeping Defender, Windows Update, and System Restore intact.',
    ],
    command: 'go run . -no-browser -dry-run',
    proof: { value: '14', label: 'audited reversible Windows registry & power actions' },
    category: 'windows',
    featured: false,
    technologies: ['Go', 'Windows API', 'Registry', 'Embedded HTML', 'PowerShell'],
    githubUrl: 'https://github.com/mnvvshu/wintuner',
    accentColor: '#b4472c',
    icon: 'ðŸ› ï¸',
    language: 'Go',
    stars: 0,
    updatedAt: '2026-09-26',
  },
  {
    id: 'solana-memecoin-scanner',
    title: 'Solana Memecoin Scanner',
    description: 'Autonomous Solana alpha & smart money intelligence',
    longDescription:
      'Institutional-grade memecoin scanner with multi-source cross-referencing, Bull/Bear/Neutral/Skeptic self-debate scoring, automated scam & rug filtering, self-healing proxy rotation, and real-time Telegram alerts.',
    problem:
      'New on-chain token launches are overwhelmingly rugs or wash-traded noise, drowning genuine liquidity setups.',
    how: [
      'Polls DexScreener and RugCheck every 2 minutes, hard-rejecting active mint/freeze authority, thin liquidity, or high rug risk.',
      'Applies a 7-factor weighted scorer and internal Bull/Bear/Neutral/Skeptic filter, alerting only at 72+/100 conviction.',
      'Self-healing proxy rotator cycles requests across a pool of proxies with tight per-request timeouts.',
    ],
    command: 'py bot.py',
    proof: { value: '72/100', label: 'minimum 7-factor conviction score threshold for alerts' },
    category: 'web3',
    featured: false,
    technologies: ['Python', 'Solana RPC', 'Smart Money', 'Telegram Bot', 'Proxy Rotation'],
    githubUrl: 'https://github.com/mnvvshu/solana-memecoin-scanner',
    accentColor: '#d9c9a3',
    icon: 'ðŸ”',
    language: 'Python',
    stars: 1,
    updatedAt: '2026-07-31',
  },
  {
    id: 'potato-boost',
    title: 'PotatoBoost',
    description: 'Low-level Windows performance & latency optimizer',
    longDescription:
      'Lightweight Windows Batch automation utility (MAD Optimizer / M4D.bat) engineered to minimize system latencies, tune MMCSS game thread scheduling, disable power throttling and background bloat, and boost legacy hardware.',
    problem:
      'Low-spec Windows PCs lose responsiveness to power throttling, GameDVR overlays, and suboptimal MMCSS scheduling priorities.',
    how: [
      'Menu-driven M4D.bat groups GPU DPC latency tweaks, Fullscreen Exclusive fixes, FPS power plans, and CPU priority keys.',
      'Tunes MMCSS Multimedia Class Scheduler priority and DXGKrnl display latency tolerance directly in the registry.',
      'Zero external binaries â€” a single self-contained batch utility.',
    ],
    command: 'M4D.bat',
    proof: { value: '1 file', label: 'zero-dependency Windows Batch optimizer (237 lines)' },
    category: 'windows',
    featured: false,
    technologies: ['Batch', 'Windows Registry', 'MMCSS', 'PowerShell', 'DXGKrnl'],
    githubUrl: 'https://github.com/mnvvshu/PotatoBoost',
    accentColor: '#d9c9a3',
    icon: 'ðŸš€',
    language: 'Batchfile',
    stars: 0,
    updatedAt: '2026-05-31',
  },
];

export const CORRIDOR_PROJECTS: Project[] = PROJECTS.filter((p) => p.featured).slice(0, 4);
