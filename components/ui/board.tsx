import type { ElementType, ReactNode } from 'react';

/** A station name board: Kannada and English, the same size. */
export function Board({
  as: Tag = 'p',
  kn,
  name,
  colour,
  children,
  size = 'm',
  focus = false,
}: {
  as?: ElementType;
  kn: string;
  name: string;
  colour?: string | undefined;
  children?: ReactNode;
  size?: 's' | 'm' | 'l';
  /** Lets a script move the focus here when the board appears. */
  focus?: boolean;
}) {
  return (
    <Tag
      className="board"
      data-size={size}
      style={colour ? { '--band': colour } : undefined}
      tabIndex={focus ? -1 : undefined}
    >
      <span lang="kn">{kn}</span> <span>{name}</span>
      {children}
    </Tag>
  );
}
