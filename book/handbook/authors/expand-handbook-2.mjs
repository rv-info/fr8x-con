import fs from 'node:fs';
import path from 'node:path';

const chaptersDir = path.join(process.cwd(), 'book', 'handbook', 'chapters');
const MARKER_START = '<!-- HANDBOOK_EXPAND2_START -->';
const MARKER_END = '<!-- HANDBOOK_EXPAND2_END -->';

function esc(s) {
  return String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

function appendClean2(partNum, htmlChunk) {
  const filePath = path.join(chaptersDir, `part${String(partNum).padStart(2, '0')}.html`);
  let content = fs.readFileSync(filePath, 'utf8');
  const s = content.indexOf(MARKER_START);
  const e = content.indexOf(MARKER_END);
  if (s !== -1 && e !== -1) {
    content = content.slice(0, s) + content.slice(e + MARKER_END.length);
  }
  content = content.trimEnd() + `\n\n${MARKER_START}\n${htmlChunk}\n${MARKER_END}\n`;
  fs.writeFileSync(filePath, content, 'utf8');
}

// ============================================================================
// 1. PART IV (+20 CHAPTERS): B2B DIPLOMATIC PHRASEBOOK
// ============================================================================
const phraseTopics = [
  ['Opening a Cold Business Email', 'Earn 15 seconds of attention from a busy forwarding director without sounding like spam.', '"Noticed your team handles active INNSA/INMUN lanes—quick question on how you organize weekly carrier rate emails."'],
  ['Transitioning from Tech to Business Outcome', 'Convert a software capability into money, time, or risk saved.', '"Instead of talking about database parsing, what this means for your desk is turning a 20-minute quote into a 60-second lookup."'],
  ['Framing INR Pricing Confidently', 'Present ₹1,500–₹9,999 without sounding apologetic or cheap.', '"Plans run on transparent 30-day INR cycles—starting at ₹0 for 30 days and ₹1,500/month for Professional, with zero booking commission."'],
  ['Asking Discovery Questions Naturally', 'Uncover real pain before pitching screens.', '"Before I show you anything on screen, which part slows your team down more—organizing carrier rate sheets or vetting new credit shippers?"'],
  ['Summarizing a Demo Meeting', 'Confirm mutual understanding in 3 crisp sentences.', '"To recap what you liked today: the AI Rate Parser for Monday circulars, Nexus credit checks, and zero disruption to your Tally setup."'],
  ['Handling Silence After a Proposal', 'Re-open conversation with dignity, zero desperation.', '"No rush at all—sharing one quick example of how a similar CHA team uses the Rate Matrix when quoting clients."'],
  ['Acknowledging Missing Features Honestly', 'Build long-term trust when asked about e-BL or accounting.', '"To be completely transparent, we do not issue Bills of Lading or replace Tally today—we focus purely on front-office rate speed and counterparty trust."'],
  ['Explaining Security Without Jargon', 'Reassure non-technical owners about data isolation.', '"Think of Row-Level Security like locked private bank lockers inside one secure building—no other company can open yours."'],
  ['Explaining Manual UTR Convenience', 'Make Indian finance teams feel understood.', '"Your accounts team does not need a corporate credit card—they can pay by standard NEFT and enter the UTR reference right in checkout."'],
  ['Positioning Alongside Legacy ERPs', 'Disarm CargoWise and Logi-Sys resistance.', '"Keep CargoWise for B/Ls and accounting; use FR8X Connect as your commercial window for spot auctions and rate benchmarking."'],
  ['Inviting a Prospect to a 15-Minute Call', 'Make saying yes effortless.', '"Would Thursday at 4 PM work for a quick 15-minute screen share focused strictly on your top two trade lanes?"'],
  ['Writing Diplomatic LinkedIn Connection Notes', 'Get accepted by maritime directors.', '"Hi [Name], building FR8X Connect for Indian & global forwarders—would value connecting with fellow maritime professionals around [Port Hub]."'],
  ['Writing Crisp WhatsApp Nudges', 'Respect mobile screen brevity.', '"Hi [Name], just checking if your pricing lead had a chance to test the 30-day trial on one lane—happy to help anytime."'],
  ['Deflecting Aggressive Price Haggling', 'Hold value calmly without arguing.', '"At ₹1,500/month with zero TEU commission, the price is already structured for lean forwarders—start on the ₹0 30-day trial first so you verify the ROI."'],
  ['Asking for a Referral After a Good Demo', 'Grow organically through peer trust.', '"Glad the Rate Matrix clicked for you—if you know another independent forwarder or CHA who still quotes off WhatsApp, feel free to share my contact."'],
  ['Confirming Next Steps Before Ending Any Call', 'Never end a meeting with vague "we will see."', '"So our next step is simple: I will WhatsApp your ₹0 trial link now, and we will reconnect next Tuesday for 10 minutes on your first uploaded sheet."'],
  ['Writing Clear Proposal Cover Letters', 'Frame value clearly for co-directors.', '"This 1-page summary outlines how [Company] can test FR8X Connect free for 30 days alongside existing systems, with flat INR plans afterward."'],
  ['Explaining Zero-Commission SaaS to NVOCCs', 'Remove fear of brokerage disintermediation.', '"We are software infrastructure, not a freight broker—we never take a percentage cut of your box or slot margins."'],
  ['Re-Engaging Dormant Trial Users', 'Turn inactive signups into active users.', '"I noticed your team has not uploaded a rate sheet yet—send me one carrier email and I will show you how cleanly FR8X parses it in 3 minutes."'],
  ['Gracefully Accepting a "Not Now"', 'Leave a lasting impression of professionalism.', '"Thank you for being candid, [Name]. Wishing your team a strong shipping quarter—con.fr8x.in is always open whenever timing fits."']
];

let p4Exp2 = '';
phraseTopics.forEach((pt, idx) => {
  p4Exp2 += `
<article class="chapter" id="p4-phr-${idx + 1}">
  <div class="chapter-num">Part IV · Diplomatic Phrasebook ${idx + 1}</div>
  <h1>${esc(pt[0])}</h1>
  <p><strong>Communication Goal:</strong> ${esc(pt[1])}</p>
  <blockquote><strong>Recommended Phrasing:</strong> ${esc(pt[2])}</blockquote>
  <p><strong>Why This Works:</strong> It respects the customer’s time, avoids exaggerated sales hype, and keeps the focus on measurable freight forwarding outcomes.</p>
</article>`;
});
appendClean2(4, p4Exp2);

// ============================================================================
// 2. PART V (+20 CHAPTERS): ANNOTATED DEMO STORYBOARDS
// ============================================================================
const storyboards = [
  'Opening 60 Seconds: Setting the Agenda & Asking About Their Lanes',
  'Storyboard 1: Searching INNSA -> AEJEA on the UN/LOCODE Rate Matrix',
  'Storyboard 2: Filtering Equipment Types (20GP / 40HC / 40RF / LCL / AIR)',
  'Storyboard 3: Pasting a Messy Carrier Email into AI Rate Sheet Parser',
  'Storyboard 4: Reviewing Parsed Confidence Notes Before Saving',
  'Storyboard 5: Demonstrating Bulk Rate Import for NVOCC FAK Sheets',
  'Storyboard 6: Creating a Live Spot Reverse Auction in 45 Seconds',
  'Storyboard 7: Comparing Incoming Auction Bids (Price + Transit + Free Time)',
  'Storyboard 8: Looking Up a Counterparty on Nexus Reviews',
  'Storyboard 9: Explaining Anti-Self-Review & KYB Verification Shields',
  'Storyboard 10: Searching Verified Domestic & Overseas Partners in /people',
  'Storyboard 11: Starting a Commercial Thread in Direct Contacts CRM',
  'Storyboard 12: Posting & Filtering Maritime Vacancies on /jobs',
  'Storyboard 13: Checking Morning Operational Advisories on /feeds',
  'Storyboard 14: Explaining Privacy Controls (`UserPrivacySettings`) to Directors',
  'Storyboard 15: Showing Shareable `/r/` Profile Credentials',
  'Storyboard 16: Walking Through `sub_trial` (₹0) to `sub_enterprise` (₹9,999)',
  'Storyboard 17: Demonstrating Razorpay Instant UPI/Card vs. Manual NEFT UTR',
  'Storyboard 18: Handling "Do You Do e-BL or Accounting?" Live on Screen',
  'Storyboard 19: Closing the Demo with a Concrete 30-Day Trial Next Step'
];

let p5Exp2 = '';
storyboards.forEach((sb, idx) => {
  p5Exp2 += `
<article class="chapter" id="p5-sb-${idx + 1}">
  <div class="chapter-num">Part V · Demo Storyboard ${idx + 1}</div>
  <h1>${esc(sb)}</h1>
  <table>
    <thead><tr><th>Demo Element</th><th>Exact Execution Guidance</th></tr></thead>
    <tbody>
      <tr><td><strong>What to Show on Screen</strong></td><td>Keep the browser zoomed cleanly (100%), highlight only the active module, and avoid opening unrelated developer tabs.</td></tr>
      <tr><td><strong>What to Say (20 Seconds)</strong></td><td>Connect what is on screen directly to the prospect's daily forwarding workflow—never recite technical stack details unless asked.</td></tr>
      <tr><td><strong>Check-In Question</strong></td><td><em>"Does this match how your team handles this step today, or where does your current workflow slow down?"</em></td></tr>
    </tbody>
  </table>
</article>`;
});
appendClean2(5, p5Exp2);

// ============================================================================
// 3. PART VI (+20 CHAPTERS): REGIONAL & PORT-HUB OUTREACH PLAYBOOKS
// ============================================================================
const hubs = [
  'Mumbai / Ballard Estate & Nhava Sheva (INNSA) CHA Cluster',
  'Andheri East / Sahar Air Cargo Complex Forwarders',
  'Mundra (INMUN) & Gandhidham / Kandla Export Agents',
  'Ahmedabad & Vatva Industrial Freight Forwarders',
  'Surat & Hazira (INHAZ) Textile/Chemical Forwarders',
  'Pune / Chakan Automotive & Engineering Forwarders',
  'Delhi NCR & ICD Tughlakabad (INTKD) Consolidators',
  'Ludhiana & Punjab Inland ICD Forwarders',
  'Jaipur & Moradabad Handicraft/Stone Exporters & Agents',
  'Chennai (INMAA) & Ennore Automotive/Electronics Cluster',
  'Coimbatore & Tiruppur Textile/Machinery Forwarders',
  'Bengaluru Air Cargo & Tech-Hardware Forwarders',
  'Hyderabad Pharma & Cold-Chain (40RF) Forwarders',
  'Cochin (INCOK) Spice, Coir & Seafood Reefer Agents',
  'Tuticorin (INTUT) Granite & Colombo-Feeder Forwarders',
  'Kolkata (INCCU) & Haldia East-Coast & Nepal Transit Agents',
  'Visakhapatnam (INVTZ) & Krishnapatnam Deep-Water Agents',
  'Dubai / Jebel Ali (AEJEA) Indo-Gulf Partner Outreach',
  'Singapore (SGSIN) & Port Klang ASEAN Co-Loading Outreach',
  'Rotterdam / Hamburg European Agency Partner Outreach'
];

let p6Exp2 = '';
hubs.forEach((hb, idx) => {
  p6Exp2 += `
<article class="chapter" id="p6-hub-${idx + 1}">
  <div class="chapter-num">Part VI · Hub Outreach ${idx + 1}</div>
  <h1>Regional Outreach Playbook: ${esc(hb)}</h1>
  <p><strong>Local Hook:</strong> Mention the exact port/ICD hub in your subject line and opening sentence so the prospect immediately recognizes relevance to their local cargo mix.</p>
  <p><strong>Primary Value Angle:</strong> Lead with UN/LOCODE rate discovery for their dominant corridors, Nexus counterparty vetting for unfamiliar buyers, and zero-commission INR pricing (with Manual NEFT UTR support for local accounts teams).</p>
</article>`;
});
appendClean2(6, p6Exp2);

// ============================================================================
// 4. PART VIII (+15 CHAPTERS): ADDITIONAL EDGE-CASE OBJECTION DOSSIERS (9-PT)
// ============================================================================
const edgeObjections = [
  ['Can we get a one-time lifetime deal?', 'Bargain hunting or aversion to recurring SaaS fees.', 'Confirm they understand ongoing cloud hosting, security, and support costs.', 'We keep pricing simple and sustainable on 30-day INR cycles (₹1,500 Pro / ₹3,000 Premium) so we can continuously maintain cloud reliability, security updates, and support without hidden charges.', 'One-time lifetime software often gets abandoned when vendor revenue dries up. Predictable monthly INR plans ensure FR8X Connect stays actively maintained and governed for your business.', 'Offer 12-for-10 annual prepay if they prefer fewer invoices.', 'Show /workspace/subscriptions 30-day transparent catalog.', 'Never promise lifetime free access.', '"Happy to discuss an annual billing option once your team completes the ₹0 30-day trial."'],
  ['What if our office internet is slow?', 'Concern that heavy web apps will lag at port/ICD offices.', 'Reassure them on lightweight design and bounded queries.', 'FR8X Connect is hosted on Cloudflare’s global edge network and enforces bounded database queries (50 rows per page by default), so screens load cleanly even on standard office connections.', 'Because we avoid bloated client-side downloads and paginate tables cleanly, daily rate searches remain responsive.', 'Test live on their office Wi-Fi during the demo.', 'Load /rates on a live screen share.', 'Never blame their ISP.', '"Test it directly on your office connection during the ₹0 30-day trial."'],
  ['Can multiple branch users share one login?', 'Trying to save ₹1,500 by sharing one password across 10 people.', 'Explain auditability and security risks politely.', 'For security, first-login OTP verification, and clean accountability in Nexus/Auctions, each operator should use their own verified credentials—with Premium (₹3,000/mo) and Enterprise (₹9,999/mo) built for growing teams.', 'Shared passwords break audit trails when someone changes a rate or submits an auction bid.', 'Recommend Pro for solo/tiny desks and Premium/Enterprise for multi-user branches.', 'Show /workspace/subscriptions plan tiers.', 'Never encourage password sharing.', '"Premium at ₹3,000/mo is designed cleanly for growing multi-person desks."'],
  ['Does it integrate directly with ICEGATE?', 'Checking if customs EDI filing is built-in.', 'Be 100% transparent.', 'No—FR8X Connect does not file Shipping Bills or Bills of Entry on ICEGATE. Keep your existing CHA/customs software for ICEGATE filing, and use FR8X to win freight, benchmark rates, and vet counterparties.', 'Clear boundaries keep your customs compliance untouched while upgrading your commercial desk.', 'Show how CHAs pair ICEGATE tools with FR8X.', 'Show /rates and /auctions.', 'Never imply ICEGATE EDI integration exists.', '"Your ICEGATE filing software stays untouched—FR8X helps your CHA team capture freight margin too."'],
  ['Can we export or keep track of our own data?', 'Fear of data lock-in.', 'Clarify ownership.', 'You never lose your original carrier emails or spreadsheets—FR8X simply structures them for fast daily use alongside your internal files.', 'Your commercial data and client relationships remain strictly yours.', 'Explain parallel workflow.', 'Show Rate Matrix search & clean tabular view.', 'Never claim automated ERP sync if not built.', '"You keep all your existing files and use FR8X as your fast commercial workspace."'],
  ['What if a bidder backs out after winning an auction?', 'Fear of non-serious quotes in spot auctions.', 'Explain accountability mechanisms.', 'Every bidder on FR8X is an OTP-verified, platform-governed member, and repeated bad-faith behavior can be reported to Trust & Safety and reflected in Nexus accountability.', 'Unlike anonymous WhatsApp groups, identity and governance create real commercial discipline.', 'Encourage checking Nexus reviews before awarding.', 'Show /nexus and verified profiles.', 'Never claim legal enforcement of spot quotes.', '"Every participant is verified and accountable under platform governance and Nexus."'],
  ['How do you verify foreign overseas companies?', 'Checking trust for cross-border agency partnerships.', 'Explain KYB + Nexus peer reviews.', 'Companies undergo corporate registration checks in Godfather KYB, and you can inspect peer operational/payment reviews in Nexus plus direct chat history before committing cargo.', 'Always combine platform verification with your normal agency due diligence.', 'Recommend starting with trial shipments before extending credit.', 'Show /people and /nexus.', 'Never guarantee foreign credit solvency.', '"Combine our KYB shield and Nexus peer reviews with your standard agency vetting."'],
  ['Can we advertise our NVOCC sailings on FR8X?', 'Looking for promotional visibility.', 'Show Trade Feed + Godfather-managed Ads.', 'Yes—you can publish weekly sailing cutoffs and open space updates directly on /feeds, upload bulk FAK sheets to /rates, and enquire about featured placement.', 'Organic Trade Feed + Bulk Rate Matrix gives consistent visibility to active forwarders.', 'Show /feeds and /rates.', 'Demo a sample Trade Feed cutoff post.', 'Never promise guaranteed ad click counts.', '"Publish your weekly sailing cutoffs on /feeds and bulk rates on /rates right away."'],
  ['Why pay monthly instead of per-lead?', 'Comparing SaaS to IndiaMART pay-per-lead models.', 'Highlight why flat SaaS is far fairer.', 'Pay-per-lead portals sell the same enquiry to 10 competitors and inflate costs. FR8X charges a flat ₹1,500–₹3,000/month with 0% commission on your bookings and unlimited daily workspace utility.', 'You keep 100% of your freight margin as your volume grows.', 'Compare ₹1,500/mo against one lead-portal recharge.', 'Show /workspace/subscriptions.', 'Never attack lead portals rudely.', '"Flat INR SaaS means your cost stays fixed even as your monthly bookings grow."'],
  ['Is GST extra on the ₹1,500 plan?', 'Clarifying final invoice amount for accounts.', 'Answer cleanly based on checkout quote.', 'Applicable GST is calculated transparently right inside `/workspace/subscriptions` before you confirm payment via Razorpay or Manual NEFT UTR.', 'Your accounts team sees the exact payable INR figure upfront with zero surprises.', 'Point to `/api/billing/quote` checkout summary.', 'Show the checkout breakdown screen.', 'Never guess tax percentages offhand without checking checkout.', '"The exact INR + GST breakdown displays clearly on the checkout screen before payment."'],
  ['What if our Manual UTR verification takes too long?', 'Urgency when accounts sends NEFT.', 'Reassure on direct escalation.', 'Once you submit your NEFT/RTGS UTR in checkout, our billing team verifies it promptly—and you can email support@fr8x.in with your UTR reference for priority check.', 'For instant 10-second activation, Razorpay UPI/Card is also available anytime.', 'Offer Razorpay UPI if urgent.', 'Show Manual UTR + Razorpay toggle.', 'Never promise instant automated bank-API reconciliation if manual.', '"Submit your UTR and drop a quick note to support@fr8x.in if you need priority activation."'],
  ['Can we downgrade or cancel if needed?', 'Checking lock-in risk.', 'Reassure on 30-day cycle flexibility.', 'Plans run on clean 30-day cycles with no multi-year lock-in. You stay because the workspace delivers value, not because of a trap contract.', 'Zero lock-in builds confidence to start immediately.', 'Show 30-day plan structure.', 'Show `/workspace/subscriptions`.', 'Never hide cancellation terms.', '"Clean 30-day cycles—zero long-term lock-in."'],
  ['Do you offer white-label portals?', 'Enterprise agency asking for custom branding.', 'Be honest about current scope.', 'Today FR8X Connect operates as a unified verified network (`con.fr8x.in`) rather than a standalone white-label ERP, so every member benefits from shared network liquidity and Nexus trust.', 'Your company still gets a clean shareable `/r/` profile credential.', 'Highlight Enterprise Custom (₹9,999/mo) for multi-branch teams.', 'Show `/r/` profile link.', 'Never promise custom white-label builds lightly.', '"FR8X is a unified verified network—your company gets its own shareable verified profile link."'],
  ['Can shippers see our forwarder-to-forwarder co-load rates?', 'Worry about retail clients seeing wholesale rates.', 'Clarify audience & privacy.', 'You control what you publish on `/rates` and which remarks/scopes you specify, while auction bids go strictly to the requesting RFQ owner.', 'Wholesale vs. retail rate discipline remains in your hands.', 'Recommend clearly marking wholesale/co-load scope in remarks.', 'Show `/rates` remarks field.', 'Never dismiss wholesale confidentiality.', '"You control what is published and can clearly scope co-load vs. direct terms."'],
  ['What happens when our 30-day trial expires?', 'Fear of losing access abruptly or surprise charges.', 'Explain clear transition.', 'There are no surprise auto-charges if you do not enter a card. At Day 30, you simply choose Professional (₹1,500), Premium (₹3,000), or Enterprise (₹9,999) via Razorpay or Manual UTR to continue.', 'Your team evaluates calmly for a full month before deciding.', 'Send Day-25 friendly reminder.', 'Show `sub_trial` -> `sub_pro` path.', 'Never use dark-pattern auto-billing.', '"Zero surprise charges—upgrade calmly at Day 30 only if you see clear value."']
];

let p8Exp2 = '';
edgeObjections.forEach((o, idx) => {
  const [said, meaning, understand, best, ext, alt, evidence, notSay, followup] = o;
  p8Exp2 += `
<article class="chapter" id="p8-edge-${idx + 1}">
  <div class="chapter-num">Part VIII · Edge-Case Objection ${idx + 1}</div>
  <h1>"${esc(said)}"</h1>
  <table>
    <thead><tr><th style="width:28%;">Response Element</th><th>Guidance &amp; Ready-to-Use Language</th></tr></thead>
    <tbody>
      <tr><td><strong>1. Customer Objection</strong></td><td><em>"${esc(said)}"</em></td></tr>
      <tr><td><strong>2. What They Really Mean</strong></td><td>${esc(meaning)}</td></tr>
      <tr><td><strong>3. Understand Before Replying</strong></td><td>${esc(understand)}</td></tr>
      <tr><td><strong>4. Best Professional Response</strong></td><td>"${esc(best)}"</td></tr>
      <tr><td><strong>5. Extended Response</strong></td><td>${esc(ext)}</td></tr>
      <tr><td><strong>6. Alternative Responses</strong></td><td>${esc(alt)}</td></tr>
      <tr><td><strong>7. Evidence to Demonstrate</strong></td><td>${esc(evidence)}</td></tr>
      <tr><td><strong>8. What NOT to Say</strong></td><td>${esc(notSay)}</td></tr>
      <tr><td><strong>9. Follow-Up Communication</strong></td><td><em>${esc(followup)}</em></td></tr>
    </tbody>
  </table>
</article>`;
});
appendClean2(8, p8Exp2);

// ============================================================================
// 5. PART IX (+20 CHAPTERS): COMPLETE CAMPAIGN PACKS
// ============================================================================
const campaigns = [
  '30-Day Free Trial Launch Pack', 'AI Rate Sheet Parser Speed Pack', 'Reverse Freight Auction Liquidity Pack',
  'Nexus Credit-Risk Protection Pack', 'CHA Ocean-Margin Expansion Pack', 'NVOCC Zero-Commission Slot Pack',
  'Maritime Jobs Board Hiring Pack', 'Manual NEFT UTR Finance-Friendly Pack', 'Razorpay Instant UPI Activation Pack',
  'Startup Forwarder Credibility Pack', 'Small Forwarder Time-Saver Pack', 'Mid-Size Multi-Branch Consistency Pack',
  'Established Forwarder ERP-Coexistence Pack', 'Blank Sailing & Rollover Recovery Pack', 'LCL Consolidation Cutoff Pack',
  'Reefer (40RF) Cold-Chain Pack', 'Tier-2 City Forwarder Virtual Desk Pack', 'Overseas Agency Discovery Pack',
  'Privacy & Row-Level Security Assurance Pack', 'Year-End / Peak-Season Readiness Pack'
];

let p9Exp2 = '';
campaigns.forEach((cp, idx) => {
  p9Exp2 += `
<article class="chapter" id="p9-camp-${idx + 1}">
  <div class="chapter-num">Part IX · Campaign Pack ${idx + 1}</div>
  <h1>Multi-Channel Copy Pack: ${esc(cp)}</h1>
  <ul>
    <li><strong>Headline:</strong> FR8X Connect — ${esc(cp.replace(' Pack', ''))} for Modern Freight Teams</li>
    <li><strong>Email Subject:</strong> Practical workflow for ${esc(cp.replace(' Pack', '').toLowerCase())} ([Company Name])</li>
    <li><strong>WhatsApp Blurb:</strong> "Hi [Name], sharing how forwarders use FR8X Connect for ${esc(cp.replace(' Pack', '').toLowerCase())}—free 30-day trial at con.fr8x.in."</li>
    <li><strong>Call Opener:</strong> "Quick question on how your team handles ${esc(cp.replace(' Pack', '').toLowerCase())} today—worth a 10-minute look?"</li>
  </ul>
</article>`;
});
appendClean2(9, p9Exp2);

// ============================================================================
// 6. PART X (+10 CHAPTERS): IMPLEMENTATION & FOUNDER EXECUTION GUIDES
// ============================================================================
const execGuides = [
  'Day 1 to Day 30 Trial Success Map', 'Founder Weekly Pipeline & Conversion Review Sheet',
  'Turning Early Pro Users into Case Studies & Testimonials', 'Building Your First 50 Local Forwarder Relationships',
  'Managing Support & Product Feedback via support@fr8x.in', 'Pricing Discipline: When to Recommend Pro vs. Premium vs. Enterprise',
  'Running Clean, Respectful Follow-Ups Without Spamming', 'Preparing for Physical Meetings at Maritime Associations',
  'Onboarding a 5-Person Forwarding Office in 20 Minutes', 'Annual Review: Measuring Commercial Progress Without Guesswork'
];

let p10Exp2 = '';
execGuides.forEach((eg, idx) => {
  p10Exp2 += `
<article class="chapter" id="p10-exec-${idx + 1}">
  <div class="chapter-num">Part X · Execution Guide ${idx + 1}</div>
  <h1>${esc(eg)}</h1>
  <p>Apply this structured routine consistently each week. B2B maritime software grows through steady, trustworthy relationships—one solved quoting bottleneck and one satisfied forwarding office at a time.</p>
  <div class="callout"><strong>Action Rule:</strong> Focus every customer conversation on real operational relief, honest scope boundaries, and a clear next step on <code>https://con.fr8x.in</code>.</div>
</article>`;
});
appendClean2(10, p10Exp2);

console.log('Added 105 additional chapters via expand-handbook-2.mjs.');
