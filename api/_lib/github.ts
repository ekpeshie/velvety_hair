/*
 * Read and write files in the site's GitHub repository, for the shop admin.
 * A save becomes one commit (one Vercel rebuild), however many files it touches.
 *
 * Needs, in Vercel's environment variables:
 *   GITHUB_TOKEN   a fine-grained token for this repository only, with Contents: read and write
 *   GITHUB_REPO    owner/name, e.g. ekpeshie/velvety_hair
 *   GITHUB_BRANCH  the branch Vercel deploys to production (default main)
 */

const API = 'https://api.github.com';

export function repo() {
  const token = process.env.GITHUB_TOKEN;
  const name = process.env.GITHUB_REPO;
  const branch = process.env.GITHUB_BRANCH || 'main';
  if (!token || !name) return null;
  return { token, name, branch };
}

type Repo = NonNullable<ReturnType<typeof repo>>;

async function gh<T>(r: Repo, path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API}/repos/${r.name}${path}`, {
    ...init,
    headers: {
      authorization: `Bearer ${r.token}`,
      accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28',
      ...(init.body ? { 'content-type': 'application/json' } : {}),
    },
  });
  if (!res.ok) throw new Error(`GitHub ${init.method ?? 'GET'} ${path} answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return (await res.json()) as T;
}

/** A text file's content and its blob sha (to notice if someone else changed it). */
export async function readFile(r: Repo, path: string) {
  const f = await gh<{ content: string; sha: string }>(r, `/contents/${path}?ref=${encodeURIComponent(r.branch)}`);
  return { text: Buffer.from(f.content, 'base64').toString('utf8'), sha: f.sha };
}

/** File names in a folder, e.g. images/. */
export async function listFolder(r: Repo, path: string) {
  const items = await gh<{ name: string; type: string }[]>(r, `/contents/${path}?ref=${encodeURIComponent(r.branch)}`);
  return items.filter((i) => i.type === 'file').map((i) => i.name);
}

/** Commit several files at once. Each file is text (utf8) or base64 bytes. */
export async function commitFiles(r: Repo, message: string, files: { path: string; content: string; encoding: 'utf-8' | 'base64' }[]) {
  const ref = await gh<{ object: { sha: string } }>(r, `/git/ref/heads/${encodeURIComponent(r.branch)}`);
  const head = await gh<{ tree: { sha: string } }>(r, `/git/commits/${ref.object.sha}`);
  const tree = [];
  for (const f of files) {
    const blob = await gh<{ sha: string }>(r, '/git/blobs', { method: 'POST', body: JSON.stringify({ content: f.content, encoding: f.encoding }) });
    tree.push({ path: f.path, mode: '100644', type: 'blob', sha: blob.sha });
  }
  const newTree = await gh<{ sha: string }>(r, '/git/trees', { method: 'POST', body: JSON.stringify({ base_tree: head.tree.sha, tree }) });
  const commit = await gh<{ sha: string }>(r, '/git/commits', { method: 'POST', body: JSON.stringify({ message, tree: newTree.sha, parents: [ref.object.sha] }) });
  await gh(r, `/git/refs/heads/${encodeURIComponent(r.branch)}`, { method: 'PATCH', body: JSON.stringify({ sha: commit.sha }) });
  return commit.sha;
}
