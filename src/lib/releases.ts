import { SITE } from '../site.config';

export interface RawAsset { name: string; size: number; browser_download_url: string }
export interface RawRelease {
  tag_name: string; name?: string | null; published_at?: string | null; html_url: string; body?: string | null;
  draft?: boolean; prerelease?: boolean; assets?: RawAsset[];
}
export interface Release {
  tag: string; version: string; title: string; date: string | null; url: string; notes: NoteBlock[];
  apk: { url: string; size: number } | null;
}
export type NoteBlock =
  | { type: 'heading'; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'list'; items: string[] };

export type ReleasesState =
  | { status: 'loading' }
  | { status: 'ready'; releases: Release[]; stars: number | null }
  | { status: 'error'; reason: 'rate_limited' | 'not_found' | 'network' };

const stripInline = (s: string) => s.replace(/\*\*(.+?)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').trim();

/** Turns release-note markdown into a few safe block types (rendered as text, never as HTML). */
export function notesToBlocks(body: string | null | undefined, skipTitle = ''): NoteBlock[] {
  const blocks: NoteBlock[] = [];
  let list: string[] | null = null;
  const flush = () => { if (list?.length) blocks.push({ type: 'list', items: list }); list = null; };
  for (const raw of (body ?? '').replace(/\r/g, '').split('\n')) {
    const line = raw.trim();
    if (!line) { flush(); continue; }
    const bullet = /^[-*+]\s+(.*)$/.exec(line);
    if (bullet) { (list ??= []).push(stripInline(bullet[1])); continue; }
    flush();
    const head = /^#{1,6}\s+(.*)$/.exec(line);
    const bold = /^\*\*([^*]+)\*\*:?$/.exec(line);
    const text = stripInline(head ? head[1] : bold ? bold[1] : line);
    if (!text) continue;
    if (head && /^#\s/.test(line) && skipTitle && text.toLowerCase().includes(skipTitle.toLowerCase())) continue;
    blocks.push({ type: head || bold ? 'heading' : 'paragraph', text });
  }
  flush();
  return blocks;
}

export function normalizeRelease(r: RawRelease): Release {
  const apks = (r.assets ?? []).filter((a) => a.name.toLowerCase().endsWith('.apk'));
  const apk = apks.find((a) => a.name === SITE.apkName) ?? apks[0];
  const version = r.tag_name.replace(/^v/i, '');
  return {
    tag: r.tag_name, version, title: r.name?.trim() || `${SITE.name} ${version}`, date: r.published_at ?? null, url: r.html_url,
    notes: notesToBlocks(r.body, `${SITE.name} ${version}`),
    apk: apk ? { url: apk.browser_download_url, size: apk.size } : null,
  };
}

export const formatSize = (bytes: number) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(0)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
export const formatDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('en', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' }) : '';

/** Same-origin API first (cached, token-aware); falls back to GitHub directly when the API route is unavailable (e.g. local dev). */
export async function loadReleases(fetcher: typeof fetch = fetch): Promise<ReleasesState> {
  const finish = (list: RawRelease[], stars: number | null): ReleasesState => ({
    status: 'ready', stars,
    releases: list.filter((r) => !r.draft && !r.prerelease).map(normalizeRelease),
  });
  try {
    const r = await fetcher('/api/releases', { headers: { Accept: 'application/json' } });
    const type = r.headers.get('content-type') ?? '';
    if (r.ok && type.includes('json')) { const d = await r.json(); return finish(d.releases ?? [], d.stargazers_count ?? null); }
    if (r.status === 502) { const d = await r.json().catch(() => ({})); if (d.error === 'rate_limited') return { status: 'error', reason: 'rate_limited' }; if (d.error === 'repo_not_found') return { status: 'error', reason: 'not_found' }; }
  } catch { /* fall through to direct GitHub */ }
  try {
    const r = await fetcher(`https://api.github.com/repos/${SITE.releasesRepo}/releases?per_page=15`, { headers: { Accept: 'application/vnd.github+json' } });
    if (r.status === 403 || r.status === 429) return { status: 'error', reason: 'rate_limited' };
    if (r.status === 404) return { status: 'error', reason: 'not_found' };
    if (!r.ok) return { status: 'error', reason: 'network' };
    return finish(await r.json(), null);
  } catch {
    return { status: 'error', reason: 'network' };
  }
}
