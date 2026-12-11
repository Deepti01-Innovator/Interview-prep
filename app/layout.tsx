import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Offerpath: referrals and interview prep',
  description: 'A members-only referral network grouped by function, with AI interview practice, story scoring and resume tailoring.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
