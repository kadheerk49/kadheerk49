import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const DATA_DIR = path.join(__dirname, 'data');
const OUT_PATH = path.join(DATA_DIR, 'github.json');

const GRAPHQL_QUERY = `
  query ProfileData($login: String!, $cursor: String) {
    user(login: $login) {
      login
      followers {
        totalCount
      }
      contributionsCollection {
        totalCommitContributions
        totalPullRequestContributions
        totalIssueContributions
        totalRepositoryContributions
        restrictedContributionsCount
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              weekday
              contributionCount
              contributionLevel
            }
          }
        }
      }
      pullRequests(first: 1) {
        totalCount
      }
      issues(first: 1) {
        totalCount
      }
      allRepos: repositories(ownerAffiliations: OWNER, privacy: PUBLIC) {
        totalCount
      }
      repositories(
        first: 100
        after: $cursor
        ownerAffiliations: OWNER
        privacy: PUBLIC
        isFork: false
        orderBy: { field: STARGAZERS, direction: DESC }
      ) {
        totalCount
        pageInfo {
          hasNextPage
          endCursor
        }
        nodes {
          name
          stargazerCount
          languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
            edges {
              size
              node {
                name
                color
              }
            }
          }
        }
      }
    }
  }
`;

async function queryGitHub(token, login, cursor = null) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'github-profile-cards',
    },
    body: JSON.stringify({
      query: GRAPHQL_QUERY,
      variables: { login, cursor },
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`GitHub GraphQL error ${res.status}: ${body}`);
  }

  const json = await res.json();
  if (json.errors?.length) {
    throw new Error(`GitHub GraphQL returned errors: ${JSON.stringify(json.errors)}`);
  }
  return json.data.user;
}

function computeStreaks(days) {
  if (!days.length) {
    return {
      totalContributions: 0,
      currentStreak: 0,
      currentStart: null,
      currentEnd: null,
      longestStreak: 0,
      longestStart: null,
      longestEnd: null,
    };
  }

  let longestStreak = 0;
  let longestStart = null;
  let longestEnd = null;
  let runLen = 0;
  let runStart = null;

  for (const day of days) {
    if (day.contributionCount > 0) {
      if (runLen === 0) runStart = day.date;
      runLen += 1;
      if (runLen >= longestStreak) {
        longestStreak = runLen;
        longestStart = runStart;
        longestEnd = day.date;
      }
    } else {
      runLen = 0;
      runStart = null;
    }
  }

  // Current streak: allow today (last entry) to have 0 contributions if yesterday is active.
  let idx = days.length - 1;
  if (idx >= 0 && days[idx].contributionCount === 0) {
    idx -= 1;
  }
  let currentStreak = 0;
  let currentStart = null;
  const currentEnd = idx >= 0 && days[idx].contributionCount > 0 ? days[idx].date : null;
  while (idx >= 0 && days[idx].contributionCount > 0) {
    currentStreak += 1;
    currentStart = days[idx].date;
    idx -= 1;
  }

  return {
    totalContributions: days.reduce((sum, d) => sum + d.contributionCount, 0),
    currentStreak,
    currentStart,
    currentEnd,
    longestStreak,
    longestStart,
    longestEnd,
  };
}

function computeLanguages(repoNodes) {
  const totals = new Map();
  let grandTotal = 0;

  for (const repo of repoNodes) {
    for (const edge of repo.languages?.edges ?? []) {
      const name = edge.node.name;
      const color = edge.node.color || '#E1141A';
      const prev = totals.get(name) ?? { name, color, size: 0 };
      prev.size += edge.size;
      totals.set(name, prev);
      grandTotal += edge.size;
    }
  }

  if (grandTotal === 0) {
    return [];
  }

  return [...totals.values()]
    .sort((a, b) => b.size - a.size)
    .map((entry) => ({
      ...entry,
      percentage: (entry.size / grandTotal) * 100,
    }));
}

async function main() {
  const token = process.env.GITHUB_TOKEN?.trim();
  if (!token) {
    console.log('GITHUB_TOKEN is not set; skipping GitHub fetch (cards will use sample data).');
    return;
  }

  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  const username = config.username;
  if (!username) {
    throw new Error('profile/config.json is missing "username".');
  }

  let firstPage = await queryGitHub(token, username, null);
  if (!firstPage) {
    throw new Error(`GitHub user "${username}" not found.`);
  }

  const repoNodes = [...(firstPage.repositories?.nodes ?? [])];
  let pageInfo = firstPage.repositories?.pageInfo;

  while (pageInfo?.hasNextPage) {
    const nextPage = await queryGitHub(token, username, pageInfo.endCursor);
    repoNodes.push(...(nextPage.repositories?.nodes ?? []));
    pageInfo = nextPage.repositories?.pageInfo;
  }

  const stars = repoNodes.reduce((sum, repo) => sum + (repo.stargazerCount ?? 0), 0);
  const contrib = firstPage.contributionsCollection;
  const weeks = contrib.contributionCalendar.weeks ?? [];
  const days = weeks
    .flatMap((w) => w.contributionDays)
    .sort((a, b) => a.date.localeCompare(b.date));

  const streak = {
    ...computeStreaks(days),
    totalContributions: contrib.contributionCalendar.totalContributions,
  };

  const payload = {
    fetchedAt: new Date().toISOString(),
    username,
    stats: {
      commits: contrib.totalCommitContributions + contrib.restrictedContributionsCount,
      pullRequests: Math.max(firstPage.pullRequests?.totalCount ?? 0, contrib.totalPullRequestContributions),
      issues: Math.max(firstPage.issues?.totalCount ?? 0, contrib.totalIssueContributions),
      stars,
      repos: firstPage.allRepos?.totalCount ?? repoNodes.length,
      followers: firstPage.followers?.totalCount ?? 0,
    },
    languages: computeLanguages(repoNodes),
    calendar: {
      totalContributions: contrib.contributionCalendar.totalContributions,
      weeks,
    },
    streak,
  };

  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(OUT_PATH, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  console.log(`Saved GitHub data for @${username} to ${path.relative(ROOT, OUT_PATH)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
