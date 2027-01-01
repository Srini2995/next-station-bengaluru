/** A picture of the 3D city, taken by the engine itself. It shows while the real thing loads, or instead of it. */
export function Still({ id, eager = false }: { id: string; eager?: boolean }) {
  return (
    <div className="still" aria-hidden="true">
      <picture>
        <source
          type="image/avif"
          srcSet={`/stills/${id}-800.avif 800w, /stills/${id}-1280.avif 1280w`}
          sizes="100vw"
        />
        <img
          src={`/stills/${id}-800.webp`}
          alt=""
          width={1280}
          height={800}
          loading={eager ? 'eager' : 'lazy'}
          fetchPriority={eager ? 'high' : 'auto'}
          decoding="async"
        />
      </picture>
    </div>
  );
}
