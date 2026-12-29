export interface GitHubUser {
  login: string;
  name: string | null;
  avatar_url: string;
  bio: string | null;
  public_repos: number;
  followers: number;
  following: number;
  html_url: string;
}

export interface GitHubRepo {
  id: number;
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  language: string | null;
  stargazers_count: number;
  forks_count: number;
  topics: string[];
  created_at: string;
  updated_at: string;
  pushed_at: string;
  fork?: boolean;
  archived?: boolean;
}

export interface GitHubData {
  user: GitHubUser;
  repos: GitHubRepo[];
  totalStars: number;
  languages: string[];
}

const GITHUB_USERNAME = 'mnvvshu';

export async function fetchGitHubData(): Promise<GitHubData> {
  const [userRes, reposRes] = await Promise.all([
    fetch(`https://api.github.com/users/${GITHUB_USERNAME}`, {
      headers: { Accept: 'application/vnd.github+json' },
      next: { revalidate: 300 },
    }),
    fetch(`https://api.github.com/users/${GITHUB_USERNAME}/repos?sort=pushed&per_page=100`, {
      headers: { Accept: 'application/vnd.github+json' },
      next: { revalidate: 300 },
    }),
  ]);

  if (!userRes.ok || !reposRes.ok) {
    throw new Error('Failed to fetch GitHub data');
  }

  const user: GitHubUser = await userRes.json();
  const repos: GitHubRepo[] = await reposRes.json();

  const activeRepos = repos
    .filter((r) => !r.fork && !r.archived && r.name.toLowerCase() !== GITHUB_USERNAME.toLowerCase())
    .sort((a, b) => (b.pushed_at || b.updated_at).localeCompare(a.pushed_at || a.updated_at));

  const totalStars = activeRepos.reduce((sum, repo) => sum + repo.stargazers_count, 0);

  const languageSet = new Set<string>();
  activeRepos.forEach((repo) => {
    if (repo.language) languageSet.add(repo.language);
  });

  return {
    user,
    repos: activeRepos,
    totalStars,
    languages: Array.from(languageSet),
  };
}
