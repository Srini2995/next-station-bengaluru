'use client';
import type { Route } from 'next';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useRef } from 'react';

const links = [
  { href: '/', name: 'Journey' },
  { href: '/explore', name: 'Explore' },
  { href: '/places', name: 'Places' },
  { href: '/metro', name: 'Metro' },
  { href: '/about', name: 'About' },
] as const;

export function Header() {
  const path = usePathname();
  const menu = useRef<HTMLDetailsElement>(null);
  const here = (href: string) => (href === '/' ? path === '/' : path.startsWith(href));
  const close = () => {
    if (menu.current) menu.current.open = false;
  };
  const list = links.map(({ href, name }) => (
    <li key={href}>
      <Link href={href as Route} aria-current={here(href) ? 'page' : undefined} onClick={close}>
        {name}
      </Link>
    </li>
  ));
  return (
    <header className="top">
      <Link href="/" className="top-name">
        <svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true">
          <path d="M3 9h22" stroke="#b25fc0" strokeWidth="4" strokeLinecap="round" />
          <path d="M9 3v22" stroke="#1db465" strokeWidth="4" strokeLinecap="round" />
          <path d="M14.500 19h10.500" stroke="#f2c500" strokeWidth="4" strokeLinecap="round" />
          <circle cx="9" cy="9" r="4.200" fill="#fff" stroke="#0c2f24" strokeWidth="2" />
        </svg>
        <span>
          Next Station, <b>Bengaluru</b>
        </span>
      </Link>
      <nav aria-label="Main" className="top-wide">
        <ul>{list}</ul>
      </nav>
      <details ref={menu} className="top-small">
        <summary>Menu</summary>
        <nav aria-label="Main">
          <ul>{list}</ul>
        </nav>
      </details>
    </header>
  );
}
