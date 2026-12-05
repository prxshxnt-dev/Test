import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { SITE, latestApkUrl, repoUrl } from './site.config';

const release = {
  tag_name: 'v1.4.11', name: 'Swarr 1.4.11', published_at: '2026-11-28T10:00:00Z', html_url: `${repoUrl}/releases/tag/v1.4.11`,
  body: "# Swarr 1.4.11\n\n## What's new\n\n**Swarr, rebranded**\n- New Swarr logo\n\n## Bug fixes\n\n- Fixed the default app icon",
  assets: [{ name: 'swarr.prashant.apk', size: 151875495, browser_download_url: `${repoUrl}/releases/download/v1.4.11/swarr.prashant.apk` }],
};
const stub = (impl: () => Promise<Response>) => vi.stubGlobal('fetch', vi.fn(impl));
const ok = (body: unknown) => () => Promise.resolve(new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } }));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('Swarr site', () => {
  it('is Swarr, Android-only, and free of Audify content', async () => {
    stub(ok({ releases: [release], stargazers_count: 3 }));
    const { container } = render(<App />);
    await screen.findByText('Latest');
    const text = container.textContent ?? '';
    for (const bad of ['Audify', 'Wear OS', 'Android TV', 'AutoEq', '15-band', '50,000', 'Orion', 'AltStore', 'Sachit']) expect(text).not.toContain(bad);
    expect(text).toContain('Your way.'); expect(text).toContain(`Android ${SITE.minAndroid}+`);
    expect(text).toContain('Swarr is built for Android only');
  });

  it('wires the download button to the newest APK and shows its size', async () => {
    stub(ok({ releases: [release], stargazers_count: 3 }));
    render(<App />);
    await screen.findByText('Latest');
    const dl = screen.getAllByRole('link', { name: /Download for Android/ })[0] as HTMLAnchorElement;
    expect(dl.href).toBe(release.assets[0].browser_download_url);
    expect(dl.textContent).toContain('145 MB');
    expect(screen.getByText("What's new")).toBeTruthy();
    expect(screen.getByText('Fixed the default app icon')).toBeTruthy();
  });

  it('always has a working download link, even before any release exists', async () => {
    stub(ok({ releases: [], stargazers_count: 0 }));
    render(<App />);
    await screen.findByText(/first release is on its way/i);
    const dl = screen.getAllByRole('link', { name: /Download for Android/ })[0] as HTMLAnchorElement;
    expect(dl.href).toBe(latestApkUrl);
  });

  it('shows a clear message with a GitHub link when releases cannot load', async () => {
    stub(() => Promise.reject(new TypeError('offline')));
    render(<App />);
    const msg = await screen.findByRole('alert');
    expect(msg.textContent).toContain('could not be loaded');
    expect((msg.querySelector('a') as HTMLAnchorElement).href).toBe(`${repoUrl}/releases`);
  });

  it('credits the developer with the portfolio link, and keeps the GPL / Echo Music notice', async () => {
    stub(ok({ releases: [], stargazers_count: null }));
    const { container } = render(<App />);
    await waitFor(() => expect(container.querySelector('.foot')).toBeTruthy());
    const links = [...container.querySelectorAll('.foot a')] as HTMLAnchorElement[];
    expect(links.some((a) => a.href.startsWith('https://prxsnt.vercel.app'))).toBe(true);
    expect(container.querySelector('.foot')!.textContent).toContain('GPL-3.0');
    expect(container.querySelector('.foot')!.textContent).toContain('Echo Music');
  });

  it('links Star on GitHub to the repository', async () => {
    stub(ok({ releases: [], stargazers_count: 7 }));
    render(<App />);
    const star = (await screen.findByRole('link', { name: /Star on GitHub/ })) as HTMLAnchorElement;
    expect(star.href).toBe(repoUrl);
  });
});
