# FR8X Responsive Engineering Rules & Reference

> Authoritative engineering rules for **FR8X** (`https://con.fr8x.in`) — Next.js 14 App Router + React 18 + TypeScript + existing CSS architecture.  
> Complements already-installed skills: `web-design-guidelines`, `mobile-native`, `fix-layout-shift`, `break-ui`, `ui-ux-pro-max`, `interface-design`, `impeccable`.

---

## A. Horizontal Page Overflow
- Zero unintended document-level horizontal scrolling (`documentElement.scrollWidth <= clientWidth`).
- Never use global `overflow-x: hidden` as a substitute for fixing the offending element.
- Avoid `100vw` calculations that ignore sidebars, padding, or scrollbars.
- Always record the exact offending selector, bounding rect, and CSS declaration when diagnosing overflow.

## B. Tabs & Category Navigation
- Avoid horizontal tab scrolling for primary navigation on mobile.
- Convert desktop tab rows to clean 2-column grids (e.g., `/feeds`, `/rates`, `/profile`), wrapped pill rows with `flex: 0 0 auto; flex-shrink: 0;` (e.g., `/notifications`), or selectors where appropriate.
- Preserve semantic `role="tab"` / `aria-selected` relationships, clear active contrast, and keyboard focus outlines.
- Never shrink typography below FR8X standards solely to force tabs onto one row.

## C. Typography & Text Wrapping
- **Desktop standard:** `Calibri, "Segoe UI", Arial, sans-serif`, **`13px`** base (`--fr8x-font-family`, `--fr8x-font-size`).
- Use Regular (`400`) for normal content and Semibold (`600`)/Bold (`700`) for headings, active labels, and key figures.
- Avoid character-by-character vertical wrapping caused by collapsed flex/grid children: set `min-width: 0` on shrinkable flex/grid items, use normal word wrapping, and apply `overflow-wrap: anywhere` selectively for long IDs/URLs only.
- Never disable browser zoom (`user-scalable=no` / `maximum-scale=1` prohibited).

## D. Flexbox & CSS Grid
- On mobile (`<= 767px`), collapse multi-column `.grid.g2`, `.grid.g3`, `.grid.g4` layouts to single-column `minmax(0, 1fr)`.
- Always set `min-width: 0; max-width: 100%;` on flex/grid children inside cards, forms, and toolbars.
- Avoid unnecessary fixed widths/heights that clip content.

## E. Buttons, Icons & Interactive Controls
- Standard icon-size tokens: inline `16px`, nav `18px`, prominent `20px`, icon-only hit area `36px`.
- Close/dismiss icons: accessible red (`#D92D20` light / `#F87171` dark) with pale-red hover and visible `:focus-visible` outline.
- Keep desktop Rate Details drawer actions in a single horizontal row (`Email Quote`, `Compare`, `Copy`, `Share`, `Favorite`); allow horizontal scrolling on narrow mobile only if needed.

## F. Mobile Application Shell
- Compact sticky top bar (`52px`) + fixed bottom navigation (`60px`) with safe-area insets.
- TopBar right cluster controls (`.top-availability-wrapper`, `.top-device-location`, `.top-location-btn`, `.currency-select`, notifications, user menu) must share uniform `32px` vertical midline alignment.
- Device location uses browser Geolocation API strictly (`Permissions-Policy: geolocation=(self)`), never spoofed cities or manual hub fallbacks.

## G. Forms, Search & Filter Controls
- One clean border per search control — never double borders inside `.feed-search-box`, `.rates-corridor-field`, `.nexus-search-input`, or `.jobs-filter-controls .search-icon-wrap`.
- Search icons use static inline-flex positioning (`position: static`) so they never overlap placeholder text.
- On mobile, stack paired form fields vertically and allow filter bars to wrap cleanly without crushing inputs.

## H. Tables & Dense Commercial Data
- Desktop Rates Matrix preserves sorting, filtering, resizing, `Tentative Transit Time`, 4 distinct KPI summary cards, and `Calibri 13px` pagination.
- Mobile views use adaptive cards or localized horizontal table scrolling only inside the table wrapper — never page-level scroll.

## I. Modals, Drawers, Loaders & Dark Mode
- **Neutral achromatic dark mode:** `#121212` main bg, `#181818` sidebar/secondary, `#1E1E1E` cards/`.sectionbody`/`.tablewrap`, `#242424` elevated, `#363636` borders, `#F2F2F2` primary text, `#B0B0B0` secondary text.
- **Blocking loaders (`Fr8xBlockingLoaderOverlay`):** Must unmount immediately when `active` becomes `false` (no exit-timer hold blocking ready UI), carry inline viewport-centering fallback styles, and be guarded by `authGenRef` monotonic tracking + bounded timeouts.

## J. Responsive Viewport Matrix
- **Mobile portrait:** `320`, `340`, `360`, `375`, `390`, `393`, `398`, `414`, `430` px
- **Tablet & intermediate:** `600`, `768`, `820`, `834`, `1024` px
- **Desktop:** `1280`, `1366`, `1440`, `1600`, `1920` px

## K. Reusable Audit Command
```powershell
node scripts/responsive-audit.mjs --url http://localhost:3000/login
```
Uses already-installed `@playwright/test` with zero extra production dependencies.
