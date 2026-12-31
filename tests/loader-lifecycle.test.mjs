import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const loadingSystemSrc = fs.readFileSync(path.join(root, 'components/ui/LoadingSystem.tsx'), 'utf8');
const appShellSrc = fs.readFileSync(path.join(root, 'components/layout/AppShell.tsx'), 'utf8');
const authContextSrc = fs.readFileSync(path.join(root, 'lib/context/AuthContext.tsx'), 'utf8');

describe('Global Loader & Auth Lifecycle Remediation', () => {
  it('unmounts Fr8xBlockingLoaderOverlay immediately when active is false', () => {
    assert.match(loadingSystemSrc, /if\s*\(!active\s*\|\|\s*phase\s*===\s*'idle'\)\s*return\s*null;/);
  });

  it('centers Fr8xBlockingLoaderOverlay inline so stale CSS chunks cannot misposition it at top', () => {
    assert.match(loadingSystemSrc, /position:\s*'fixed'/);
    assert.match(loadingSystemSrc, /inset:\s*0/);
    assert.match(loadingSystemSrc, /alignItems:\s*'center'/);
    assert.match(loadingSystemSrc, /justifyContent:\s*'center'/);
  });

  it('does not block authenticated AppShell rendering on a loader exit animation timer', () => {
    assert.doesNotMatch(appShellSrc, /sessionLoaderPhase\s*!==\s*'exiting'/);
    assert.match(appShellSrc, /\{!isBlockingSession\s*&&\s*\(/);
  });

  it('guards AuthContext initial session hydration with monotonic generation tracking and bounded timeout', () => {
    assert.match(authContextSrc, /const authGenRef = React\.useRef\(0\);/);
    assert.match(authContextSrc, /const myGen = \+\+authGenRef\.current;/);
    assert.match(authContextSrc, /Promise\.race\(\[supabase\.auth\.getSession\(\), sessionTimeoutPromise\]\)/);
  });

  it('runs AppShell redirect watchdog even when isLoading stays true', () => {
    assert.match(appShellSrc, /if\s*\(isLoading\s*\|\|\s*!isAuthenticated\)/);
  });

  it('preserves active Service Worker cache v7.2.0 inside AppShell', () => {
    assert.match(appShellSrc, /key !== 'fr8x-cache-v7\.2\.0'/);
    assert.doesNotMatch(appShellSrc, /key !== 'fr8x-cache-v7\.0\.0'/);
  });
});
