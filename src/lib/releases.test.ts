import { describe, expect, it } from 'vitest';
import { formatDate, formatSize, loadReleases, normalizeRelease, notesToBlocks } from './releases';

const NOTES = `# Swarr 1.4.11

## What's new

**Swarr, rebranded**
- New name and identity: Swarr, by Prashant
- New **Swarr** logo as the app icon

## Bug fixes

- Fixed the default app icon looking blank`;

const raw = (over = {}) => ({
  tag_name: 'v1.4.11', name: 'Swarr 1.4.11', published_at: '2026-11-28T10:00:00Z', html_url: 'https://github.com/o/r/releases/tag/v1.4.11', body: NOTES,
  assets: [{ name: 'swarr-update.json', size: 119, browser_download_url: 'https://x/u.json' }, { name: 'swarr.prashant.apk', size: 151875495, browser_download_url: 'https://x/swarr.prashant.apk' }],
  ...over,
});
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

describe('notesToBlocks', () => {
  it('turns markdown into safe blocks and drops the duplicate title', () => {
    const b = notesToBlocks(NOTES, 'Swarr 1.4.11');
    expect(b[0]).toEqual({ type: 'heading', text: "What's new" });
    expect(b).toContainEqual({ type: 'heading', text: 'Swarr, rebranded' });
    expect(b).toContainEqual({ type: 'list', items: ['New name and identity: Swarr, by Prashant', 'New Swarr logo as the app icon'] });
    expect(b.at(-1)).toEqual({ type: 'list', items: ['Fixed the default app icon looking blank'] });
    expect(JSON.stringify(b)).not.toContain('**');
  });
  it('never produces HTML', () => {
    const b = notesToBlocks('<img src=x onerror=alert(1)>\n- <b>hi</b>');
    expect(b).toEqual([{ type: 'paragraph', text: '<img src=x onerror=alert(1)>' }, { type: 'list', items: ['<b>hi</b>'] }]); // plain strings; React escapes them
  });
  it('handles empty bodies', () => { expect(notesToBlocks(null)).toEqual([]); expect(notesToBlocks('')).toEqual([]); });
});

describe('normalizeRelease', () => {
  it('picks the Swarr APK and strips the v prefix', () => {
    const r = normalizeRelease(raw());
    expect(r.version).toBe('1.4.11');
    expect(r.apk).toEqual({ url: 'https://x/swarr.prashant.apk', size: 151875495 });
  });
  it('has no APK when none is attached', () => { expect(normalizeRelease(raw({ assets: [] })).apk).toBeNull(); });
  it('falls back to any .apk', () => {
    expect(normalizeRelease(raw({ assets: [{ name: 'other.APK', size: 5, browser_download_url: 'https://x/o.apk' }] })).apk?.url).toBe('https://x/o.apk');
  });
});

describe('formatting', () => {
  it('sizes and dates', () => {
    expect(formatSize(151875495)).toBe('145 MB'); expect(formatSize(2048)).toBe('2 KB');
    expect(formatDate('2026-11-28T23:30:00Z')).toBe('Nov 28, 2026'); expect(formatDate(null)).toBe('');
  });
});

describe('loadReleases', () => {
  it('uses the API route and filters drafts and prereleases', async () => {
    const f = (async () => json({ releases: [raw(), raw({ tag_name: 'v9', draft: true }), raw({ tag_name: 'v8', prerelease: true })], stargazers_count: 12 })) as typeof fetch;
    const s = await loadReleases(f);
    expect(s.status).toBe('ready'); if (s.status === 'ready') { expect(s.releases.map((r) => r.tag)).toEqual(['v1.4.11']); expect(s.stars).toBe(12); }
  });
  it('reports rate limiting from the API route', async () => {
    expect(await loadReleases((async () => json({ error: 'rate_limited' }, 502)) as typeof fetch)).toEqual({ status: 'error', reason: 'rate_limited' });
  });
  it('falls back to GitHub directly when the API route is missing (local dev)', async () => {
    const urls: string[] = [];
    const f = (async (u: string) => { urls.push(u); return u.startsWith('/api') ? new Response('<html>', { status: 404, headers: { 'content-type': 'text/html' } }) : json([raw()]); }) as typeof fetch;
    const s = await loadReleases(f);
    expect(urls[1]).toContain('api.github.com/repos/prxshxnt-dev/Swarr-v1.4.2/releases'); expect(s.status).toBe('ready');
  });
  it('maps GitHub 404 / 403 / network failure', async () => {
    const api404 = (st: number) => ((async (u: string) => (u.startsWith('/api') ? new Response('', { status: 404 }) : new Response('{}', { status: st }))) as typeof fetch);
    expect(await loadReleases(api404(404))).toEqual({ status: 'error', reason: 'not_found' });
    expect(await loadReleases(api404(403))).toEqual({ status: 'error', reason: 'rate_limited' });
    expect(await loadReleases((async () => { throw new TypeError('offline'); }) as typeof fetch)).toEqual({ status: 'error', reason: 'network' });
  });
  it('returns an empty list when nothing has been released yet', async () => {
    const s = await loadReleases((async () => json({ releases: [], stargazers_count: 0 })) as typeof fetch);
    expect(s).toEqual({ status: 'ready', releases: [], stars: 0 });
  });
});
