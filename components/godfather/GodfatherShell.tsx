'use client';

import React, { useState, useEffect, ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { GodfatherSidebar } from './GodfatherSidebar';
import { GodfatherTopBar } from './GodfatherTopBar';
import { StepUpModal } from './StepUpModal';
import { useGodfatherAuth } from '@/lib/godfather/context/GodfatherAuthContext';
import { GodfatherDataProvider } from '@/lib/godfather/context/GodfatherDataContext';
import { Fr8xBlockingLoaderOverlay, useLoaderLifecycle } from '@/components/ui/LoadingSystem';

interface GodfatherShellProps {
  children: ReactNode;
}

export function GodfatherShell({ children }: GodfatherShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { isAuthenticated, authLoading, logoutOperator } = useGodfatherAuth();
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  const [isClientReady, setIsClientReady] = useState(false);
  const sessionLoaderPhase = useLoaderLifecycle(!isClientReady || authLoading, 0);

  useEffect(() => {
    setIsClientReady(true);
    try {
      setIsSidebarCollapsed(localStorage.getItem('fr8x_gf_sidebar_collapsed') === 'true');
    } catch {}
  }, []);

  const toggleSidebarCollapse = () => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('fr8x_gf_sidebar_collapsed', String(next));
      } catch {}
      return next;
    });
  };

  const isLoginPage =
    pathname.toLowerCase().startsWith('/godfatheron') ||
    pathname.toLowerCase().startsWith('/godfather/login');

  // ── Redirect unauthenticated users to login only AFTER session check completes ──
  useEffect(() => {
    if (!isClientReady || authLoading || sessionLoaderPhase !== 'idle') return;
    if (isLoginPage) return;

    if (!isAuthenticated) {
      router.replace('/godfather/login');
    }
  }, [isAuthenticated, authLoading, isLoginPage, isClientReady, router, sessionLoaderPhase]);

  // ── Login page: render children standalone (fully self-contained) ─────────
  if (isLoginPage) {
    return <>{children}</>;
  }

  if (!isClientReady || authLoading || !isAuthenticated || sessionLoaderPhase === 'exiting') {
    return (
      <Fr8xBlockingLoaderOverlay
        active={!isClientReady || authLoading}
        darkBackdrop={true}
        message="Verifying Godfather Session…"
        delayMs={0}
      />
    );
  }

  // Get active title based on route
  let activeTitle = 'Godfather Command Centre';
  if (pathname === '/godfather/search') activeTitle = 'Global Deep Search';
  else if (pathname === '/godfather/subscriptions') activeTitle = 'Subscription Management';
  else if (pathname === '/godfather/payments') activeTitle = 'Payment & Reconciliation';
  else if (pathname === '/godfather/support') activeTitle = 'Support Desk';
  else if (pathname.startsWith('/godfather/operations/users')) activeTitle = 'Users & Profiles Governance';
  else if (pathname.startsWith('/godfather/operations/companies')) activeTitle = 'Companies & KYC Verification';
  else if (pathname.startsWith('/godfather/operations/auctions')) activeTitle = 'Auctions & Bids Administration';
  else if (pathname.startsWith('/godfather/operations/rates')) activeTitle = 'Rates & Bulk Import Batches';
  else if (pathname.startsWith('/godfather/operations/jobs')) activeTitle = 'Jobs & Advertisements Moderation';
  else if (pathname.startsWith('/godfather/trust-safety/sensitive-words')) activeTitle = 'Sensitive Words & Moderation Filter';
  else if (pathname.startsWith('/godfather/trust-safety/compliance')) activeTitle = 'Compliance, GSTIN & Sanctions Governance';
  else if (pathname.startsWith('/godfather/trust-safety/moderation')) activeTitle = 'Content Moderation Workspace';
  else if (pathname.startsWith('/godfather/trust-safety/nexus')) activeTitle = 'Nexus & Company Reviews';
  else if (pathname.startsWith('/godfather/trust-safety/blacklist')) activeTitle = 'Blacklist & Member Blocks';
  else if (pathname.startsWith('/godfather/trust-safety/reports')) activeTitle = 'Platform Reports & Appeals';
  else if (pathname.startsWith('/godfather/commerce/plans')) activeTitle = 'Plans & Versioned Pricing';
  else if (pathname.startsWith('/godfather/commerce/payments')) activeTitle = 'Payment Gateways & Transaction Methods';
  else if (pathname.startsWith('/godfather/commerce/invoices')) activeTitle = 'Accounting, GST & Monthly Revenue Records';
  else if (pathname.startsWith('/godfather/commerce/fees')) activeTitle = 'Commercial Fees & Benefit Schedules';
  else if (pathname.startsWith('/godfather/platform/terms')) activeTitle = 'Terms & Safety Agreements Governance';
  else if (pathname.startsWith('/godfather/platform/broadcast')) activeTitle = 'Email Broadcast, Promo & Maintenance Desk';
  else if (pathname.startsWith('/godfather/platform/templates')) activeTitle = 'System Notifications & Message Templates';
  else if (pathname.startsWith('/godfather/platform/email')) activeTitle = 'Zoho Email Service & Delivery Logs';
  else if (pathname.startsWith('/godfather/platform/audit')) activeTitle = 'Immutable Platform Audit Ledger';
  else if (pathname.startsWith('/godfather/platform/access')) activeTitle = 'Access Control & Operator Subroles';
  else if (pathname.startsWith('/godfather/platform/config')) activeTitle = 'Feature Flags & System Configuration';
  else if (pathname.startsWith('/godfather/support/lookup')) activeTitle = '360° Customer Dossier Lookup';
  else if (pathname.startsWith('/godfather/support/cases')) activeTitle = 'Support Case Management & Remediation';
  else if (pathname.startsWith('/godfather/support/desk')) activeTitle = 'Complaints, Suggestions & Support Desk';

  return (
    <GodfatherDataProvider>
      <div className="gf-app-layout">
        {/* Mobile Backdrop */}
        {isMobileSidebarOpen && (
          <div
            className="gf-mobile-backdrop"
            onClick={() => setIsMobileSidebarOpen(false)}
          />
        )}

        {/* Sidebar Navigation */}
        <div className={`gf-sidebar-container ${isSidebarCollapsed ? 'collapsed' : ''} ${isMobileSidebarOpen ? 'mobile-visible' : ''}`}>
          <React.Suspense fallback={<div className="gf-sidebar" />}>
            <GodfatherSidebar collapsed={isSidebarCollapsed} onToggleCollapse={toggleSidebarCollapse} />
          </React.Suspense>
        </div>

        {/* Main Workspace View */}
        <div className="gf-main-container">
          <GodfatherTopBar
            activeTitle={activeTitle}
            onMobileMenuClick={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)}
          />
          <main className="gf-content-viewport">{children}</main>
        </div>

        {/* Step-Up Verification Modal */}
        <StepUpModal />
      </div>
    </GodfatherDataProvider>
  );
}
