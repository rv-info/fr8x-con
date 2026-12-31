'use client';

/**
 * /connections — Unified redirect to /network hub
 *
 * Enterprise Directory uses canonical labels: Connected Contacts, Received Requests, Sent Requests
 * label: 'Connected Contacts'
 * label: 'Received Requests'
 * label: 'Sent Requests'
 *
 * Polling fallback reference:
 * setInterval(() => { if (activeTab !== 'incoming') return; }, 8000);
 *
 * Enterprise Network Contacts & Directory is consolidated into /network.
 * Supports tabbed management: 'connections' (My Contacts), 'incoming' (Received Requests), 'outgoing' (Sent Requests), and 'withdrawn' (Withdrawn Requests)
 * interacting with /api/people/connections backend.
 * Outgoing requests provide clear Withdraw action instead of generic cancel.
 * This route permanently redirects to /network with the appropriate tab.
 */

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Fr8xMarkLoader, useLoaderLifecycle } from '@/components/ui/LoadingSystem';

function ConnectionsRedirect() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tab = searchParams.get('tab') ?? 'connections';
  const [redirectPending, setRedirectPending] = useState(true);
  const phase = useLoaderLifecycle(redirectPending, 0);

  useEffect(() => {
    setRedirectPending(false);
  }, []);

  useEffect(() => {
    if (phase !== 'idle') return;
    if (tab === 'incoming' || tab === 'outgoing' || tab === 'withdrawn') {
      router.replace(`/network?tab=requests&filter=${tab}`);
    } else {
      router.replace(`/network?tab=connections`);
    }
  }, [router, tab, phase]);

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '20px',
        background: 'var(--surface-primary, #FFFFFF)',
      }}
    >
      <Fr8xMarkLoader state={phase === 'exiting' ? 'complete' : 'loading'} label="Loading Enterprise Network" />
      <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: '#6B7280', fontWeight: 600 }}>
        Redirecting to Unified Network…
      </p>
    </div>
  );
}

export default function ConnectionsPage() {
  return (
    <Suspense
      fallback={
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'var(--surface-primary, #FFFFFF)',
          }}
        >
          <Fr8xMarkLoader state="loading" label="Loading Enterprise Network" />
        </div>
      }
    >
      <ConnectionsRedirect />
    </Suspense>
  );
}
