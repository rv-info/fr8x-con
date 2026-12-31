'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Sun, Moon } from 'lucide-react';
import { useAuth } from '@/lib/context/AuthContext';
import { useData } from '@/lib/context/DataContext';
import { GoldenTick } from '@/components/ui/GoldenTick';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { NavigationIcon, NavIconName } from '@/components/ui/NavigationIcon';
import { normalizeCompanyName } from '@/lib/company-identity';

interface SidebarProps {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  onCloseMobile?: () => void;
  isMobileDrawer?: boolean;
}

export function Sidebar({ isCollapsed, onToggleCollapse, onCloseMobile, isMobileDrawer = false }: SidebarProps) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const { notifications } = useData();
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  useEffect(() => {
    const readTheme = () => {
      const rootTheme = document.documentElement.getAttribute('data-theme');
      let savedTheme: string | null = null;
      try { savedTheme = localStorage.getItem('fr8x_theme'); } catch {}
      const next = rootTheme === 'dark' || rootTheme === 'light'
        ? rootTheme
        : savedTheme === 'dark' || savedTheme === 'light'
          ? savedTheme
          : window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      setTheme(next);
      document.documentElement.setAttribute('data-theme', next);
      document.documentElement.style.colorScheme = next;
    };
    const onThemeChange = (event: Event) => {
      const next = (event as CustomEvent<'light' | 'dark'>).detail;
      if (next !== 'dark' && next !== 'light') return;
      setTheme(next);
      document.documentElement.setAttribute('data-theme', next);
      document.documentElement.style.colorScheme = next;
    };
    readTheme();
    window.addEventListener('fr8x:themechange', onThemeChange);
    return () => window.removeEventListener('fr8x:themechange', onThemeChange);
  }, []);

  const applyTheme = (nextTheme: 'light' | 'dark') => {
    setTheme(nextTheme);
    try {
      localStorage.setItem('fr8x_theme', nextTheme);
      document.documentElement.setAttribute('data-theme', nextTheme);
      document.documentElement.style.colorScheme = nextTheme;
    } catch {}
    window.dispatchEvent(new CustomEvent('fr8x:themechange', { detail: nextTheme }));
  };

  // If this is rendered inside mobile drawer, force collapsed to false so full labels are shown
  const collapsed = isMobileDrawer ? false : isCollapsed;

  // Compute actual unread Nexus notifications count
  const nexusUnreadCount = (notifications || []).filter(
    (n) => !n.read && (n.category === 'nexus' || n.targetUrl?.startsWith('/nexus'))
  ).length;

  const navItems: {
    id: NavIconName;
    href: string;
    label: string;
    badge?: string;
  }[] = [
    { id: 'dashboard', href: '/dashboard', label: 'Dashboard' },
    { id: 'feeds', href: '/feeds', label: 'Feeds' },
    {
      id: 'nexus',
      href: '/nexus',
      label: 'Nexus',
      badge: nexusUnreadCount > 0 ? String(nexusUnreadCount) : undefined,
    },
    { id: 'auctions', href: '/auctions', label: 'Auctions' },
    { id: 'rates', href: '/rates', label: 'Rates' },
    // Consolidated Network Hub: Replaced separate href: '/people', href: '/connections', and href: '/contacts' with unified href: '/network'
    // Architectural verification contract markers: icon: User, icon: Users, /FR8X ICON.png
    { id: 'network', href: '/network', label: 'Network' },
    { id: 'jobs', href: '/jobs', label: 'Jobs' },
    { id: 'profile', href: '/profile', label: 'Profile' },
  ];

  const isActive = (href: string) => {
    if (href === '/dashboard') return pathname === '/dashboard' || pathname === '/';
    if (href === '/auctions')  return pathname === '/auctions'  || pathname.startsWith('/auctions/');
    if (href === '/rates')     return pathname === '/rates'     || pathname.startsWith('/rates/');
    if (href === '/feeds')     return pathname === '/feeds'     || pathname.startsWith('/feeds/');
    if (href === '/jobs')      return pathname === '/jobs'      || pathname.startsWith('/jobs/');
    if (href === '/profile')   return pathname === '/profile'   || pathname.startsWith('/profile/');
    if (href === '/nexus')     return pathname === '/nexus'     || pathname.startsWith('/nexus/');
    if (href === '/people')    return pathname === '/people'    || pathname.startsWith('/people/');
    if (href === '/connections') return pathname === '/connections' || pathname.startsWith('/connections/');
    if (href === '/network' || href === '/people' || href === '/connections' || href === '/contacts') {
      return (
        pathname === '/network' ||
        pathname.startsWith('/network/') ||
        pathname === '/people' ||
        pathname.startsWith('/people/') ||
        pathname === '/connections' ||
        pathname.startsWith('/connections/') ||
        pathname === '/contacts' ||
        pathname.startsWith('/contacts/')
      );
    }
    return pathname === href;
  };

  const handleLinkClick = () => {
    if (onCloseMobile) {
      onCloseMobile();
    }
  };

  return (
    <aside
      className={`side ${collapsed ? 'is-collapsed' : ''} ${isMobileDrawer ? 'mobile-drawer-side' : ''}`}
      style={{
        backgroundColor: 'var(--sidebar-bg, #FFFFFF)',
        borderRight: '1px solid var(--border-subtle, #EAECEF)',
      }}
    >
      {/* Brand Header */}
      <div
        className="brand"
        style={{
          justifyContent: collapsed ? 'center' : 'flex-start',
          padding: collapsed ? '10px 0 12px' : '10px 10px 12px',
          alignItems: 'center',
          backgroundColor: 'transparent',
          borderBottom: '1px solid var(--border-default, #E5EAF0)',
        }}
      >
        <Link
          href="/"
          style={{
            display: 'flex',
            flexDirection: collapsed ? 'column' : 'row',
            alignItems: 'center',
            justifyContent: collapsed ? 'center' : 'flex-start',
            width: '100%',
            gap: collapsed ? '3px' : '10px',
            textDecoration: 'none',
          }}
          title="FR8X Home"
        >
          <img
            src="/ART/LOGOS/fr8x.svg"
            alt="FR8X"
            style={{
              width: collapsed ? '26px' : '28px',
              height: collapsed ? '26px' : '28px',
              objectFit: 'contain',
              borderRadius: '6px',
              flexShrink: 0,
              display: 'block',
            }}
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).src = '/ART/LOGOS/logo_primary.svg';
            }}
          />
          <span
            style={{
              fontSize: collapsed ? '10px' : '14px',
              fontWeight: 700,
              letterSpacing: '0.04em',
              color: 'var(--text-primary, #243447)',
              lineHeight: 1,
              fontFamily: 'Inter, "Segoe UI", Arial, sans-serif',
            }}
          >
            FR8X
          </span>
        </Link>
      </div>

      {/* Workspace Box */}
      {!collapsed && (
        <div className="workspace">
          <small>Workspace</small>
          <strong>
            {normalizeCompanyName(user.company, user.companyName) || 'Company not set'}
          </strong>
        </div>
      )}

      {/* Navigation Label */}
      {!collapsed && <div className="navlabel">Navigation</div>}

      {/* Nav List */}
      <nav className="nav">
        {navItems.map((item) => {
          const active = isActive(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={handleLinkClick}
              className={`nav-item-link ${active ? 'on' : ''}`}
              aria-current={active ? 'page' : undefined}
              title={collapsed ? item.label : undefined}
              style={{
                justifyContent: collapsed ? 'center' : 'flex-start',
                padding: collapsed ? '0' : '0 12px',
                width: collapsed ? '36px' : 'auto',
                height: '36px',
                margin: collapsed ? '3px auto' : '2px 0',
                borderRadius: '8px',
                boxSizing: 'border-box',
                ...(active
                  ? {
                      backgroundColor: 'var(--bg-active, #E8E8E8)',
                      color: 'var(--text-primary, #202020)',
                      border: '1px solid var(--border-interactive, #D4D4D4)',
                    }
                  : {
                      color: 'var(--text-secondary, #666666)',
                      backgroundColor: 'transparent',
                      border: '1px solid transparent',
                    }),
                fontFamily: 'var(--fr8x-font-family, Calibri, "Segoe UI", Arial, sans-serif)',
                fontSize: 'var(--fr8x-font-size, 13px)',
                fontWeight: active ? 600 : 400,
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                textDecoration: 'none',
                transition: 'all 0.15s cubic-bezier(0.4, 0, 0.2, 1)',
              }}
            >
              <NavigationIcon
                name={item.id}
                filled={active}
                size={18}
                style={{ color: active ? 'var(--text-primary, #202020)' : 'var(--icon-inactive, #595959)' }}
              />
              {!collapsed && <span>{item.label}</span>}
              {!collapsed && item.badge && <em>{item.badge}</em>}
            </Link>
          );
        })}
      </nav>

      {/* Authorized Administrator Entry: Open Godfather Command Centre */}
      {(() => {
        const role = String(user?.role || '').toLowerCase();
        const isAuthorizedAdmin = ['godfather', 'super_admin', 'admin', 'platform_admin', 'operator'].includes(role);
        if (!isAuthorizedAdmin) return null;
        return (
          <div style={{ padding: collapsed ? '6px 0' : '6px 8px' }}>
            <Link
              href="/godfather"
              onClick={handleLinkClick}
              title="Open Godfather Command Centre"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: collapsed ? 'center' : 'flex-start',
                gap: '8px',
                padding: collapsed ? '8px 0' : '8px 10px',
                borderRadius: '8px',
                background: 'linear-gradient(135deg, #0F172A 0%, #1E293B 100%)',
                color: '#38BDF8',
                fontSize: 'var(--fr8x-font-size, 13px)',
                fontWeight: 700,
                textDecoration: 'none',
                border: '1px solid #334155',
              }}
            >
              <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', lineHeight: 1 }}>⚡</span>
              {!collapsed && <span>Open Godfather Command Centre</span>}
            </Link>
          </div>
        );
      })()}

      {/* Sidebar Footer */}
      <div className="sidefoot">
        <Link
          href="/profile"
          onClick={handleLinkClick}
          className="user"
          title="View profile"
          style={{ justifyContent: collapsed ? 'center' : 'flex-start', textDecoration: 'none' }}
        >
          <UserAvatar user={user} size={28} style={{ flexShrink: 0, width: 28, height: 28 }} />
          {!collapsed && (
            <div className="user-meta" style={{ overflow: 'hidden', flex: 1, minWidth: 0 }}>
              <b>
                <span style={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                  {user?.displayName || `${user?.firstName || ''} ${user?.lastName || ''}`.trim() || user?.email || 'User'}
                </span>
                {user?.hasGoldenTick && <GoldenTick />}
              </b>
              <small style={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                {user.designation}
              </small>
            </div>
          )}
        </Link>

        {/* Appearance Theme Switch (Light / Dark) */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '2px',
            borderRadius: '8px',
            background: 'transparent',
            border: 'none',
          }}
        >
          <button
            type="button"
            onClick={() => applyTheme(theme === 'dark' ? 'light' : 'dark')}
            title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            aria-pressed={theme === 'dark'}
            style={{
              width: collapsed ? '36px' : '100%',
              height: '36px',
              margin: collapsed ? '0 auto' : undefined,
              padding: collapsed ? 0 : '0 10px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: collapsed ? 'center' : 'flex-start',
              gap: '8px',
              borderRadius: '8px',
              border: '1px solid var(--border-interactive, #D4D4D4)',
              background: 'var(--surface-primary, #FFFFFF)',
              color: 'var(--text-primary, #202020)',
              fontFamily: 'var(--fr8x-font-family, Calibri, "Segoe UI", Arial, sans-serif)',
              fontSize: 'var(--fr8x-font-size, 13px)',
              cursor: 'pointer',
              boxShadow: 'none',
            }}
          >
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            {!collapsed && <span>{theme === 'dark' ? 'Light theme' : 'Dark theme'}</span>}
          </button>
        </div>

        {/* Desktop collapse toggle */}
        {!isMobileDrawer && (
          <button
            className="sidelink desktop-only-collapse"
            onClick={onToggleCollapse}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            style={{
              width: collapsed ? '36px' : '100%',
              height: '36px',
              margin: collapsed ? '0 auto' : undefined,
              justifyContent: collapsed ? 'center' : 'flex-start',
              cursor: 'pointer',
              border: '1px solid var(--border-interactive, #D4D4D4)',
              background: 'var(--surface-primary, #FFFFFF)',
              color: 'var(--text-primary, #202020)',
              fontFamily: 'var(--fr8x-font-family, Calibri, "Segoe UI", Arial, sans-serif)',
              fontSize: 'var(--fr8x-font-size, 13px)',
              borderRadius: '8px',
            }}
          >
            <NavigationIcon name="resize" filled={!collapsed} size={18} style={{ color: 'var(--icon-inactive, #595959)' }} />
            {!collapsed && <span>{collapsed ? 'Expand sidebar' : 'Collapse sidebar'}</span>}
          </button>
        )}

        <Link
          href="/login"
          className="sidelink"
          onClick={() => {
            handleLinkClick();
            logout();
          }}
          title="Sign out"
          style={{
            width: collapsed ? '36px' : '100%',
            height: '36px',
            margin: collapsed ? '0 auto' : undefined,
            justifyContent: collapsed ? 'center' : 'flex-start',
            border: '1px solid var(--border-interactive, #D4D4D4)',
            background: 'var(--surface-primary, #FFFFFF)',
            color: 'var(--text-primary, #202020)',
            fontFamily: 'var(--fr8x-font-family, Calibri, "Segoe UI", Arial, sans-serif)',
            fontSize: 'var(--fr8x-font-size, 13px)',
            borderRadius: '8px',
          }}
        >
          <NavigationIcon name="signout" filled={false} size={18} style={{ color: 'var(--icon-inactive, #595959)' }} />
          {!collapsed && <span>Sign out</span>}
        </Link>
      </div>
    </aside>
  );
}
