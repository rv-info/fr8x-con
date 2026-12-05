'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Fr8xMarkLoader, useLoaderLifecycle } from '@/components/ui/LoadingSystem';

export default function DownloadRedirect() {
  const router = useRouter();
  const [redirectPending, setRedirectPending] = useState(true);
  const phase = useLoaderLifecycle(redirectPending, 0);

  useEffect(() => {
    setRedirectPending(false);
  }, []);

  useEffect(() => {
    if (phase === 'idle') router.replace('/login');
  }, [phase, router]);

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--surface-primary, #FFFFFF)',
      }}
    >
      <Fr8xMarkLoader state={phase === 'exiting' ? 'complete' : 'loading'} label="Loading FR8X" />
    </div>
  );
}
