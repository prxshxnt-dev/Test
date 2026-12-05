import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';

/** Adds canonical / absolute Open Graph URLs and a sitemap.xml only when VITE_SITE_URL is configured. */
function siteMeta(siteUrl: string): Plugin {
  const base = siteUrl.replace(/\/+$/, '');
  return {
    name: 'swarr-site-meta',
    transformIndexHtml(html) {
      const image = `${base || ''}/img/share-card.jpg`;
      const tags = [
        base && `<link rel="canonical" href="${base}/" />`,
        base && `<meta property="og:url" content="${base}/" />`,
        `<meta property="og:image" content="${image}" />`,
        `<meta name="twitter:image" content="${image}" />`,
      ].filter(Boolean).join('\n    ');
      return html.replace('<!--SITE_META-->', tags);
    },
    generateBundle() {
      if (!base) return;
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml',
        source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${base}/</loc></url>\n  <url><loc>${base}/privacy/</loc></url>\n</urlset>\n` });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react(), siteMeta(env.VITE_SITE_URL || '')],
    test: { environment: 'jsdom', globals: true, include: ['src/**/*.test.{ts,tsx}', 'api/**/*.test.js'] },
  };
});
