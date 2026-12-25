import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'MJ Anniversary — Kenangan Bogor',
    short_name: 'MJ Journey',
    description:
      'Kejutan anniversary 2 tahun dan peta perjalanan Kota & Kabupaten Bogor untuk MJ.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#FFF8F5',
    theme_color: '#FFF8F5',
    lang: 'id',
    icons: [
      {
        src: '/icons/icon-hf-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-hf-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-hf-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
