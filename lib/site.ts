/** Vercel sets the production address. Locally the site describes itself as localhost. */
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const site = {
  name: 'Next Station, Bengaluru',
  kn: 'ಮುಂದಿನ ನಿಲ್ದಾಣ, ಬೆಂಗಳೂರು',
  url: process.env.NEXT_PUBLIC_SITE_URL ?? (host ? `https://${host}` : 'http://localhost:3000'),
  description:
    'Travel through Bengaluru as it is this minute. Ride real metro lines in 3D, see every building and lake, and read the stories of 100 places.',
  repo: 'https://github.com/Srini2995/next-station-bengaluru',
} as const;

export const absolute = (path: string) => new URL(path, site.url).href;
