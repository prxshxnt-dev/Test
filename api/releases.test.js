import { afterEach, describe, expect, it, vi } from 'vitest';
import handler from './releases.js';
import { SITE } from '../src/site.config.ts';

const res = () => { const r = { code: 0, body: null, headers: {} }; r.status = (c) => { r.code = c; return r; }; r.json = (b) => { r.body = b; return r; }; r.setHeader = (k, v) => { r.headers[k] = v; }; return r; };
const gh = (releases, info = { stargazers_count: 5 }, st = 200) => vi.fn(async (url) => (String(url).endsWith('/releases?per_page=15') ? new Response(JSON.stringify(releases), { status: st }) : new Response(JSON.stringify(info), { status: 200 })));
afterEach(() => { vi.unstubAllGlobals(); delete process.env.GITHUB_REPO; delete process.env.GITHUB_TOKEN; });

describe('/api/releases', () => {
  it('defaults to the repository in site.config.ts', async () => {
    const f = gh([]); vi.stubGlobal('fetch', f); await handler({}, res());
    expect(String(f.mock.calls[0][0])).toContain(`repos/${SITE.releasesRepo}/`);
  });
  it('drops drafts and prereleases, keeps assets, reports stars, sets cache headers', async () => {
    vi.stubGlobal('fetch', gh([
      { tag_name: 'v2', name: 'v2', draft: false, prerelease: false, html_url: 'u', body: 'b', published_at: 'd', assets: [{ name: 'a.apk', size: 1, browser_download_url: 'x', secret: 'no' }] },
      { tag_name: 'd', draft: true }, { tag_name: 'p', prerelease: true },
    ])); const r = res(); await handler({}, r);
    expect(r.code).toBe(200); expect(r.body.releases.map((x) => x.tag_name)).toEqual(['v2']);
    expect(r.body.releases[0].assets[0]).toEqual({ name: 'a.apk', size: 1, browser_download_url: 'x' }); expect(r.body.stargazers_count).toBe(5);
    expect(r.headers['Cache-Control']).toContain('s-maxage=300');
  });
  it('maps rate limit, missing repo, upstream errors and network failure', async () => {
    for (const [st, err] of [[403, 'rate_limited'], [429, 'rate_limited'], [404, 'repo_not_found'], [500, 'github_error']]) {
      vi.stubGlobal('fetch', gh({}, {}, st)); const r = res(); await handler({}, r); expect(r.code).toBe(502); expect(r.body.error).toBe(err);
    }
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('down'); })); const r = res(); await handler({}, r); expect(r.body.error).toBe('unreachable');
  });
  it('rejects a malformed GITHUB_REPO instead of building a URL from it', async () => {
    process.env.GITHUB_REPO = '../../evil?x='; const f = vi.fn(); vi.stubGlobal('fetch', f); const r = res(); await handler({}, r);
    expect(r.code).toBe(500); expect(f).not.toHaveBeenCalled();
  });
  it('sends the token only to GitHub and only when configured', async () => {
    process.env.GITHUB_TOKEN = 't0ken'; const f = gh([]); vi.stubGlobal('fetch', f); await handler({}, res());
    expect(f.mock.calls[0][1].headers.Authorization).toBe('Bearer t0ken'); expect(String(f.mock.calls[0][0])).toContain('api.github.com');
  });
});
