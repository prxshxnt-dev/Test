import { useEffect, useState } from 'react';
import { formatDate, formatSize, loadReleases, type Release, type ReleasesState } from './lib/releases';
import { SITE, latestApkUrl, obtainiumUrl, repoUrl, sourceUrl } from './site.config';

/* ---------- small pieces ---------- */
const ICONS: Record<string, string> = {
  lyrics: 'M4 6h16M4 11h10M4 16h13M4 21h7',
  eq: 'M5 20V10M12 20V4M19 20v-7M3 10h4M10 4h4M17 13h4',
  together: 'M8 11a3 3 0 100-6 3 3 0 000 6zM2 20c0-3.3 2.7-6 6-6s6 2.7 6 6M17 11a3 3 0 100-6M16 14.2c3 .3 5.4 2.7 5.4 5.8',
  glass: 'M5 5h14a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2zM3 15h18',
  widget: 'M4 4h7v7H4zM13 4h7v4h-7zM13 11h7v9h-7zM4 14h7v6H4z',
  download: 'M12 4v11M7 11l5 5 5-5M5 20h14',
  wave: 'M2 12c2-6 4 6 6 0s4 6 6 0 4 6 8 0',
  scrobble: 'M12 3a9 9 0 100 18 9 9 0 000-18zM9 9l6 3-6 3z',
  mic: 'M12 3a3 3 0 013 3v6a3 3 0 01-6 0V6a3 3 0 013-3zM6 11a6 6 0 0012 0M12 17v4',
  library: 'M4 4h4v16H4zM10 4h4v16h-4zM16.5 5.5l3.6-1 3.4 14.5-3.6 1z',
  timer: 'M12 7v5l3 2M12 3a9 9 0 100 18 9 9 0 000-18zM9 1h6',
  theme: 'M12 3a9 9 0 100 18c1.4 0 2-1 2-2 0-1.5-1-1.7-1-3 0-1 .8-2 2-2h2.5A3.5 3.5 0 0021 10.5C21 6.4 17 3 12 3z',
};
function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

function LogoMark({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 32 32" role="img" aria-label="Swarr logo">
      <rect width="32" height="32" rx="9" fill="#ff4a1c" />
      <path className="wave" d="M8 21c2-9 4 5 6-1s4 7 10-3" fill="none" stroke="#0a0806" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/* ---------- data ---------- */
const FEATURES: { icon: keyof typeof ICONS; title: string; text: string }[] = [
  { icon: 'lyrics', title: 'Synced lyrics', text: 'Follow along with time-synced lyrics from several providers. Pick the Apple Music–style blur for the line that is playing, show romanization, or translate with optional AI.' },
  { icon: 'eq', title: 'Built-in equalizer', text: 'Tune the sound with the equalizer, including advanced controls and bass adjustment.' },
  { icon: 'together', title: 'Listen Together', text: 'Start a room, share the code and listen in sync with friends. You choose who can control playback and who gets in.' },
  { icon: 'glass', title: 'iOS-style look, on by default', text: 'A floating, Apple-style tab bar and Liquid Glass surfaces for the player, mini player and navigation bar. Every switch can be turned off in Settings.' },
  { icon: 'widget', title: 'Home-screen widgets', text: 'An adaptive player widget, a vintage turntable and a circular turntable with play and like controls.' },
  { icon: 'download', title: 'Offline downloads', text: 'Download songs to listen without a connection, and optionally download automatically when you like a song.' },
  { icon: 'wave', title: 'Smooth playback', text: 'Crossfade (beta), skip silence, volume normalization, and tempo and pitch control.' },
  { icon: 'scrobble', title: 'Last.fm & Discord', text: 'Scrobble to Last.fm, send your likes, and show what you are playing as your Discord activity.' },
  { icon: 'mic', title: 'Music recognition', text: 'Identify a song playing around you and keep a history of what you found.' },
  { icon: 'library', title: 'Bring your library', text: 'Import playlists from Spotify and YouTube Music, back up and restore your data, and play local files from the folders you choose.' },
  { icon: 'timer', title: 'The little things', text: 'Sleep timer, listening stats and summary, SponsorBlock auto-skip, podcasts and radio.' },
  { icon: 'theme', title: 'Dynamic colour', text: 'Dynamic theme colours and animated album canvases, where available.' },
];

const APP_ICONS = [
  { file: 'swarr', name: 'Swarr' }, { file: 'vinyl', name: 'Vinyl' }, { file: 'warm-waves', name: 'Warm Waves' }, { file: 'midnight-bars', name: 'Midnight Bars' },
  { file: 'sunset', name: 'Sunset' }, { file: 'note', name: 'Note' }, { file: 'pulse', name: 'Pulse' }, { file: 'headphones', name: 'Headphones' },
];

const FAQ: { q: string; a: React.ReactNode }[] = [
  { q: 'Is Swarr free?', a: 'Yes. Swarr is free and open source under the GPL-3.0 licence, and it has no ads.' },
  { q: 'Which Android versions are supported?', a: `Android ${SITE.minAndroid} and newer.` },
  { q: 'Where does the music come from?', a: 'Swarr streams from YouTube Music and plays the audio files stored on your device. Signing in to YouTube is optional and lets you sync with your YouTube Music library. Swarr is not affiliated with YouTube or Google.' },
  { q: 'Why does Android warn me when I install?', a: 'Swarr is installed from an APK file rather than the Play Store, so Android asks you to allow “Install unknown apps” for your browser or file manager once. Updates are signed with the same key, and Android always asks you to confirm an install.' },
  { q: 'How do updates work?', a: <>New versions are published as <a href={`${repoUrl}/releases`}>GitHub Releases</a>. Swarr can download and install them for you (Android asks for confirmation), or you can add the repository to Obtainium for automatic updates.</> },
  { q: 'Is there an iPhone or Windows version?', a: 'No. Swarr is built for Android only.' },
  { q: 'How is Swarr related to Echo Music?', a: 'Swarr is based on Echo Music, an open-source GPL-3.0 project, and adds its own name, logo, icons and defaults. Credit to the original authors is kept, and the source of Swarr’s changes is public.' },
  { q: 'What data does Swarr collect?', a: <>Swarr has no account system of its own, and the developer does not run servers that receive your listening. The current build does still contain Google Firebase crash and usage reporting inherited from Echo Music. Everything is explained on the <a href="/privacy/">privacy page</a>.</> },
];

/* ---------- sections ---------- */
function Nav({ latest }: { latest: Release | undefined }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <header className="nav">
      <div className="wrap nav-in">
        <a className="brand" href="#top" onClick={close}><LogoMark className="brand-mark" /> <span>{SITE.name}</span></a>
        <nav className={`links${open ? ' open' : ''}`} aria-label="Primary">
          <a href="#features" onClick={close}>Features</a>
          <a href="#icons" onClick={close}>Icons</a>
          <a href="#install" onClick={close}>Install</a>
          <a href="#releases" onClick={close}>Releases</a>
          <a href="#faq" onClick={close}>FAQ</a>
        </nav>
        <a className="btn btn-small" href={latest?.apk?.url ?? latestApkUrl}>Download</a>
        <button className="burger" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}><span /><span /><span /></button>
      </div>
    </header>
  );
}

function Hero({ state }: { state: ReleasesState }) {
  const latest = state.status === 'ready' ? state.releases[0] : undefined;
  const stars = state.status === 'ready' ? state.stars : null;
  return (
    <section className="hero" id="top">
      <div className="wrap hero-in">
        <div className="hero-copy">
          <p className="eyebrow">{latest ? `Version ${latest.version}` : 'For Android'}{latest?.date ? ` · ${formatDate(latest.date)}` : ''}</p>
          <h1>Your music.<br /><span className="mark">Your way.</span></h1>
          <p className="lede">{SITE.tagline} Synced lyrics, an equalizer, offline downloads and listening together — with no ads.</p>
          <div className="cta">
            <a className="btn btn-dark" href={latest?.apk?.url ?? latestApkUrl}>
              Download for Android{latest?.apk ? <small>{formatSize(latest.apk.size)}</small> : null}
            </a>
            <a className="btn btn-line" href={repoUrl}>★ Star on GitHub{stars !== null ? <small>{stars}</small> : null}</a>
          </div>
          <p className="fine">Android {SITE.minAndroid}+ · Free &amp; open source · GPL-3.0</p>
        </div>
        <div className="hero-art" aria-hidden="true"><LogoMark className="hero-logo" /></div>
      </div>
    </section>
  );
}

function Facts() {
  return (
    <div className="facts" aria-label="At a glance">
      <ul className="wrap">
        {['Free & open source', 'No ads', `Android ${SITE.minAndroid}+`, 'Offline downloads', 'Synced lyrics', 'Listen Together'].map((t) => <li key={t}>{t}</li>)}
      </ul>
    </div>
  );
}

function Features() {
  return (
    <section className="night" id="features">
      <div className="wrap">
        <p className="eyebrow o">Features</p>
        <h2>Everything you reach for, built in.</h2>
        <div className="grid">
          {FEATURES.map((f) => (
            <article className="card" key={f.title}>
              <span className="ico"><Icon name={f.icon} /></span>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function Icons() {
  return (
    <section className="warm" id="icons">
      <div className="wrap">
        <p className="eyebrow">App icons</p>
        <h2>Pick the icon that suits you.</h2>
        <p className="sub">Swarr ships with a collection of launcher icons you can switch between in Settings — here are a few of them.</p>
        <ul className="icon-grid">
          {APP_ICONS.map((i) => (
            <li key={i.file}><img src={`/img/icons/${i.file}.png`} alt="" width="96" height="96" loading="lazy" /><span>{i.name}</span></li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Install({ latest }: { latest: Release | undefined }) {
  const apk = latest?.apk?.url ?? latestApkUrl;
  return (
    <section className="orange" id="install">
      <div className="wrap">
        <p className="eyebrow dark">Install</p>
        <h2>Three steps. No Play Store needed.</h2>
        <ol className="steps">
          <li><span className="n">1</span><h3>Get the APK</h3><p>Download the latest release{latest ? ` (${latest.version})` : ''} straight from GitHub.</p><a className="btn btn-dark" href={apk}>Download APK</a></li>
          <li><span className="n">2</span><h3>Allow the install</h3><p>Open the file. If Android asks, allow “Install unknown apps” for your browser or file manager, then tap Install.</p></li>
          <li><span className="n">3</span><h3>Press play</h3><p>Open Swarr and pick a song. Sign in to YouTube Music only if you want your library synced.</p></li>
        </ol>
        <p className="aside">Want automatic updates? Add <code>{repoUrl}</code> to <a href="https://github.com/ImranR98/Obtainium">Obtainium</a>{' '}— or <a href={obtainiumUrl}>open it in Obtainium</a> if it is installed.</p>
      </div>
    </section>
  );
}

function Notes({ blocks }: { blocks: Release['notes'] }) {
  return (
    <div className="notes">
      {blocks.map((b, i) => b.type === 'heading' ? <h4 key={i}>{b.text}</h4> : b.type === 'paragraph' ? <p key={i}>{b.text}</p> : <ul key={i}>{b.items.map((t, j) => <li key={j}>{t}</li>)}</ul>)}
    </div>
  );
}

function Releases({ state }: { state: ReleasesState }) {
  return (
    <section className="warm" id="releases">
      <div className="wrap narrow">
        <p className="eyebrow">Releases</p>
        <h2>What’s new.</h2>
        {state.status === 'loading' && <p className="sub" role="status">Loading releases…</p>}
        {state.status === 'error' && (
          <p className="sub" role="alert">
            {state.reason === 'rate_limited' ? 'GitHub is limiting requests right now.' : state.reason === 'not_found' ? 'The releases page could not be found.' : 'Releases could not be loaded.'}{' '}
            <a href={`${repoUrl}/releases`}>See all releases on GitHub</a>.
          </p>
        )}
        {state.status === 'ready' && state.releases.length === 0 && (
          <p className="sub">The first release is on its way. <a href={`${repoUrl}/releases`}>Watch the repository</a> to hear about it.</p>
        )}
        {state.status === 'ready' && state.releases.map((r, idx) => (
          <article className="release" key={r.tag}>
            <header>
              <h3>{r.title}{idx === 0 && <span className="pill">Latest</span>}</h3>
              <p className="meta">{formatDate(r.date)}</p>
            </header>
            <Notes blocks={r.notes} />
            <div className="row">
              {r.apk && <a className="btn btn-dark btn-small" href={r.apk.url}>Download APK<small>{formatSize(r.apk.size)}</small></a>}
              <a className="link" href={r.url}>Release page ↗</a>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function Faq() {
  return (
    <section className="night" id="faq">
      <div className="wrap narrow">
        <p className="eyebrow o">FAQ</p>
        <h2>Questions, answered.</h2>
        {FAQ.map((f) => (
          <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>
        ))}
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="foot">
      <div className="wrap foot-in">
        <div>
          <a className="brand" href="#top"><LogoMark className="brand-mark" /> <span>{SITE.name}</span></a>
          <p className="fine">Developed by <a href={SITE.developer.url}>{SITE.developer.name}</a> · <a href={SITE.developer.url}>Portfolio</a></p>
        </div>
        <nav aria-label="Footer">
          <a href={`${repoUrl}/releases`}>Releases</a>
          <a href={sourceUrl}>Source code</a>
          <a href="/privacy/">Privacy</a>
        </nav>
      </div>
      <p className="wrap legal">
        Swarr is free software under the GPL-3.0 licence, based on Echo Music. Not affiliated with YouTube, Google or Spotify. Android is a trademark of Google LLC.
      </p>
    </footer>
  );
}

export default function App() {
  const [state, setState] = useState<ReleasesState>({ status: 'loading' });
  useEffect(() => {
    let live = true;
    loadReleases().then((s) => { if (live) setState(s); });
    return () => { live = false; };
  }, []);
  const latest = state.status === 'ready' ? state.releases[0] : undefined;
  return (
    <>
      <Nav latest={latest} />
      <main>
        <Hero state={state} />
        <Facts />
        <Features />
        <Icons />
        <Install latest={latest} />
        <Releases state={state} />
        <Faq />
      </main>
      <Footer />
    </>
  );
}
