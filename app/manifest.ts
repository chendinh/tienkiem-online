import type { MetadataRoute } from 'next';

// "Thêm vào màn hình chính": the game opens full screen like an app (no browser bars), in portrait, with the dark theme colour.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Tiên Kiếm',
    short_name: 'Tiên Kiếm',
    description: 'Game tu tiên treo máy',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#060d14',
    theme_color: '#060d14',
    lang: 'vi',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
