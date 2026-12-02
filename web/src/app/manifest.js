/**
 * Web app manifest (Android icons). The colours repeat --color-bg and --color-primary:
 * a manifest is JSON and cannot read CSS custom properties.
 *
 * @returns {import('next').MetadataRoute.Manifest}
 */
export default function manifest() {
  return {
    name: 'comparateur-croquettes',
    short_name: 'Croquettes',
    description: 'Comparateur de croquettes pour chien',
    start_url: '/',
    display: 'browser',
    background_color: '#fafaf7',
    theme_color: '#2f6b5a',
    icons: [
      { src: '/brand/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/brand/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  };
}
