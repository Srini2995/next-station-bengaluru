import type { Route } from 'next';
import Link from 'next/link';
import { site } from '@/lib/site';

export function Footer() {
  return (
    <footer className="foot">
      <p className="foot-name">
        <span lang="kn">ಮತ್ತೆ ಬನ್ನಿ</span>
        <span>Come again</span>
      </p>
      <p>
        Map data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>.
        Metro and bus timetables are public data under the same open licence. This is an independent
        project, not a site of BMRCL or BMTC, so check with them before a trip that matters.
      </p>
      <ul>
        <li>
          <Link href={'/about' as Route}>How it was made</Link>
        </li>
        <li>
          <Link href={'/about#photos' as Route}>Photo credits</Link>
        </li>
        <li>
          <a href={site.repo}>Code on GitHub</a>
        </li>
      </ul>
    </footer>
  );
}
