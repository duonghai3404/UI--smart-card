import type { Metadata } from 'next';
import './globals.css';
import './demo-ui.css';

export const metadata: Metadata = {
  title: 'Smart Student Card | Admin',
  description: 'Smart Student Card admin interface preview',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="vi"><body>{children}</body></html>;
}
