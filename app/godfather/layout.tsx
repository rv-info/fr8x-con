import React from 'react';
import type { Metadata } from 'next';
import { GodfatherAuthProvider } from '@/lib/godfather/context/GodfatherAuthContext';
import { GodfatherShell } from '@/components/godfather/GodfatherShell';

export const metadata: Metadata = {
  title: 'GODFATHER · FR8X Platform Super Admin Console',
  description: 'Privileged internal governance, operations, moderation, billing and audit console for authorized Con.FR8X.IN operators.',
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default function GodfatherRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <GodfatherAuthProvider>
      <GodfatherShell>{children}</GodfatherShell>
    </GodfatherAuthProvider>
  );
}
