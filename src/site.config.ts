// One place for everything that is specific to this deployment.
export const SITE = {
  name: 'Swarr',
  tagline: 'A free, open-source music player for Android.',
  /** GitHub repository whose Releases deliver the APK and in-app updates. Keep in sync with GITHUB_REPO in api/releases.js. */
  releasesRepo: 'prxshxnt-dev/Swarr-v1.4.2',
  /** Repository that holds the source / build recipe (GPL). */
  sourceRepo: 'prxshxnt-dev/Swarr',
  /** File name of the APK attached to every release. */
  apkName: 'swarr.prashant.apk',
  minAndroid: '8.0',
  developer: { name: 'Prashant', url: 'https://prxsnt.vercel.app' },
} as const;

export const repoUrl = `https://github.com/${SITE.releasesRepo}`;
export const sourceUrl = `https://github.com/${SITE.sourceRepo}`;
/** Always resolves to the newest release's APK once a release exists. */
export const latestApkUrl = `${repoUrl}/releases/latest/download/${SITE.apkName}`;
export const obtainiumUrl = `obtainium://add/${repoUrl}`;
