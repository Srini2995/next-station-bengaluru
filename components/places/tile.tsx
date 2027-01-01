import type { Route } from 'next';
import Link from 'next/link';
import type { Place } from '@/content/places';
import { Photo } from '@/components/ui/photo';

/** A place in a list: its picture, both names, and what it is. */
export function PlaceTile({
  place,
  sizes,
  note,
  eager = false,
  as: Title = 'h3',
}: {
  place: Place;
  sizes: string;
  note?: string;
  eager?: boolean;
  as?: 'h2' | 'h3';
}) {
  return (
    <article className="tile">
      {place.photo ? (
        <Photo id={place.id} alt="" sizes={sizes} eager={eager} />
      ) : (
        <picture style={{ background: '#8fa79b' }}>
          <source type="image/avif" srcSet={`/stills/${place.id}-800.avif`} />
          <img
            src={`/stills/${place.id}-800.webp`}
            alt=""
            width={800}
            height={500}
            loading="lazy"
            decoding="async"
          />
        </picture>
      )}
      <Title>
        <Link href={`/places/${place.id}` as Route}>
          <span lang="kn">{place.kn}</span> <span>{place.name}</span>
        </Link>
      </Title>
      <p>{note ?? place.line}</p>
    </article>
  );
}
