import type { ReactNode } from 'react';
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-IN">
      <body style={{ margin: 0 }}>{children}</body>
    </html>
  );
}
