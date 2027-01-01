import type { MetadataRoute } from 'next';
import { places } from '@/content/places';
import { slugOf, stations } from '@/lib/metro';
import { absolute } from '@/lib/site';

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    ...['/', '/explore', '/places', '/metro', '/about'].map((path) => ({ url: absolute(path) })),
    ...places.map((p) => ({
      url: absolute(`/places/${p.id}`),
      ...(p.photo ? { images: [absolute(`/photos/${p.id}-960.webp`)] } : {}),
    })),
    ...stations.map((s) => ({ url: absolute(`/metro/${slugOf(s)}`) })),
  ];
}
