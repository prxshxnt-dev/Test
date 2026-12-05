// Serverless function (Vercel): newest published releases of the Swarr repository + its star count.
// Same-origin only. Optional env: GITHUB_REPO (owner/name), GITHUB_TOKEN (raises the API rate limit).
const DEFAULT_REPO = 'prxshxnt-dev/Swarr-v1.4.2'; // keep in sync with src/site.config.ts

function headers() {
  const h = { 'User-Agent': 'Swarr-Web/1.0', Accept: 'application/vnd.github+json' };
  if (process.env.GITHUB_TOKEN) h.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  return h;
}

export default async function handler(req, res) {
  const repo = process.env.GITHUB_REPO || DEFAULT_REPO;
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return res.status(500).json({ error: 'bad_repo_config' });
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=900');
  try {
    const [rel, info] = await Promise.all([
      fetch(`https://api.github.com/repos/${repo}/releases?per_page=15`, { headers: headers() }),
      fetch(`https://api.github.com/repos/${repo}`, { headers: headers() }),
    ]);
    if (rel.status === 403 || rel.status === 429) return res.status(502).json({ error: 'rate_limited' });
    if (rel.status === 404) return res.status(502).json({ error: 'repo_not_found' });
    if (!rel.ok) return res.status(502).json({ error: 'github_error', status: rel.status });
    const list = await rel.json();
    const releases = (Array.isArray(list) ? list : []).filter((r) => r && !r.draft && !r.prerelease)
      .map((r) => ({
        tag_name: r.tag_name, name: r.name, published_at: r.published_at, html_url: r.html_url, body: r.body || '',
        assets: (r.assets || []).map((a) => ({ name: a.name, size: a.size, browser_download_url: a.browser_download_url })),
      }));
    let stars = null;
    if (info.ok) { const d = await info.json(); if (typeof d?.stargazers_count === 'number') stars = d.stargazers_count; }
    return res.status(200).json({ releases, stargazers_count: stars });
  } catch {
    return res.status(502).json({ error: 'unreachable' });
  }
}
