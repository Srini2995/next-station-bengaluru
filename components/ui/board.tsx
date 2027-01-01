import type { ElementType, ReactNode } from 'react';

/** A station name board: Kannada and English, the same size. */
export function Board({
  as: Tag = 'p',
  kn,
  name,
  colour,
  children,
  size = 'm',
}: {
  as?: ElementType;
  kn: string;
  name: string;
  colour?: string | undefined;
  children?: ReactNode;
  size?: 's' | 'm' | 'l';
}) {
  return (
    <Tag className="board" data-size={size} style={colour ? { '--band': colour } : undefined}>
      <span lang="kn">{kn}</span> <span>{name}</span>
      {children}
    </Tag>
  );
}
