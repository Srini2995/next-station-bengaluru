import photos from '@/content/photos.json';

export type PhotoId = keyof typeof photos;
export const photoOf = (id: string) => (id in photos ? photos[id as PhotoId] : null);

/** A photo in three sizes. Its own main colour fills the space until it arrives. */
export function Photo({
  id,
  alt,
  sizes,
  eager = false,
  credit = false,
}: {
  id: string;
  alt: string;
  sizes: string;
  eager?: boolean;
  credit?: boolean;
}) {
  const p = photoOf(id);
  if (!p) return null;
  const set = (type: string) =>
    p.sizes.map((w) => `/photos/${id}-${w}.${type} ${Math.min(w, p.w)}w`).join(', ');
  const picture = (
    <picture style={{ background: p.colour }}>
      <source type="image/avif" srcSet={set('avif')} sizes={sizes} />
      <img
        src={`/photos/${id}-960.webp`}
        srcSet={set('webp')}
        sizes={sizes}
        width={p.w}
        height={p.h}
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        fetchPriority={eager ? 'high' : 'auto'}
      />
    </picture>
  );
  if (!credit) return picture;
  return (
    <figure className="photo">
      {picture}
      <figcaption>
        Photo by {p.by}, <a href={p.licenceUrl}>{p.licence}</a>, from{' '}
        <a href={p.page}>Wikimedia Commons</a>
      </figcaption>
    </figure>
  );
}
