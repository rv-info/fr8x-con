import fs from 'node:fs';
import path from 'node:path';

const outDir = path.join(process.cwd(), 'book', 'handbook', 'chapters');
fs.mkdirSync(outDir, { recursive: true });

function esc(s) {
  return String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

// ============================================================================
// PART I: UNDERSTANDING MY PRODUCT
// ============================================================================
const p1Modules = [
  ['mod-overview', 'What FR8X Connect Actually Is (In Plain Business English)',
    'FR8X Connect (<code>https://con.fr8x.in</code>) is a B2B commercial operations and trade-networking web application built for freight forwarders, NVOCCs, customs brokers (CHAs), and logistics professionals.',
    'Instead of trying to replace back-office accounting ledgers or Bill of Lading printing systems, FR8X Connect focuses on the <strong>front-office commercial side</strong> of freight forwarding: finding and organizing freight rates, running reverse freight auctions, verifying counterparty payment reliability before extending credit, building a verified agency network, and hiring trained freight staff.',
    'Working Live',
    'Show the clean login/workspace flow and explain how a forwarder moves from scattered WhatsApp messages and Excel sheets into one searchable commercial workspace.'
  ],
  ['mod-status-ledger', 'Honest Feature Audit: Live vs. Staged vs. Not Built',
    'Credibility in B2B maritime software depends on never promising a feature that does not work in production.',
    'This ledger separates verified live production capabilities from database-staged features and capabilities outside current software scope so you never overpromise during a sales call.',
    'Audit Reference',
    'Keep this table beside you during demos so you answer technical scope questions with calm authority.'
  ],
  ['mod-rates', 'Ocean & Air Freight Rate Matrix (`/rates`)',
    'A structured, searchable database of freight rates indexed by 5-letter UN/LOCODE port/ICD codes (POR, POL, POD, FPOD), equipment types (<code>20GP</code>, <code>40GP</code>, <code>40HC</code>, <code>40RF</code>, <code>LCL</code>, <code>AIR</code>), carrier, currency, and validity dates.',
    'Forwarders and NVOCCs search live lanes in seconds or publish their own sell rates with canonical remarks and free-time notes. Built with bounded pagination (default 50 rows) so queries stay fast under load.',
    'Working Live',
    'Filter <code>INNSA</code> (Nhava Sheva) to <code>AEJEA</code> (Jebel Ali) or <code>INMUN</code> (Mundra) and show how quickly a quote can be assembled compared to scrolling through WhatsApp.'
  ],
  ['mod-ai-parser', 'AI Rate Sheet Parser & Bulk Import (`/api/rates/parse-ai`, `/api/rates/bulk`)',
    'Converts unstructured carrier rate text, pasted email tables, or spreadsheet rows into structured Rate Matrix records ready for review and bulk publishing.',
    'Pricing teams spend hours re-keying shipping line circulars. The AI parser extracts origin, destination, container size, currency, and remarks into a clean preview table before committing to the database.',
    'Working Live',
    'Paste a messy multi-line shipping line email rate snippet and watch it normalize into structured port-pair rows in seconds.'
  ],
  ['mod-auctions', 'Reverse Freight Auctions (`/auctions`, `/auctions/create`, `/auctions/[id]`)',
    'Structured spot shipment RFQs where a forwarder or shipper posts lane, cargo, and readiness details with a closing timestamp, and verified counterparties submit competitive bids.',
    'Bids capture freight amount, currency, estimated transit days, and free-time terms. Invitation visibility and bidder notifications keep the process organized and auditable.',
    'Working Live',
    'Open an auction listing, show the structured bid submission form, and contrast it against messy 15-person email CC chains.'
  ],
  ['mod-nexus', 'Nexus Counterparty Trust & Reviews (`/nexus`)',
    'A peer-reviewed counterparty reputation directory where verified members evaluate companies on payment discipline and operational reliability.',
    'Before extending 30-to-60-day credit to an unfamiliar shipper or overseas agent, forwarders check Nexus reviews. Self-reviewing is blocked and content is moderated against defamatory or policy-violating text.',
    'Working Live',
    'Show a company trust profile on <code>/nexus</code> and ask the prospect how much a single unpaid freight invoice costs them.'
  ],
  ['mod-people-network', 'Verified People Directory, Network & Direct Contacts CRM (`/people`, `/network`, `/connections`, `/contacts`)',
    'B2B professional networking, connection management, referral slugs (<code>/r/[id]</code>, <code>/ref/[code]</code>), and real-time direct messaging.',
    'Enables forwarders to find verified industry peers across Indian and global port hubs, build agency partnerships, and keep rate negotiations inside an organized CRM chat rather than personal phones.',
    'Working Live',
    'Search a port city in <code>/people</code>, open a verified profile, and show the 1-click connection and direct chat workflow.'
  ],
  ['mod-jobs', 'Maritime & Logistics Jobs Board (`/jobs`)',
    'A dedicated freight-industry recruitment board with in-app candidate applications and employer status tracking.',
    'Forwarding companies struggle to hire experienced Sea/Air Documentation, Pricing, Customs (CHA), and Freight Sales staff on generic portals flooded with irrelevant CVs.',
    'Working Live',
    'Show active freight roles filtered by location and the structured application pipeline.'
  ],
  ['mod-feeds', 'Trade Feed & Market Advisories (`/feeds`)',
    'A moderated B2B trade stream for port congestion alerts, vessel space announcements, LCL consolidation cutoffs, and market commentary.',
    'Ranked for relevance (<code>/api/feed/rank</code>) and protected by sensitive-word filtering so legitimate operational updates stay visible without spam.',
    'Working Live',
    'Scroll through live trade advisories and explain how it builds daily operational awareness.'
  ],
  ['mod-billing', 'Subscriptions, Razorpay & Manual Bank UTR (`/workspace/subscriptions`)',
    'Four clear INR plans in <code>lib/billing/subscription-catalog.ts</code>: <code>sub_trial</code> (₹0 / 30 days), <code>sub_pro</code> (₹1,500 / 30 days), <code>sub_premium</code> (₹3,000 / 30 days), and <code>sub_enterprise</code> (₹9,999 / 30 days).',
    'Supports instant self-serve UPI/Card checkout via Razorpay (with HMAC signature + webhook verification) AND Manual NEFT/RTGS Bank UTR submission for traditional Indian finance teams.',
    'Working Live',
    'Show the transparent INR plan cards and point out the Manual UTR option—Indian accounts teams love seeing NEFT/RTGS supported natively.'
  ],
  ['mod-security', 'Security, First-Login OTP & Supabase RLS (`/login`, `/register`, `/privacy`)',
    'Enterprise-grade authentication built on Supabase Auth, Row-Level Security (RLS), first-login 6-digit OTP verification, and granular privacy controls (<code>UserPrivacySettings</code>).',
    'Ensures proprietary data respects tenant boundaries and blocks disposable-account spam before users enter the marketplace.',
    'Working Live',
    'Reassure skeptical IT/finance heads that PostgreSQL RLS enforces strict data access rules at the database layer.'
  ],
  ['mod-godfather', 'Godfather Sovereign Control Plane (`/godfather/*`)',
    'The platform owner’s internal back-office ERP built with ultra-compact 20px Excel-style tables in Calibri Light 11pt.',
    'Covers Users, Companies & KYB verification, Rates/Bulk Import finalization, Auctions moderation, Jobs, Ads, Master Data (ports/carriers/equipment/HS/Incoterms), Payments & UTR reconciliation, Blacklist, Sensitive Words, Security Events, and Cryptographic Audit Trail. Note: Support Desk ticketing relies on a staged SQL migration (<code>20261201100000_support_ticketing_foundation.sql</code>) that must be applied in target databases.',
    'Working Live (Support Desk DB migration staged)',
    'Do not demo Godfather to prospects; instead, mention it as proof that the platform is actively governed, KYB-vetted, and protected against bad actors.'
  ]
];

let p1Html = `
<section class="part-cover" id="part-1">
  <div class="part-label">Part I</div>
  <h1 class="part-title">Understanding My Product</h1>
  <p class="part-lead">Before you can explain, position, or sell FR8X Connect convincingly, you must understand every verified capability in plain business terms—and know exactly where the current boundaries sit.</p>
</section>

<article class="chapter" id="p1-ch1">
  <div class="chapter-num">Part I · Chapter 1</div>
  <h1>The Big Picture: What You Actually Built and Why It Matters</h1>
  <p>Many technical founders struggle to sell their own software because they look at their product from the <em>inside out</em>—thinking about Next.js routes, Supabase tables, API endpoints, and Cloudflare Workers. Freight forwarding business owners look at software from the <em>outside in</em>—asking one simple question: <strong>"Will this help me quote faster, win more shipments, avoid bad-debt customers, or save my staff hours every week?"</strong></p>
  <p><strong>FR8X Connect</strong> (<code>https://con.fr8x.in</code>) is a commercial freight-networking and rate-intelligence platform built on modern cloud infrastructure (Next.js 14.2 on Cloudflare Workers, Supabase PostgreSQL with Row-Level Security, Razorpay + Manual UTR billing, and ZeptoMail transactional email). In plain English for your customers, it is a <strong>central digital workspace where freight forwarders, NVOCCs, and customs brokers find rates, bid on shipments, verify counterparty trustworthiness, connect with vetted partners, and hire industry talent.</strong></p>
  <figure>
    <img src="../../diagrams/fig01_architecture.svg" alt="FR8X Connect Platform Architecture"/>
    <figcaption>Figure 1.1 — FR8X Connect Verified Architecture &amp; Commercial Capabilities</figcaption>
  </figure>
  <h2>What FR8X Connect Is NOT (And Why Honesty Wins Deals)</h2>
  <p>Equally important is knowing what your software does <em>not</em> do today. Based on a full inspection of the repository:</p>
  <ul>
    <li>It does <strong>not</strong> generate or print Bills of Lading (<code>e-BL</code>) or Air Waybills (<code>e-AWB</code>).</li>
    <li>It does <strong>not</strong> replace full double-entry accounting ERPs (like Tally, CargoWise accounting, or Logi-Sys general ledger).</li>
    <li>It does <strong>not</strong> provide live satellite/AIS container GPS tracking or automated carrier EDI bookings (INTTRA/CargoSmart).</li>
    <li>The member Support Desk ticketing feature has its backend schema staged in <code>supabase/migrations/20261201100000_support_ticketing_foundation.sql</code> and requires execution in any target database where it is not yet applied.</li>
  </ul>
  <div class="callout"><strong>Golden Rule of Founder Credibility:</strong> Never apologize for not being an accounting ERP. Position FR8X Connect as the <em>front-office commercial growth engine</em> that sits cleanly alongside whatever back-office documentation or accounting tool the forwarder already uses.</div>
</article>

<article class="chapter" id="p1-ch2">
  <div class="chapter-num">Part I · Chapter 2</div>
  <h1>Verified Feature Status Matrix</h1>
  <p>Use this master reference table to distinguish live production features from staged or out-of-scope items whenever you write website copy, prepare a brochure, or answer a prospect's technical question.</p>
  <table>
    <thead><tr><th>Capability Area</th><th>Actual Status</th><th>Primary Route / Code Anchor</th><th>Safe Commercial Claim</th></tr></thead>
    <tbody>
      <tr><td>Ocean &amp; Air Rate Matrix</td><td><strong>Live</strong></td><td><code>/rates</code>, <code>/api/rates</code></td><td>Search &amp; publish structured UN/LOCODE freight rates</td></tr>
      <tr><td>AI Rate Sheet Parser &amp; Bulk Upload</td><td><strong>Live</strong></td><td><code>/api/rates/parse-ai</code>, <code>/api/rates/bulk</code></td><td>Convert unstructured carrier rate text into structured rows</td></tr>
      <tr><td>Reverse Freight Auctions &amp; Bidding</td><td><strong>Live</strong></td><td><code>/auctions</code>, <code>/api/auctions/bid</code></td><td>Run structured spot RFQs and compare transparent bids</td></tr>
      <tr><td>Nexus Counterparty Reviews</td><td><strong>Live</strong></td><td><code>/nexus</code>, <code>/api/nexus</code></td><td>Check peer-submitted payment &amp; service reliability reviews</td></tr>
      <tr><td>People, Network &amp; Direct Chat</td><td><strong>Live</strong></td><td><code>/people</code>, <code>/network</code>, <code>/contacts</code></td><td>Discover verified peers and coordinate in real-time chat</td></tr>
      <tr><td>Maritime &amp; Logistics Jobs Board</td><td><strong>Live</strong></td><td><code>/jobs</code>, <code>/api/jobs/applications</code></td><td>Post freight vacancies and track candidate applications</td></tr>
      <tr><td>Trade Feed &amp; Advisories</td><td><strong>Live</strong></td><td><code>/feeds</code>, <code>/api/feed</code></td><td>Share port/vessel advisories with sensitive-word moderation</td></tr>
      <tr><td>INR Subscriptions (Razorpay + UTR)</td><td><strong>Live</strong></td><td><code>/workspace/subscriptions</code></td><td>₹0 Trial, ₹1,500 Pro, ₹3,000 Premium, ₹9,999 Enterprise</td></tr>
      <tr><td>Support Desk Ticketing</td><td><strong>Staged Migration</strong></td><td><code>20261201100000_support_ticketing_foundation.sql</code></td><td>Structured support queue once migration is applied</td></tr>
      <tr><td>e-BL / Accounting / AIS Tracking</td><td><strong>Not Implemented</strong></td><td>N/A</td><td>Do not claim; position as complementary to existing ERP</td></tr>
    </tbody>
  </table>
</article>`;

p1Modules.forEach((m, idx) => {
  p1Html += `
<article class="chapter" id="p1-${m[0]}">
  <div class="chapter-num">Part I · Module ${idx + 1}</div>
  <h1>${m[1]}</h1>
  <p><strong>Verification Status:</strong> ${m[4]}</p>
  <h2>1. What It Actually Does</h2>
  <p>${m[2]}</p>
  <h2>2. How It Works &amp; Why It Was Built</h2>
  <p>${m[3]}</p>
  <h2>3. How to Present It in a Live Demonstration</h2>
  <div class="callout">${m[5]}</div>
</article>`;
});

fs.writeFileSync(path.join(outDir, 'part01.html'), p1Html, 'utf8');

// ============================================================================
// PART II: UNDERSTANDING ITS VALUE (18 FEATURES x 10 POINTS A-J + 3 LENGTHS)
// ============================================================================
const valueFeatures = [
  ['unlocode-rate-matrix', 'UN/LOCODE Freight Rate Matrix (`/rates`)', 'Structured port-to-port rate search and publishing engine indexed by 5-letter UN/LOCODEs and container types.', 'Daily rate lookup and quoting by pricing and sales desks.', 'Staff waste 20–45 minutes digging through WhatsApp chats and outdated Excel tabs to quote a single lane.', 'Instant filtering by Origin, Destination, and Equipment (20GP/40GP/40HC/40RF/LCL/AIR) with bounded, fast results.', 'Faster quote turnaround directly increases booking win rates—first credible quote often wins the shipment.', 'Instead of hunting through dozens of carrier PDFs and chat threads, your team types the port pair and sees organized, comparable rates in seconds.', 'Eliminate quoting delays with a unified, UN/LOCODE-indexed Ocean & Air Rate Matrix built for high-velocity freight teams.', 'I will be honest—most forwarders tell us their rates are trapped in 15 different WhatsApp groups. On FR8X Connect, you type INNSA to AEJEA and your team immediately sees structured options side-by-side.', 'Open /rates, filter a familiar Indian export lane like INNSA to AEJEA, and show how cleanly container types and remarks appear.', 'Q: Can competitors see our private buy rates? A: No—Row-Level Security ensures you only publish the market/sell rates you choose to share.'],
  ['ai-rate-parser', 'AI Rate Sheet Parser (`/api/rates/parse-ai`)', 'Automated parser that extracts port pairs, currencies, container rates, and remarks from raw pasted carrier emails or text.', 'Weekly carrier rate sheet ingestion by pricing teams.', 'Shipping lines send rates in messy, inconsistent email tables and PDFs that take hours of manual typing to standardize.', 'Turns unstructured carrier text into clean Rate Matrix rows in under a minute with confidence warnings for ambiguous fields.', 'Frees skilled pricing executives from clerical data entry so they can focus on margin negotiation and customer follow-up.', 'Whenever a shipping line sends you a messy email rate sheet, you just paste it into FR8X and let the system organize it into clean port-to-port rows automatically.', 'Turn unstructured carrier rate circulars into searchable, standardized freight matrices in seconds—zero manual re-keying required.', 'Think about Mondays when 10 shipping lines email updated FAK sheets. Instead of spending half the day copy-pasting into Excel, you paste the text here and review clean rows immediately.', 'Paste a multi-line sample carrier rate email into the AI Parser and show the structured preview table appear.', 'Q: What if a port name is misspelled in the email? A: The parser flags ambiguous rows for quick human review before anything goes live.'],
  ['bulk-rate-upload', 'Bulk Rate Import (`/api/rates/bulk`)', 'Batch ingestion endpoint allowing Pro, Premium, and Enterprise members to upload dozens or hundreds of normalized rate rows at once.', 'NVOCC and mid-size forwarder weekly FAK/contract rate distribution.', 'Entering rates one lane at a time is too slow for NVOCCs and multi-lane forwarders managing 50+ corridors.', 'Uploads entire weekly lane sheets in one validated action, reporting exact inserted vs. rejected row counts.', 'Keeps your published market presence fresh every week so co-loaders and shippers see your latest allocations first.', 'If your company manages 50 or 200 lanes, you do not enter them one by one—you upload the whole batch together and go live immediately.', 'Scale your commercial reach effortlessly with high-speed bulk rate publishing and automated row validation.', 'For an NVOCC, speed to market on Monday morning matters. Bulk upload lets your pricing desk publish your entire weekly box allocation in one click.', 'Show the bulk upload validation summary screen displaying accepted rows and clear error feedback.', 'Q: Is bulk upload available on the ₹0 Trial? A: Trial includes starter access; full bulk publishing scales on Pro (₹1,500/mo) and Premium (₹3,000/mo).'],
  ['reverse-auctions', 'Reverse Freight Auctions (`/auctions`)', 'Structured RFQ marketplace where buyers post cargo and lane requirements with a deadline and verified counterparties bid competitively.', 'Spot shipment sourcing and carrier/co-loader rate discovery.', 'Requesting quotes over email CC chains leads to lost attachments, inconsistent formats, and slow price comparison.', 'Standardizes every incoming bid with currency, transit days, and free-time notes in one chronological table.', 'Uncovers better market buy rates on spot shipments without endless phone calls, directly improving gross margin per TEU.', 'When you have an urgent shipment and want 4 or 5 competitive options without chasing people on the phone, you post an auction and let verified partners bid cleanly.', 'Drive transparent, auditable spot freight price discovery through structured Reverse Auctions.', 'Instead of sending 8 separate WhatsApp messages and trying to compare apples to oranges, you post one clean RFQ with a 4-hour timer and review all bids in one screen.', 'Open /auctions/create, show the lane and cargo fields, then open an active auction to show structured bid comparison.', 'Q: Does an auction force us to pick the cheapest bidder? A: Never—you see transit days, free time, and Nexus trust standing alongside price.'],
  ['auction-bidding', 'Competitive Auction Bidding & Notifications (`/api/auctions/bid`)', 'Verified-member bidding workflow with rank feedback and automated bidder notifications.', 'Freight forwarders and NVOCCs winning new spot bookings from peers and shippers.', 'Small forwarders and NVOCCs struggle to get in front of active spot cargo outside their immediate circle.', 'Lets you quote directly on live cargo requirements with clear transit and detention terms, without cold-calling.', 'Turns idle slot allocations and regional lane strengths into incremental monthly bookings.', 'Even if a shipper does not know your company yet, you can bid on live shipments on your strongest lanes and prove your competitiveness.', 'Capture high-intent spot cargo by bidding transparently on verified freight requirements.', 'When you have empty slot space on Mundra–Jebel Ali, you do not wait for the phone to ring—you bid directly on live RFQs here.', 'Show the bid submission modal with amount, currency, transit days, and free-time remarks.', 'Q: Can competitors see our bid price? A: No—bids are visible to the RFQ owner, protecting your pricing confidentiality.'],
  ['nexus-reviews', 'Nexus Counterparty Trust & Reviews (`/nexus`)', 'Peer-submitted company review and rating ledger focused on payment settlement and operational conduct.', 'Pre-shipment credit vetting and new partner due diligence.', 'A single defaulting shipper or overseas agent can wipe out 6 months of forwarding profit.', 'Gives your team real peer feedback before approving 30-to-60-day credit terms or releasing Original B/Ls.', 'Reduces bad-debt write-offs and protects working capital—especially critical for small and growing forwarders.', 'Before you give credit to a new client or work with an unfamiliar agent, you check Nexus to see how they pay and behave with other forwarders.', 'Protect your working capital with peer-verified counterparty intelligence before extending freight credit.', 'In our industry, one bad receivable hurts more than ten lost quotes. Nexus acts like an early-warning system built by fellow operators.', 'Open /nexus, search a company profile, and walk through the rating breakdown and moderation policy.', 'Q: What stops a competitor from posting fake bad reviews? A: Self-reviewing is blocked, accounts are OTP/KYB verified, and Godfather moderation filters abuse.'],
  ['kyb-verification', 'Corporate KYB Verification (`Companies & KYC`)', 'Administrative verification of corporate identity (GSTIN, IEC, PAN, MTO credentials) backed by a Verified Shield.', 'Counterparty onboarding and trust establishment.', 'B2B freight networks fail when unverified brokers or shell entities flood the platform.', 'Signals immediately to shippers and overseas partners that your company is legally registered and vetted.', 'Increases response rates on connection requests and win rates in Reverse Auctions.', 'Getting your company KYB-verified puts a trust badge on your profile so serious partners know you are a legitimate, registered forwarder.', 'Stand out as a vetted, compliance-ready freight partner with verified corporate credentials.', 'When two companies quote the same rate, the verified one wins the trust. KYB verification gives small forwarders instant institutional credibility.', 'Point out the Verified Shield badge on a company profile in /people or /nexus.', 'Q: How long does KYB verification take? A: Once you submit valid GSTIN/IEC details, Godfather compliance reviews it promptly.'],
  ['people-directory', 'Verified People & Agency Directory (`/people`, `/network`)', 'Searchable directory of freight professionals and companies filtered by port hub, role, and verification status.', 'Finding co-loading partners, destination CHAs, and overseas agents.', 'Small forwarders lose EXW/DAP/DDP business because they lack reliable partners in destination ports.', 'Helps you discover and connect with vetted operators in Nhava Sheva, Mundra, Chennai, Delhi NCR, and international hubs.', 'Expands the geographic services you can offer clients without opening expensive branch offices.', 'If your client asks for a DAP shipment to a port where you do not have an office, you search FR8X People to find a vetted partner there.', 'Build a reliable domestic and cross-border agency network without costly global conference fees.', 'Instead of paying thousands of dollars just to access an agency list, you discover active operators right inside your daily workspace.', 'Search a port city on /people and demonstrate sending a connection request.', 'Q: Can we control who sees our contact details? A: Yes—privacy settings let you control visibility and unsolicited messages.'],
  ['contacts-chat', 'Direct B2B Contacts CRM & Realtime Chat (`/contacts`)', 'Persistent connection-linked messaging with real-time delivery tied to verified corporate profiles.', 'Rate negotiation, cutoff confirmation, and agency coordination.', 'Important rate commitments get lost on personal WhatsApp phones when employees leave or change numbers.', 'Keeps commercial conversations organized inside your company’s FR8X workspace.', 'Preserves institutional memory and speeds up back-and-forth clarifications during active quotes.', 'Your team discusses rates and bookings right next to the verified profile—so commercial history stays with your business, not on a personal phone.', 'Centralize counterparty negotiations in an organized, real-time B2B messaging workspace.', 'When an operator leaves, you should not lose their client chat history. FR8X Contacts keeps B2B threads structured.', 'Open /contacts and send a live message showing real-time synchronization.', 'Q: Does this replace all internal email? A: No, it complements email for fast B2B rate and auction coordination.'],
  ['jobs-board', 'Maritime & Logistics Jobs Board (`/jobs`)', 'Industry-specific recruitment board for Pricing, Documentation, Customs (CHA), and Freight Sales roles.', 'Hiring and retaining experienced logistics staff.', 'Generic job portals bury recruiters under hundreds of irrelevant CVs from non-freight candidates.', 'Reaches candidates who already understand UN/LOCODEs, Shipping Bills, B/Ls, and carrier coordination.', 'Cuts hiring time and HR screening overhead for growing forwarding offices.', 'When you need a Sea Export Documentation executive or a Pricing Manager, you post directly where freight professionals already log in.', 'Hire industry-trained freight talent faster without sifting through irrelevant generic resumes.', 'Everyone in forwarding complains about finding good documentation or pricing staff. Posting on FR8X Jobs puts your vacancy directly in front of maritime operators.', 'Open /jobs, filter by hub/role, and show the clean application tracking flow.', 'Q: Can candidates apply directly in the app? A: Yes, with structured cover notes and employer status updates.'],
  ['trade-feed', 'Trade Feed & Operational Advisories (`/feeds`)', 'Curated B2B stream for vessel space announcements, port congestion alerts, and market commentary.', 'Daily market intelligence and brand visibility.', 'Forwarders often learn about terminal congestion or blank sailings too late—after cargo misses cutoff.', 'Surfaces timely port and sailing updates from active operators across Indian and global hubs.', 'Builds daily visibility for NVOCCs announcing fresh slot space and LCL cutoffs.', 'Think of it as a noise-free industry noticeboard where forwarders share real port updates and NVOCCs announce open vessel space.', 'Stay ahead of port disruptions while showcasing your weekly sailing capacity to active peers.', 'An NVOCC posting its weekly Nhava Sheva console cutoff on /feeds reaches relevant forwarders immediately.', 'Scroll /feeds and highlight a sample port advisory and consolidation post.', 'Q: Is the feed full of spam? A: No—posts are moderated by sensitive-word filters and Godfather Trust & Safety.'],
  ['inr-tiers', 'Transparent INR Subscription Architecture (`sub_trial` to `sub_enterprise`)', 'Four structured 30-day plans: Trial (₹0), Professional (₹1,500), Premium (₹3,000), and Enterprise Custom (₹9,999).', 'Budgeting and scaling SaaS adoption without USD FX headaches.', 'Enterprise maritime software demands huge upfront USD contracts that lock out startup and small Indian forwarders.', 'Lets a new company start at ₹0 for 30 days and upgrade at ₹1,500/month—less than the cost of one local courier mistake.', 'Predictable monthly INR pricing with zero per-shipment commissions or hidden percentage cuts.', 'You can test the entire core workflow free for 30 days, and even the Professional plan is just ₹1,500 a month—with zero commission on your bookings.', 'Enterprise-grade freight intelligence priced transparently in INR—from a ₹0 30-day trial to ₹9,999/month scale.', 'We do not take a percentage of your freight margin. You pay a flat, predictable INR subscription and keep 100% of your booking profit.', 'Open /workspace/subscriptions and walk through the 4 plan cards clearly.', 'Q: Are we locked into an annual contract? A: Plans run on clean 30-day cycles with clear upgrade paths.'],
  ['razorpay-utr', 'Dual Payment Support: Razorpay Instant + Manual Bank UTR', 'Supports both instant UPI/Card/Netbanking via Razorpay and traditional NEFT/RTGS Manual UTR submission.', 'Subscription payment and finance-team reconciliation.', 'Many Indian forwarding finance departments cannot pay via corporate credit card and require NEFT/RTGS bank transfers.', 'Lets founders pay instantly via UPI or submit a bank UTR reference from their accounts team cleanly.', 'Removes the #1 administrative friction that stalls B2B software deals in India.', 'Whether you want to activate immediately on UPI or have your accounts team send an NEFT and enter the UTR number, both work natively.', 'Zero-friction Indian B2B billing supporting instant Razorpay UPI/Cards and NEFT/RTGS UTR reconciliation.', 'When a director says "My accountant only does NEFT," you do not lose the deal—you show them the Manual UTR box right inside checkout.', 'Show the checkout modal switching between Razorpay and Manual UTR.', 'Q: How fast is Manual UTR activated? A: Once submitted, Godfather billing verifies the UTR reference and activates your plan promptly.'],
  ['rls-security', 'PostgreSQL Row-Level Security & First-Login OTP', 'Database-enforced tenant isolation (RLS) combined with mandatory 6-digit OTP verification on first sign-in.', 'Data protection and anti-scraping governance.', 'Forwarders fear that putting rates online means competitors or bots will scrape their pricing.', 'Blocks unauthorized queries at the PostgreSQL layer and prevents fake disposable accounts from entering.', 'Gives mid-size and established forwarders confidence to adopt cloud software safely.', 'Your account security is enforced at the database level itself, and every new user must pass an email OTP check before entering.', 'Built on Zero-Trust PostgreSQL Row-Level Security so your commercial data stays strictly under your control.', 'Explain RLS in plain English: "Think of it like locked individual bank lockers inside one secure building—nobody can open another company’s locker."', 'Show the first-login OTP screen and Privacy Settings panel.', 'Q: Can you guarantee zero hacks anywhere on the internet? A: No honest vendor claims 100% immunity, but we enforce RLS, HTTPS, signed sessions, and audit logs.'],
  ['privacy-controls', 'Granular User Privacy Settings (`UserPrivacySettings`)', 'Member-controlled visibility settings for profile details, contact info, and messaging permissions.', 'Protecting senior pricing/director contacts from unwanted cold pitches.', 'Directors at established forwarders avoid networks where their mobile number becomes public to every caller.', 'Lets users decide who can view contact info or initiate chats.', 'Encourages senior decision-makers to maintain active profiles comfortably.', 'You stay in complete control of who sees your contact details and who can message you.', 'Enterprise-respectful networking with granular, user-controlled privacy boundaries.', 'Show an established director that their personal details are never exposed without their permission.', 'Open Profile -> Privacy Settings and toggle a visibility option.', 'Q: Can we stay searchable by company name while hiding personal phone numbers? A: Yes, visibility controls are granular.'],
  ['referral-slugs', 'Custom Profile Slugs & Referral Links (`/r/[id]`, `/ref/[code]`)', 'Shareable clean links for company/user profiles and partner referrals.', 'Sending verified company credentials to shippers and overseas agents.', 'Forwarders send ugly PDFs or plain text when introducing their agency to a new overseas partner.', 'Gives every member a clean, verifiable web link showcasing their verified standing.', 'Turns everyday email signatures into passive network growth and trust builders.', 'You can drop your verified FR8X profile link in your email signature so new shippers can verify your company in one click.', 'Turn your verified network standing into a shareable digital credential.', 'Show a clean `/r/` profile URL in the browser bar.', 'Q: Does this work even for small 3-person forwarders? A: Yes—it helps small teams look organized and verifiable immediately.'],
  ['dashboard-alerts', 'Operational Dashboard & Realtime Notifications (`/dashboard`, `/notifications`)', 'Central summary of active rates, auctions, connections, and instant event alerts.', 'Morning operational triage for managers and owners.', 'Important auction bids or connection requests get missed when buried in email inboxes.', 'Surfaces time-sensitive commercial events in one clean overview.', 'Improves response speed on incoming bids and partner requests.', 'Your morning dashboard shows active auctions, rate activity, and pending partner requests in one place.', 'Never miss a closing auction bid or high-value partner request with real-time operational alerts.', 'Open /dashboard and /notifications to show the morning workflow.', 'Q: Does it auto-update without refreshing? A: Key modules use Supabase Realtime subscriptions for live updates.'],
  ['godfather-governance', 'Godfather Compliance & Moderation Governance (`/godfather`)', 'Sovereign administrative command centre for KYB vetting, blacklist enforcement, rate QA, and audit logging.', 'Platform integrity and ecosystem quality control.', 'Open B2B marketplaces decay into spam if nobody polices fake rates, abusive users, or defaulters.', 'Gives FR8X Connect strict operator tools to quarantine bad data and block malicious actors.', 'Protects the long-term value of your subscription because network quality stays high.', 'Unlike unmoderated WhatsApp groups, FR8X Connect has an active governance layer that verifies companies and removes bad actors.', 'Protected by dedicated platform governance—ensuring verified companies, clean rate data, and accountable conduct.', 'Explain to prospects: "You never see this admin console, but it is why FR8X stays clean and free of spam."', 'No live admin demo; reference the KYB badge and moderation rules on the member side.', 'Q: Who can access Godfather? A: Strictly authorized platform operators with signed sessions and step-up verification.']
];

let p2Html = `
<section class="part-cover" id="part-2">
  <div class="part-label">Part II</div>
  <h1 class="part-title">Understanding Its Value: Converting Features into Business Benefits</h1>
  <p class="part-lead">Customers do not buy software features—they buy faster quotes, higher margins, fewer bad debts, and calmer operations. This part translates every verified FR8X Connect feature into persuasive freight-industry benefits.</p>
</section>

<article class="chapter" id="p2-intro">
  <div class="chapter-num">Part II · Chapter 1</div>
  <h1>The Feature-to-Benefit Translation Method</h1>
  <p>A <strong>feature</strong> is what the software <em>does</em> (for example: "AI Rate Sheet Parser"). A <strong>benefit</strong> is what the customer <em>gets</em> (for example: "Your pricing team stops spending Monday mornings re-typing shipping line emails and quotes shippers 3x faster").</p>
  <p>In the 18 chapters that follow, every verified capability of FR8X Connect is broken down across 10 practical dimensions (A through J) plus three ready-to-use speaking/writing lengths: <strong>Short</strong>, <strong>Medium</strong>, and <strong>Extended</strong>.</p>
  <figure>
    <img src="../../diagrams/fig02_value_chain.svg" alt="Feature-to-Benefit Value Chain"/>
    <figcaption>Figure 2.1 — Converting FR8X Technical Features into Freight Forwarding Business Outcomes</figcaption>
  </figure>
</article>`;

valueFeatures.forEach((f, idx) => {
  const [id, title, tech, ops, prob, prac, comm, cust, mkt, conv, demo, qa] = f;
  p2Html += `
<article class="chapter" id="p2-${id}">
  <div class="chapter-num">Part II · Benefit Dossier ${idx + 1}</div>
  <h1>${esc(title)}</h1>
  <table>
    <thead><tr><th style="width:24%;">Dimension</th><th>Verified Application &amp; Freight Forwarding Translation</th></tr></thead>
    <tbody>
      <tr><td><strong>A. Technical Explanation</strong></td><td>${esc(tech)}</td></tr>
      <tr><td><strong>B. Operational Explanation</strong></td><td>${esc(ops)}</td></tr>
      <tr><td><strong>C. Business Problem</strong></td><td>${esc(prob)}</td></tr>
      <tr><td><strong>D. Practical Benefits</strong></td><td>${esc(prac)}</td></tr>
      <tr><td><strong>E. Commercial Advantages</strong></td><td>${esc(comm)}</td></tr>
      <tr><td><strong>F. Customer-Oriented Explanation</strong></td><td>${esc(cust)}</td></tr>
      <tr><td><strong>G. Professional Marketing Language</strong></td><td>${esc(mkt)}</td></tr>
      <tr><td><strong>H. Sales Conversation</strong></td><td><em>"${esc(conv)}"</em></td></tr>
      <tr><td><strong>I. Demonstration Approach</strong></td><td>${esc(demo)}</td></tr>
      <tr><td><strong>J. Potential Customer Questions</strong></td><td>${esc(qa)}</td></tr>
    </tbody>
  </table>
  <h2>Three Communication Lengths (Ready to Copy)</h2>
  <ul>
    <li><strong>Short Version (1–2 Sentences):</strong> ${esc(mkt)} ${esc(prac)}</li>
    <li><strong>Medium Version (Paragraph):</strong> ${esc(cust)} In daily operations, ${esc(ops.toLowerCase())} By solving the common issue where ${esc(prob.toLowerCase())}, your team gains ${esc(comm.toLowerCase())}</li>
    <li><strong>Extended Version (Website / Brochure / Deck):</strong> ${esc(tech)} Within a freight forwarding or NVOCC office, this directly supports ${esc(ops.toLowerCase())} Most operators lose valuable hours and booking margin because ${esc(prob.toLowerCase())} With FR8X Connect, ${esc(prac.toLowerCase())} Over a full quarter, that operational discipline translates into ${esc(comm.toLowerCase())}</li>
  </ul>
</article>`;
});

fs.writeFileSync(path.join(outDir, 'part02.html'), p2Html, 'utf8');

// ============================================================================
// PART III: UNDERSTANDING MY CUSTOMERS (5 CATEGORIES x 10 DIMENSIONS + NICHES)
// ============================================================================
const customerCats = [
  ['cat-startup', 'Customer Category 1: Newly Established Freight Forwarders (0–2 Years)',
    'Fear of looking small, limited carrier contract rates, tight cash flow, and uncertainty about which shippers/agents will pay on time.',
    'Winning the first 15–25 repeat shippers, quoting quickly, and finding reliable co-loading and overseas partners.',
    'Simple, affordable software with zero heavy setup fees and immediate practical usefulness.',
    '₹0 30-day trial + ₹1,500/mo Pro plan gives instant rate discovery, Reverse Auctions, and verified agency connections without big capital spend.',
    '"We are still too small to pay for software" or "We only move 5–10 shipments a month."',
    'Instant Rate Matrix access, Nexus credit protection (so one bad shipper does not bankrupt a new firm), and shareable verified profile links.',
    'Encouraging, practical, ROI-focused, emphasizing zero lock-in and professional credibility.',
    '"Congratulations on launching your forwarding desk—FR8X Connect gives a lean founding team the rate visibility and partner network of a much larger agency at ₹0 to start."',
    'Start with /rates search -> show /people partner search -> show /nexus credit check -> show ₹0 trial.',
    'Lead with the 30-day free trial and frame ₹1,500/mo as less than the profit on a single LCL shipment.'
  ],
  ['cat-small', 'Customer Category 2: Small Freight Forwarders (3–15 Staff)',
    'Founder is overloaded handling quotes, collections, and staff hiring; rates sit scattered across personal WhatsApp phones.',
    'Speeding up daily quoting, retaining existing clients, avoiding credit defaults, and hiring dependable documentation/pricing staff.',
    'Easy adoption for non-technical staff, clear INR pricing, and zero disruption to existing Tally/CHA workflows.',
    'AI Rate Sheet Parser saves hours every week, Nexus prevents bad-debt shocks, and Jobs Board solves hiring headaches.',
    '"Our staff is used to Excel and WhatsApp" or "We do not have time for a long implementation."',
    'AI Rate Parser (no manual typing), Direct Contacts CRM (keeps history off personal phones), and Jobs Board.',
    'Time-saving, stress-reducing, founder-to-founder practical language.',
    '"You do not need to replace your existing billing or customs setup—FR8X simply organizes your rates, quotes, and partner checks in one clean screen."',
    'Paste a sample carrier email into AI Rate Parser first—small-team owners immediately grasp the time savings.',
    'Offer a 15-minute live setup call and highlight Manual UTR or Razorpay UPI for effortless ₹1,500/₹3,000 activation.'
  ],
  ['cat-medium', 'Customer Category 3: Medium-Sized Freight Forwarders (15–80 Staff)',
    'Inconsistent quoting across branches, margin leakage on spot buys, slow email RFQ loops, and branch-level hiring bottlenecks.',
    'Standardizing pricing across teams, capturing competitive spot rates via auctions, and scaling verified overseas partnerships.',
    'Multi-user reliability, clean data boundaries (RLS), structured workflows, and predictable per-company/tier pricing.',
    'Standardizes UN/LOCODE rate sheets across sales/pricing desks, cuts spot-buying time via Reverse Auctions, and scales on Premium (₹3,000/mo).',
    '"We already have an operations ERP" or "Will our branch pricing stay confidential?"',
    'UN/LOCODE Rate Matrix, Bulk Rate Import, Reverse Auctions, RLS Security, and Jobs Board.',
    'Structured, operational-efficiency, governance-oriented B2B language.',
    '"Your ERP handles documentation and accounting well; FR8X Connect equips your commercial and pricing teams to source faster, benchmark lanes, and vet counterparties."',
    'Show Bulk Rate Import -> Reverse Auction bid comparison -> RLS privacy controls -> Premium plan.',
    'Run a 15-minute demo with both the Pricing Head and Sales Manager present, then activate a 30-day multi-lane pilot.'
  ],
  ['cat-established', 'Customer Category 4: Established Freight Forwarding Companies (80+ Staff)',
    'Heavy investment in legacy ERPs (CargoWise/Logi-Sys), strict IT/security reviews, skepticism toward new vendors, and fear of workflow disruption.',
    'Spot-market rate benchmarking, overflow/niche lane sourcing, verified sub-agent discovery, and specialized talent recruitment.',
    'Zero ERP replacement requirement, honest vendor transparency, strict data privacy, and enterprise-grade support.',
    'Complements existing ERPs as an external market-intelligence, spot-auction, and recruitment channel without touching core accounting.',
    '"We already have CargoWise and global WCA partners" or "How can we trust a newer platform with our data?"',
    'Reverse Auctions for spot overflow, Jobs Board for niche maritime hiring, Nexus intelligence, and Enterprise Custom Plan (₹9,999/mo).',
    'Composed, respectful, peer-level, never claiming to replace their legacy ERP.',
    '"We never ask an established forwarder to rip out CargoWise or Logi-Sys. Think of FR8X Connect as a specialized commercial window for spot auctions, market rate discovery, and freight talent."',
    'Lead with Privacy Controls & RLS architecture -> show Reverse Auctions for spot lanes -> show Maritime Jobs Board.',
    'Propose a contained, low-risk pilot for one branch or one spot-quoting desk under the Enterprise Custom Plan.'
  ],
  ['cat-nvocc', 'Customer Category 5: NVOCCs (Slot, Box & Consolidation Operators)',
    'Unfilled weekly container/slot allocations, slow distribution of weekly FAK rate sheets to forwarders, and difficulty vetting new co-loaders.',
    'Maximizing box/slot utilization before sailing cutoffs, reaching active Indian & regional forwarders fast, and recruiting reliable overseas agents.',
    'High-speed bulk rate publishing, direct visibility to active forwarders, and zero per-TEU marketplace commissions.',
    'Bulk Rate Upload + Trade Feed announcements push weekly allocations directly to forwarders, while Reverse Auctions provide steady spot demand.',
    '"We do not want middlemen taking a cut of our ocean freight" or "Can we upload 100+ port pairs quickly?"',
    'Bulk Rate Import (`/api/rates/bulk`), AI Rate Parser, Trade Feed slot advisories, Reverse Auction bidding, and Nexus co-loader vetting.',
    'Utilization-driven, slot-velocity, zero-commission maritime language.',
    '"FR8X Connect takes zero commission on your TEUs. Publish your weekly FAK sheets in bulk, announce open slots on the Trade Feed, and bid directly on live forwarder RFQs."',
    'Start with Bulk Rate Import -> show UN/LOCODE Rate Matrix visibility -> show Trade Feed slot post -> show Auction bidding.',
    'Position Premium (₹3,000/mo) or Enterprise (₹9,999/mo) against the cost of a single empty container slot.'
  ]
];

let p3Html = `
<section class="part-cover" id="part-3">
  <div class="part-label">Part III</div>
  <h1 class="part-title">Understanding My Customers</h1>
  <p class="part-lead">A newly launched 2-person forwarder, a 40-person multi-branch agency, and an NVOCC slot operator do not buy for the same reasons. This part gives you distinct messaging and sales strategies for all five buyer categories.</p>
</section>

<article class="chapter" id="p3-overview">
  <div class="chapter-num">Part III · Chapter 1</div>
  <h1>Why One-Size-Fits-All Messaging Fails in Freight Forwarding</h1>
  <p>If you tell an established 100-person freight forwarder that FR8X Connect will "help you get started in freight," they will dismiss you immediately. Conversely, if you pitch "enterprise multi-branch governance" to a 2-person startup founder, they will assume your software is too expensive and complicated.</p>
  <figure>
    <img src="../../diagrams/fig04_buyer_personas.svg" alt="FR8X Connect Five Customer Categories"/>
    <figcaption>Figure 3.1 — Customer Segmentation Matrix Across Forwarder Sizes &amp; NVOCCs</figcaption>
  </figure>
</article>`;

customerCats.forEach((c, idx) => {
  const [id, title, concerns, priorities, expectations, reasonsBuy, reasonsReject, topBenefits, language, intro, demo, commercial] = c;
  p3Html += `
<article class="chapter" id="p3-${id}">
  <div class="chapter-num">Part III · Category ${idx + 1}</div>
  <h1>${esc(title)}</h1>
  <table>
    <thead><tr><th style="width:28%;">Strategic Dimension</th><th>Tailored Playbook for This Customer Category</th></tr></thead>
    <tbody>
      <tr><td><strong>1. Likely Business Concerns</strong></td><td>${esc(concerns)}</td></tr>
      <tr><td><strong>2. Operational Priorities</strong></td><td>${esc(priorities)}</td></tr>
      <tr><td><strong>3. Expectations from Software</strong></td><td>${esc(expectations)}</td></tr>
      <tr><td><strong>4. Reasons to Purchase</strong></td><td>${esc(reasonsBuy)}</td></tr>
      <tr><td><strong>5. Possible Reasons for Rejecting</strong></td><td>${esc(reasonsReject)}</td></tr>
      <tr><td><strong>6. Most Relevant Product Benefits</strong></td><td>${esc(topBenefits)}</td></tr>
      <tr><td><strong>7. Appropriate Language &amp; Tone</strong></td><td>${esc(language)}</td></tr>
      <tr><td><strong>8. Best Way to Introduce</strong></td><td><em>${esc(intro)}</em></td></tr>
      <tr><td><strong>9. Best Way to Demonstrate Value</strong></td><td>${esc(demo)}</td></tr>
      <tr><td><strong>10. Most Effective Commercial Approach</strong></td><td>${esc(commercial)}</td></tr>
    </tbody>
  </table>
</article>`;
});

// Add 8 focused industry sub-segment chapters to Part III for rich depth
const nicheGuides = [
  ['cha-freight', 'Customs Brokers (CHAs) Expanding into Freight Forwarding', 'CHAs already clear cargo for loyal importers and exporters. Show them how FR8X Rate Matrix and Auctions let them quote ocean/air freight confidently without losing clients to full-service forwarders.'],
  ['lcl-consol', 'LCL Consolidators & Co-Loading Operators', 'LCL profitability depends on filling master boxes before cutoff. Show how Trade Feed cutoff notices and Rate Matrix CBM listings attract steady co-load volume.'],
  ['reefer-pharma', 'Reefer (40RF) & Cold-Chain Forwarders', 'Temperature-sensitive pharma and agro shipments require zero-delay carrier selection and strict partner reliability. Emphasize 40RF equipment filtering and Nexus partner vetting.'],
  ['project-oog', 'Project Cargo & Out-of-Gauge (OOG) Specialists', 'Project forwarders need vetted destination partners and specialized quotes. Highlight Reverse Auctions with detailed cargo remarks and People directory hub filtering.'],
  ['tier2-hubs', 'Tier-2 City Forwarders (Pune, Ahmedabad, Coimbatore, Ludhiana)', 'Regional forwarders often lack direct mainline carrier contracts at JNPT/Mundra/Chennai. Position FR8X as their instant virtual pricing desk at ₹1,500/mo.'],
  ['icd-rail', 'ICD & Rail-Linked North India Forwarders (INTKD / Dadri)', 'Combined sea + rail quoting is error-prone. Show how UN/LOCODE FPOD indexing and canonical remarks keep inland haulage terms crystal clear.'],
  ['air-express', 'Air Cargo & Urgent Freight Agents', 'Air quotes expire within hours. Emphasize fast Reverse Auction turnarounds and organized Direct Contacts chat.'],
  ['overseas-agency', 'Indian Forwarders Seeking Overseas Agency Partners', 'Show how verified profiles, shareable `/r/` credentials, and Nexus trust reviews replace expensive international conference memberships.']
];

nicheGuides.forEach((n, idx) => {
  p3Html += `
<article class="chapter" id="p3-${n[0]}">
  <div class="chapter-num">Part III · Sub-Segment Guide ${idx + 1}</div>
  <h1>${esc(n[1])}</h1>
  <p>${esc(n[2])}</p>
  <h2>Recommended Pitch &amp; Demo Hook</h2>
  <p>Open your conversation by referencing their exact daily workflow—never generic software jargon. Ask one diagnostic question about how they currently handle rate discovery or partner verification on their busiest lane, then show the corresponding FR8X Connect screen in under two minutes.</p>
</article>`;
});

fs.writeFileSync(path.join(outDir, 'part03.html'), p3Html, 'utf8');
console.log('Generated Parts I, II, and III in book/handbook/chapters/');
