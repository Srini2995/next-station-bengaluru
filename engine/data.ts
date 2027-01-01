/** Reads the packed files in public/data. scripts/common.py writes them. */

type B = ArrayBuffer;
type Arr =
  | Int8Array<B>
  | Uint8Array<B>
  | Int16Array<B>
  | Uint16Array<B>
  | Int32Array<B>
  | Uint32Array<B>
  | Float32Array<B>;

const kinds = {
  i1: Int8Array,
  u1: Uint8Array,
  i2: Int16Array,
  u2: Uint16Array,
  i4: Int32Array,
  u4: Uint32Array,
  f4: Float32Array,
} as const;

export interface Packed<Meta> {
  arrays: Record<string, Arr>;
  meta: Meta;
}

export async function load<Meta = unknown>(
  name: string,
  signal?: AbortSignal,
): Promise<Packed<Meta>> {
  const response = await fetch(`/data/${name}`, signal ? { signal } : {});
  if (!response.ok || !response.body) throw new Error(`${name}: ${response.status}`);
  const buffer = await new Response(
    response.body.pipeThrough(new DecompressionStream('gzip')),
  ).arrayBuffer();
  const length = new DataView(buffer).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, length))) as {
    arrays: Record<string, [kind: keyof typeof kinds, at: number, size: number]>;
    meta: Meta;
  };
  const arrays: Record<string, Arr> = {};
  for (const [key, [kind, at, size]] of Object.entries(head.arrays)) {
    arrays[key] = new kinds[kind](buffer, 4 + length + at, size);
  }
  return { arrays, meta: head.meta };
}

/** Turns steps back into values, in place. */
export function undelta<T extends Int32Array>(a: T): T {
  for (let i = 1; i < a.length; i += 1) a[i] = a[i]! + a[i - 1]!;
  return a;
}

/** A random number from 0 to 1 that is always the same for the same seed. */
export function hash(n: number) {
  let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
