import '@fontsource-variable/inter/index.css';
import './globals.css';

export const metadata = {
  title: 'ArchLens · GitHub Architecture Explorer',
  description:
    'Explore interactive architecture diagrams and ask questions about GitHub repositories.',
  icons: { icon: '/mark.svg' },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
