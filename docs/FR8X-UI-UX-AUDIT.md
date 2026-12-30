# FR8X Application UI/UX Audit

## Scope and evidence

- Repository route inventory was generated from every `app/**/page.tsx` file: 74 page routes.
- Source review covered the Feeds layout/search path, the Rates page/data ownership path, and the shared Modal/Drawer implementation. Other routes are registered but have not been inspected at component or runtime depth.
- `npm run build` completed successfully, including TypeScript validation and static page generation. The build emitted existing lint warnings, a Google Fonts download warning, and repeated KMS fallback-key security alerts.
- `npm test` did not complete because its `npx -y tsx` step stalled; `tsx` is not installed in the project. Live browser, mobile viewport, keyboard/screen-reader, authenticated workflow, production data, and Core Web Vitals checks remain unverified.
- “NOT TESTED” means no live route interaction verification. It does not mean the route is broken.
- No production data was created, edited, deleted, or transmitted. No database/API changes were made. Existing unrelated worktree changes were preserved. No commit was created.

## Route register

The user goal is inferred from route naming. Per-route primary data source, required/secondary information, responsive behaviour, dependencies, and functional test coverage need source/runtime inspection before they can be marked audited.

| Route | Inferred primary goal | Route source | Status |
|---|---|---|---|
| `/auctions/[id]` | Browse, create or review freight auctions | `app/auctions/[id]/page.tsx` | NOT TESTED |
| `/auctions/create` | Browse, create or review freight auctions | `app/auctions/create/page.tsx` | NOT TESTED |
| `/auctions` | Browse, create or review freight auctions | `app/auctions/page.tsx` | NOT TESTED |
| `/connections` | Manage profile and professional connections | `app/connections/page.tsx` | NOT TESTED |
| `/contacts` | Manage profile and professional connections | `app/contacts/page.tsx` | NOT TESTED |
| `/dashboard` | Public information or application utility | `app/dashboard/page.tsx` | NOT TESTED |
| `/download` | Public information or application utility | `app/download/page.tsx` | NOT TESTED |
| `/feeds` | Read and participate in community feeds | `app/feeds/page.tsx` | NOT TESTED |
| `/godfather/commerce/fees` | Platform administration: fees | `app/godfather/commerce/fees/page.tsx` | NOT TESTED |
| `/godfather/commerce/invoices` | Platform administration: invoices | `app/godfather/commerce/invoices/page.tsx` | NOT TESTED |
| `/godfather/commerce/payments` | Platform administration: payments | `app/godfather/commerce/payments/page.tsx` | NOT TESTED |
| `/godfather/commerce/plans` | Platform administration: plans | `app/godfather/commerce/plans/page.tsx` | NOT TESTED |
| `/godfather/commerce/promotions` | Platform administration: promotions | `app/godfather/commerce/promotions/page.tsx` | NOT TESTED |
| `/godfather/login` | Platform administration: login | `app/godfather/login/page.tsx` | NOT TESTED |
| `/godfather/operations/ads` | Platform administration: ads | `app/godfather/operations/ads/page.tsx` | NOT TESTED |
| `/godfather/operations/auctions` | Platform administration: auctions | `app/godfather/operations/auctions/page.tsx` | NOT TESTED |
| `/godfather/operations/companies` | Platform administration: companies | `app/godfather/operations/companies/page.tsx` | NOT TESTED |
| `/godfather/operations/jobs` | Platform administration: jobs | `app/godfather/operations/jobs/page.tsx` | NOT TESTED |
| `/godfather/operations/master-data` | Platform administration: master data | `app/godfather/operations/master-data/page.tsx` | NOT TESTED |
| `/godfather/operations/rates` | Platform administration: rates | `app/godfather/operations/rates/page.tsx` | NOT TESTED |
| `/godfather/operations/users` | Platform administration: users | `app/godfather/operations/users/page.tsx` | NOT TESTED |
| `/godfather` | Platform administration: godfather | `app/godfather/page.tsx` | NOT TESTED |
| `/godfather/payments` | Platform administration: payments | `app/godfather/payments/page.tsx` | NOT TESTED |
| `/godfather/platform/access` | Platform administration: access | `app/godfather/platform/access/page.tsx` | NOT TESTED |
| `/godfather/platform/audit` | Platform administration: audit | `app/godfather/platform/audit/page.tsx` | NOT TESTED |
| `/godfather/platform/branding` | Platform administration: branding | `app/godfather/platform/branding/page.tsx` | NOT TESTED |
| `/godfather/platform/broadcast` | Platform administration: broadcast | `app/godfather/platform/broadcast/page.tsx` | NOT TESTED |
| `/godfather/platform/config` | Platform administration: config | `app/godfather/platform/config/page.tsx` | NOT TESTED |
| `/godfather/platform/email` | Platform administration: email | `app/godfather/platform/email/page.tsx` | NOT TESTED |
| `/godfather/platform/templates` | Platform administration: templates | `app/godfather/platform/templates/page.tsx` | NOT TESTED |
| `/godfather/platform/terms` | Platform administration: terms | `app/godfather/platform/terms/page.tsx` | NOT TESTED |
| `/godfather/reset-password` | Platform administration: reset password | `app/godfather/reset-password/page.tsx` | NOT TESTED |
| `/godfather/search` | Platform administration: search | `app/godfather/search/page.tsx` | NOT TESTED |
| `/godfather/security/audit` | Platform administration: audit | `app/godfather/security/audit/page.tsx` | NOT TESTED |
| `/godfather/security/blocked-accounts` | Platform administration: blocked accounts | `app/godfather/security/blocked-accounts/page.tsx` | NOT TESTED |
| `/godfather/security/data-health` | Platform administration: data health | `app/godfather/security/data-health/page.tsx` | NOT TESTED |
| `/godfather/security/events` | Platform administration: events | `app/godfather/security/events/page.tsx` | NOT TESTED |
| `/godfather/security/otp-activity` | Platform administration: otp activity | `app/godfather/security/otp-activity/page.tsx` | NOT TESTED |
| `/godfather/security` | Platform administration: security | `app/godfather/security/page.tsx` | NOT TESTED |
| `/godfather/security/password-resets` | Platform administration: password resets | `app/godfather/security/password-resets/page.tsx` | NOT TESTED |
| `/godfather/subscriptions` | Platform administration: subscriptions | `app/godfather/subscriptions/page.tsx` | NOT TESTED |
| `/godfather/support/cases` | Platform administration: cases | `app/godfather/support/cases/page.tsx` | NOT TESTED |
| `/godfather/support/desk` | Platform administration: desk | `app/godfather/support/desk/page.tsx` | NOT TESTED |
| `/godfather/support/lookup` | Platform administration: lookup | `app/godfather/support/lookup/page.tsx` | NOT TESTED |
| `/godfather/support` | Platform administration: support | `app/godfather/support/page.tsx` | NOT TESTED |
| `/godfather/trust-safety/blacklist` | Platform administration: blacklist | `app/godfather/trust-safety/blacklist/page.tsx` | NOT TESTED |
| `/godfather/trust-safety/compliance` | Platform administration: compliance | `app/godfather/trust-safety/compliance/page.tsx` | NOT TESTED |
| `/godfather/trust-safety/moderation` | Platform administration: moderation | `app/godfather/trust-safety/moderation/page.tsx` | NOT TESTED |
| `/godfather/trust-safety/nexus` | Platform administration: nexus | `app/godfather/trust-safety/nexus/page.tsx` | NOT TESTED |
| `/godfather/trust-safety/reports` | Platform administration: reports | `app/godfather/trust-safety/reports/page.tsx` | NOT TESTED |
| `/godfather/trust-safety/sensitive-words` | Platform administration: sensitive words | `app/godfather/trust-safety/sensitive-words/page.tsx` | NOT TESTED |
| `/GODFATHERON` | Platform administration: GODFATHERON | `app/GODFATHERON/page.tsx` | NOT TESTED |
| `/jobs` | Browse or manage logistics jobs | `app/jobs/page.tsx` | NOT TESTED |
| `/login` | Account access and recovery | `app/login/page.tsx` | NOT TESTED |
| `/network/[id]` | Discover and review network partners | `app/network/[id]/page.tsx` | NOT TESTED |
| `/network` | Discover and review network partners | `app/network/page.tsx` | NOT TESTED |
| `/nexus` | Use Nexus workspace and collaboration tools | `app/nexus/page.tsx` | NOT TESTED |
| `/notifications` | Review notifications | `app/notifications/page.tsx` | NOT TESTED |
| `/` | Application landing or authenticated entry | `app/page.tsx` | NOT TESTED |
| `/people/[id]` | Manage profile and professional connections | `app/people/[id]/page.tsx` | NOT TESTED |
| `/people` | Manage profile and professional connections | `app/people/page.tsx` | NOT TESTED |
| `/privacy` | Public information or application utility | `app/privacy/page.tsx` | NOT TESTED |
| `/profile` | Manage profile and professional connections | `app/profile/page.tsx` | NOT TESTED |
| `/r/[id]` | Review a shared rate | `app/r/[id]/page.tsx` | NOT TESTED |
| `/rates` | Find, review and manage freight rates | `app/rates/page.tsx` | NOT TESTED |
| `/ref/[code]` | Resolve referral link | `app/ref/[code]/page.tsx` | NOT TESTED |
| `/register` | Account access and recovery | `app/register/page.tsx` | NOT TESTED |
| `/reset-password/[token]` | Account access and recovery | `app/reset-password/[token]/page.tsx` | NOT TESTED |
| `/reset-password` | Account access and recovery | `app/reset-password/page.tsx` | NOT TESTED |
| `/sitemap` | Public information or application utility | `app/sitemap/page.tsx` | NOT TESTED |
| `/terms` | Public information or application utility | `app/terms/page.tsx` | NOT TESTED |
| `/verify-email/[token]` | Account access and recovery | `app/verify-email/[token]/page.tsx` | NOT TESTED |
| `/verify-email` | Account access and recovery | `app/verify-email/page.tsx` | NOT TESTED |
| `/workspace/subscriptions` | Manage workspace subscription | `app/workspace/subscriptions/page.tsx` | NOT TESTED |

## Defect register

| ID | Area | Priority | Finding / impact | Correction | Status |
|---|---|---:|---|---|---|
| A11Y-01 | Shared Modal and Drawer | P1 | Dialogs advertised `aria-modal` and closed with Escape, but did not contain keyboard focus or restore focus on close. Keyboard users could tab into obscured page content. | Added initial focus, Tab/Shift+Tab containment, Escape handling, focus restoration, and title association. | Implemented; runtime verification blocked |
| FEEDS-01 | Feeds search | P1 | The search input used the same class hooks as global “icon inside input” fields while rendering its icon as a flex sibling. Global absolute positioning and left padding conflicted with that layout, matching the reported icon/text overlap. | Moved the search and Feeds workspace structure into `app/feeds/page.module.css`; gave the icon/input unique scoped classes and removed the overlapping global layout rules. | Implemented; runtime verification blocked |
| FEEDS-02 | Feeds typography | P2 | Reused 14px fallback values made the Feeds surface inconsistent with the requested dense desktop/mobile sizes. | Scoped the font token to 12px desktop and 11.5px mobile; kept iOS search text at 16px to avoid focus zoom. | Implemented; computed-style verification blocked |
| RATES-01 | Rates analytics strip | P2 | New density control and metrics were implemented in the prior pass, but no browser verification or screenshot evidence is available. Counts are computed from the currently loaded client-side directory; they are not server-wide totals. | Labels identify the loaded directory and preference persists in local storage. Needs runtime verification. | Implemented; runtime verification blocked |
| SEC-ENV-01 | Build/deployment configuration | P0 | Production build output repeatedly warned that `GODFATHER_KMS_ENCRYPTION_KEY` is missing and the default fallback is being used. The warning states field-encrypted data is at risk. | No key was changed. Verify the deployed environment and existing encrypted-data compatibility through the approved secrets/rotation process. | Open; outside this UI patch |
| SYS-01 | Global stylesheet | P2 | Many legacy `transition: all` declarations and multiple overflow clipping declarations remain. Broad changes could alter unrelated modules; selectors need route-level impact checks. | No broad CSS rewrite attempted without render evidence. | Open |

## Business and quality workflow results

| Workflow | Result | Evidence |
|---|---|---|
| Rates create/edit/delete | NOT TESTED end to end | Source review shows API ownership checks and provider assignment; no authenticated test environment available. |
| Rates provider vs carrier | Source-reviewed | Existing distinct `sp` provider and `carrier` fields remain. |
| Feeds create/react/comment/save | NOT TESTED | No browser/runtime test. |
| Network search/filter/connection | NOT TESTED | No browser/runtime test. |
| Profile edit/persistence | NOT TESTED | No browser/runtime test. |
| Admin operations | NOT TESTED | Routes enumerated; access/permission flows not exercised. |

## Accessibility and responsive status

No WCAG conformance claim is made. Focus containment was corrected in shared overlays at source level, but contrast, accessible names, target sizes, reduced motion, zoom, focus obscuration, screen-reader output, and keyboard journeys remain unverified. The requested 14 viewport widths and landscape mode were not tested.

## Performance status

No LCP, INP, CLS, API timing, search frequency, bundle size, or rendering cost was measured. No performance score is reported.

## Weighted benchmark scores

Scores are **not assigned** because route execution, browser layout, responsive behaviour, and business workflows lack evidence. Assigning numeric scores from source-only inspection would overstate coverage.

## Recommended next audit sequence

1. Restore dependencies from the existing lockfile and run the required test/build gates.
2. Capture identical desktop/mobile screenshots for each customer-facing route and the shared navigation/overlays.
3. Test P0 business ownership and CRUD journeys in an authorized non-production environment.
4. Inspect routes with tables, forms, dialogs, and dynamic detail pages for keyboard and error recovery.
5. Measure Core Web Vitals in a production-like browser run and label lab versus field data.
6. Review administration routes under an authorized operator account.
7. Consolidate legacy CSS only after screenshots establish the selectors’ actual impact.

## Additional recommendations (not implemented)

| Recommendation | Benefit | Technical approach | Complexity | Cost | Priority | Existing equivalent |
|---|---|---|---:|---|---:|---|
| Route-level browser smoke suite | Catch broken navigation and fatal render errors | Playwright route matrix with auth fixtures | Medium | Engineering time | P1 | Some route-specific scripts exist |
| Mobile viewport regression matrix | Prevent clipped controls and page overflow | Screenshot assertions at representative widths | Medium | Engineering time/CI minutes | No complete suite found |
| Accessible overlay primitive | Consistent focus, Escape and restoration | Extend shared Modal/Drawer with verified focus logic | Low | Engineering time | Shared components exist; correction made here |
| Error-state contract | Consistent recovery from network/permission/server failures | Shared typed error mapping and retry patterns | Medium | Engineering time | Existing error/loading components exist |
| Design token inventory | Reduce conflicting styles | Extract token/component usage report then remove duplicates incrementally | Medium | Engineering time | Central CSS tokens exist |
| Data-table interaction tests | Verify sorting, pagination, selection and empty states | Reusable table test harness | Medium | Engineering time | DataTable exists; coverage unknown |
| Search request observability | Find stale responses and excess calls | Capture request count/latency by workflow | Low | Engineering time | Some debounce/cancellation exists in TopBar |
| Per-route accessibility checks | Make WCAG gaps actionable | Automated axe checks plus keyboard review | Medium | CI and engineering time | No complete suite confirmed |
| Performance budgets | Detect regressions before release | Add bundle and Web Vitals thresholds | Medium | CI/engineering time | No measured budget confirmed |
| Admin permission matrix | Reduce unsafe operator actions | Role fixtures and CRUD authorization tests | High | Test infrastructure | Auth guards exist; full matrix unverified |

## Feeds isolation boundary

The Feeds route now owns its grid, side-rail visibility, filter row, tabs, and search field in a CSS Module. Global design tokens still provide colours and shared application surfaces. This prevents route rules from changing other routes and prevents generic search rules from re-positioning the Feeds icon. It does not isolate application data or provide a security boundary.

## Remaining risks

The application-wide assignment remains incomplete. All routes above remain NOT TESTED in a live browser; several routes have not had source-level component inspection. No screenshots, mobile-device evidence, authenticated workflow evidence, or performance measurements are available. The Feeds CSS Module builds, but the reported overlap still needs browser confirmation. The KMS fallback warning needs a separate deployment-security investigation.



