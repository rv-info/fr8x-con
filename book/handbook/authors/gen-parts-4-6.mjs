import fs from 'node:fs';
import path from 'node:path';

const outDir = path.join(process.cwd(), 'book', 'handbook', 'chapters');

function esc(s) {
  return String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

// ============================================================================
// PART IV: LEARNING THE LANGUAGE OF MARKETING
// ============================================================================
const mktTerms = [
  ['Value Proposition', 'The single clearest reason a freight company should pay for your software instead of sticking with Excel or WhatsApp.', 'On your homepage top fold, in the first 30 seconds of a call, and at the top of brochures.', 'Helping forwarders turn messy carrier emails into searchable UN/LOCODE rates in under 60 seconds.', '"Quote faster, verify every counterparty, and manage spot auctions in one commercial freight workspace."', '"In simple terms, we help your pricing team stop digging through WhatsApp chats so you win more shipments."'],
  ['Ideal Customer Profile (ICP)', 'A clear description of the exact type of freight company that gets the highest value from your software.', 'When deciding who to message on LinkedIn, invite to demos, or target with ads.', 'A 5-to-50 person Indian freight forwarder or NVOCC quoting weekly FCL/LCL lanes out of JNPT, Mundra, or Chennai.', '"Built specifically for independent freight forwarders, CHAs, and NVOCCs scaling commercial operations."', '"We built this specifically for active forwarding and NVOCC teams rather than generic warehouse companies."'],
  ['Pain Point', 'A specific, frustrating daily problem that costs the customer time, money, or lost bookings.', 'At the start of a cold email, WhatsApp note, or discovery call to show you understand their world.', 'Losing a booking because it took 3 hours to find the latest carrier rate across 4 spreadsheets.', '"Stop losing time-sensitive shipments to slow manual rate lookups."', '"How long does it usually take your team when a shipper asks for an urgent INNSA-to-Jebel Ali rate?"'],
  ['Friction', 'Anything that makes it annoying or slow for a customer to sign up, test, or pay for your software.', 'When designing signup flows, billing options, and onboarding checklists.', 'Forcing an Indian forwarder’s finance team to pay only by USD credit card instead of NEFT/RTGS UTR or UPI.', '"Activate instantly via Razorpay UPI/Card or submit your NEFT/RTGS UTR directly."', '"Your accounts team does not need a corporate card—they can pay by standard NEFT and enter the UTR number."'],
  ['Social Proof', 'Visible evidence that real, credible industry peers use and trust the platform.', 'Near pricing tables, on landing pages, and when a prospect asks "Who else uses this?"', 'KYB-verified company badges and peer reviews inside the Nexus directory.', '"Join KYB-verified freight forwarders and NVOCCs already quoting on FR8X Connect."', '"Every company with a Verified Shield on FR8X has had its GSTIN and registration reviewed."'],
  ['Objection Reframing', 'Respectfully acknowledging a customer’s hesitation and helping them see the situation from a clearer angle.', 'Whenever a prospect says "We already use Excel" or "We already have CargoWise."', 'Explaining that FR8X does not replace CargoWise accounting—it feeds commercial wins into it.', '"Keep your back-office ERP; upgrade your front-office rate discovery and partner vetting."', '"I completely understand—you should not replace CargoWise. FR8X simply helps your sales desk quote faster."'],
  ['Anchor Pricing', 'Comparing the modest cost of your software against a much larger daily business cost they already understand.', 'When presenting the ₹1,500/mo Pro or ₹3,000/mo Premium price.', 'Comparing ₹1,500/month against one day of container detention or one missed LCL booking.', '"Less than ₹50 per day for organized commercial quoting and credit verification."', '"At ₹1,500 a month, winning even one extra small shipment—or avoiding one bad-debt client—pays for the whole year."'],
  ['Activation', 'The exact moment a new trial user experiences real usefulness for the first time.', 'During the first 10 minutes after a customer signs up for the ₹0 30-day trial.', 'A new forwarder searching their first UN/LOCODE lane or normalizing one carrier email via AI Rate Parser.', '"Search your first port pair in 30 seconds inside your 30-day free trial."', '"Let us take 3 minutes right now to paste one of your carrier rate emails into the parser so you see it live."'],
  ['Discovery Call', 'A short conversation where you ask thoughtful questions before pitching, so you talk about what the customer actually cares about.', 'On your first phone or video call with a forwarding director or operations manager.', 'Asking whether their bigger headache is rate organization, spot sourcing, or buyer credit defaults.', '"Book a 15-minute workflow walkthrough tailored to your active trade lanes."', '"Before I show my screen, may I ask—what slows your quoting down most right now?"'],
  ['Qualification', 'Checking politely whether a prospect actually has the need, authority, and willingness to adopt the tool.', 'Before investing 60 minutes in a custom proposal or Enterprise demo.', 'Confirming how many shipments/lanes they quote weekly and whether they handle ocean/air freight.', '"Designed for active commercial forwarding, NVOCC, and CHA teams."', '"Just so I show you the most relevant screens, do you mainly quote FCL, LCL, or air shipments?"'],
  ['Call to Action (CTA)', 'The clear, single next step you ask the reader or listener to take.', 'At the end of every webpage section, email, WhatsApp message, and demo.', 'Inviting the user to "Start your ₹0 30-day trial" or "Book a 15-minute live lane check."', '"Start Your 30-Day Free Trial — Zero Commission on Bookings."', '"Would Tuesday at 4 PM work for a quick 15-minute screen share on your main lanes?"'],
  ['Self-Serve Onboarding', 'Allowing a customer to sign up, verify their email, and start using the product without waiting for an engineer.', 'When selling ₹1,500/mo and ₹3,000/mo plans where long manual sales cycles are unnecessary.', 'Registering on con.fr8x.in, passing the 6-digit first-login OTP, and searching `/rates` immediately.', '"Go live in minutes—no lengthy IT deployment required."', '"You can create your trial workspace today in under five minutes."'],
  ['Complementary Positioning', 'Presenting your software as a helpful partner to the tools the customer already uses, rather than a stressful replacement.', 'When speaking to medium and established forwarders using CargoWise, Logi-Sys, or Tally.', 'Positioning FR8X Connect as the front-office commercial layer feeding into their back-office B/L & GST system.', '"Works alongside your existing operations and accounting ERP."', '"You keep Tally and your documentation software exactly as they are—FR8X handles rate discovery and partner vetting."'],
  ['ROI Framing', 'Showing in simple business math how the software returns more value than its subscription fee.', 'In proposals, renewal reminders, and pricing discussions.', 'Saving 5 hours/week of pricing staff time + avoiding 1 bad-debt shipment.', '"Built to pay for itself within your very first active booking cycle."', '"If your pricing executive saves even four hours a week, the ₹1,500 subscription has already paid for itself."'],
  ['Network Effect', 'The simple rule that a B2B platform becomes more valuable to every user as more verified companies join.', 'When explaining why Trade Feed, Auctions, and Nexus get stronger every month.', 'More verified forwarders and NVOCCs posting rates and reviews means faster quotes and safer credit checks for everyone.', '"A growing ecosystem of KYB-verified forwarders, NVOCCs, and CHAs."', '"Every verified forwarder who joins adds more rate liquidity and stronger counterparty data for your team."'],
  ['Retention & Churn', 'Retention is keeping paying customers happy month after month; churn is when customers cancel.', 'When reviewing why trial users did not upgrade or why Pro users stopped logging in.', 'Nudging a quiet forwarder on Day 14 to upload their first 20 rates so the workspace becomes part of daily habit.', '"Dedicated onboarding support to help your team publish its first active rate matrix."', '"I noticed your team has not uploaded a rate sheet yet—can I help convert your first Excel sheet in 5 minutes?"'],
  ['Diplomatic Persistence', 'Following up politely and helpfully without sounding pushy, desperate, or annoyed.', 'When a prospect says "Send details" or stops replying after a demo.', 'Sending a helpful 2-sentence corridor insight or trial reminder instead of "Did you check my email?"', '"Sharing a quick note on how NVOCCs use our bulk importer before Monday sailings."', '"No rush at all—just wanted to share how a similar CHA team uses the Rate Matrix when quoting clients."'],
  ['Trust Moat', 'The protective advantage you build when customers rely on your verified data and governance.', 'In investor, partner, and enterprise security discussions.', 'KYB verification + PostgreSQL Row-Level Security + Godfather moderation keeping bad actors out.', '"Protected by KYB verification, database-level RLS, and active platform governance."', '"We built strict verification and database isolation from day one so serious companies feel safe here."'],
  ['Lead Magnet', 'A genuinely useful free resource you offer in exchange for a prospect’s attention or contact.', 'In LinkedIn campaigns and freight expo follow-ups.', 'Offering a free 10-minute AI conversion of their messy carrier rate sheet.', '"Send us one sample rate circular and see it structured live in 60 seconds."', '"Send me one port-pair sheet you struggle with, and I will show you how cleanly FR8X organizes it."'],
  ['Zero-Commission SaaS', 'Charging a flat predictable monthly fee instead of taking a percentage cut of the forwarder’s shipment freight.', 'When NVOCCs and forwarders worry that a platform is a broker or middleman.', 'Flat ₹1,500 / ₹3,000 / ₹9,999 monthly plans with 0% cut on freight margins.', '"Flat, predictable INR plans—keep 100% of your freight margin."', '"We are software infrastructure, not a freight broker. We never touch your client relationship or take a per-TEU cut."']
];

let p4Html = `
<section class="part-cover" id="part-4">
  <div class="part-label">Part IV</div>
  <h1 class="part-title">Learning the Language of Marketing</h1>
  <p class="part-lead">You do not need an MBA to speak convincingly about your software. This part translates B2B SaaS marketing terminology into plain English and gives you exact "What to Say, How to Say It, and What Not to Say" examples.</p>
</section>

<article class="chapter" id="p4-intro">
  <div class="chapter-num">Part IV · Chapter 1</div>
  <h1>How Professional SaaS Companies Communicate Credibly</h1>
  <p>Great B2B software communication follows three simple rules: <strong>clarity beats cleverness</strong>, <strong>outcomes beat technical jargon</strong>, and <strong>honest scope beats exaggerated promises</strong>. Never describe FR8X Connect using words like "revolutionary," "world's best," or "guaranteed to double your profit." Experienced freight directors hear those phrases and immediately tune out.</p>
  <p>Instead, speak calmly about concrete operational improvements: faster rate lookup, structured spot bidding, peer-verified credit checks, and zero-commission INR pricing.</p>
</article>`;

mktTerms.forEach((t, idx) => {
  p4Html += `
<article class="chapter" id="p4-term-${idx + 1}">
  <div class="chapter-num">Part IV · Marketing Concept ${idx + 1}</div>
  <h1>${esc(t[0])}</h1>
  <table>
    <thead><tr><th style="width:28%;">Guide Element</th><th>Plain-English Explanation &amp; FR8X Application</th></tr></thead>
    <tbody>
      <tr><td><strong>1. Professional Term</strong></td><td><strong>${esc(t[0])}</strong></td></tr>
      <tr><td><strong>2. Ordinary English Meaning</strong></td><td>${esc(t[1])}</td></tr>
      <tr><td><strong>3. When to Use It</strong></td><td>${esc(t[2])}</td></tr>
      <tr><td><strong>4. Freight Forwarding Example</strong></td><td>${esc(t[3])}</td></tr>
      <tr><td><strong>5. Marketing Copy Example</strong></td><td>${esc(t[4])}</td></tr>
      <tr><td><strong>6. Live Conversation Example</strong></td><td><em>${esc(t[5])}</em></td></tr>
    </tbody>
  </table>
</article>`;
});

p4Html += `
<article class="chapter" id="p4-what-to-say">
  <div class="chapter-num">Part IV · Dedicated Reference</div>
  <h1>What to Say, How to Say It, and What Not to Say</h1>
  <p>Keep this table open when writing emails, WhatsApp messages, or preparing for customer meetings. Notice how moving from weak or overly technical phrasing to calm, outcome-focused B2B language immediately raises your credibility.</p>
  <table>
    <thead><tr><th>Topic</th><th>What NOT to Say (Weak / Risky)</th><th>What to Say &amp; How to Say It (Professional B2B)</th></tr></thead>
    <tbody>
      <tr><td><strong>Introducing FR8X</strong></td><td>"We built a Next.js Supabase app with AI and auctions for logistics."</td><td>"FR8X Connect is a commercial workspace where freight forwarders and NVOCCs organize rates, run spot auctions, and verify counterparties."</td></tr>
      <tr><td><strong>AI Rate Parser</strong></td><td>"Our LLM parses unstructured strings into JSON rows."</td><td>"Paste a messy carrier email rate sheet, and FR8X organizes it into clean port-to-port rows in seconds."</td></tr>
      <tr><td><strong>Existing ERPs</strong></td><td>"Throw away CargoWise or Excel and switch everything to us."</td><td>"Keep your existing accounting and B/L software. FR8X strengthens your front-office quoting, spot sourcing, and partner vetting."</td></tr>
      <tr><td><strong>Pricing</strong></td><td>"It is super cheap, only 1500 rupees!"</td><td>"Plans start with a ₹0 30-day trial, followed by a flat ₹1,500/month Professional tier—with zero commission on your shipments."</td></tr>
      <tr><td><strong>Security</strong></td><td>"Our system is 100% unhackable."</td><td>"Data access is isolated at the database layer using PostgreSQL Row-Level Security, OTP verification, and signed operator sessions."</td></tr>
      <tr><td><strong>Missing Features</strong></td><td>"Yes, we will build e-BL and full accounting next week if you pay."</td><td>"Today we do not issue e-BLs or replace Tally—our focus is helping you win more freight and avoid bad-debt counterparties."</td></tr>
      <tr><td><strong>Follow-Up</strong></td><td>"Sir please reply, why are you not answering my message?"</td><td>"Sharing a quick example of how Indian CHAs use our Rate Matrix to quote clients faster—happy to walk you through it whenever convenient."</td></tr>
      <tr><td><strong>Competitors</strong></td><td>"Other freight portals are scams and full of spam."</td><td>"Unlike unmoderated directories, FR8X enforces first-login OTP, KYB vetting, and active moderation to keep data reliable."</td></tr>
    </tbody>
  </table>
</article>`;

fs.writeFileSync(path.join(outDir, 'part04.html'), p4Html, 'utf8');

// ============================================================================
// PART V: PRESENTING AND SHOWCASING THE SOFTWARE
// ============================================================================
const webSections = [
  ['web-home', 'Website Copy: Homepage, Main Headline & Supporting Headline',
    '<h1>Quote Freight Faster. Verify Every Counterparty. Win More Shipments.</h1>\n<p><strong>Supporting Headline:</strong> FR8X Connect brings your Ocean &amp; Air Rate Matrix, Reverse Freight Auctions, Nexus Credit Reviews, Verified Partner Network, and Maritime Jobs Board into one secure workspace—built for Freight Forwarders, CHAs, and NVOCCs.</p>\n<p><strong>Primary CTAs:</strong> [Start 30-Day Free Trial (₹0)] &nbsp;|&nbsp; [Book a 15-Minute Live Demo]</p>'],
  ['web-intro', 'Website Copy: Product Introduction & About the Software',
    '<p>Freight forwarding teams lose hours every week searching scattered WhatsApp groups, re-typing shipping line spreadsheets, and worrying whether a new buyer or overseas agent will settle invoices on time. <strong>FR8X Connect</strong> (<code>https://con.fr8x.in</code>) solves the front-office commercial bottlenecks of freight forwarding—without forcing you to replace your existing customs or accounting software.</p>'],
  ['web-features', 'Website Copy: Individual Feature Sections (Rates, Auctions, Nexus, Jobs, Network)',
    '<ul><li><strong>Ocean &amp; Air Rate Matrix + AI Parser:</strong> Search 20GP, 40GP, 40HC, 40RF, LCL, and Air lanes by UN/LOCODE. Paste raw carrier email tables and convert them into structured rows in seconds.</li><li><strong>Reverse Freight Auctions:</strong> Post structured spot RFQs with target lanes and deadlines, and compare bids cleanly on price, transit days, and free time.</li><li><strong>Nexus Counterparty Reviews:</strong> Check peer-verified payment and operational conduct before extending credit.</li><li><strong>Verified Network &amp; Direct Chat:</strong> Connect with vetted domestic CHAs and global partners and keep negotiations organized.</li><li><strong>Maritime Jobs Board:</strong> Hire experienced Sea/Air Documentation, Pricing, and Sales professionals directly.</li></ul>'],
  ['web-forwarder', 'Website Copy: Solutions Page for Freight Forwarders & CHAs',
    '<p>Whether you are launching an independent forwarding desk or managing a multi-branch agency, FR8X Connect gives your sales and pricing teams instant lane visibility, structured spot bidding, and peer-verified credit protection—starting with a ₹0 30-day trial and scaling at flat, zero-commission INR pricing.</p>'],
  ['web-nvocc', 'Website Copy: Solutions Page for NVOCC Operators',
    '<p>Maximize container and slot utilization before every sailing cutoff. Bulk-upload weekly FAK sheets, announce open vessel allocations on the Trade Feed, bid on live forwarder RFQs in Reverse Auctions, and vet new co-loaders through Nexus—with 0% commission taken on your TEUs.</p>'],
  ['web-faq-cta', 'Website Copy: FAQs, Contact, Demo Booking & Calls to Action',
    '<p><strong>FAQ Highlights:</strong> (1) Does FR8X take a commission on bookings? No—flat INR plans only. (2) Can we pay by NEFT/RTGS? Yes—both Razorpay UPI/Cards and Manual Bank UTR are supported natively. (3) Does it replace our B/L or accounting ERP? No—it complements your back-office ERP by strengthening commercial quoting and counterparty vetting.</p>']
];

let p5Html = `
<section class="part-cover" id="part-5">
  <div class="part-label">Part V</div>
  <h1 class="part-title">Presenting and Showcasing the Software</h1>
  <p class="part-lead">Ready-to-publish website copy, tailored live demonstration sequences for all five customer types, product brochure structures, and executive presentation slides.</p>
</section>

<article class="chapter" id="p5-funnel">
  <div class="chapter-num">Part V · Chapter 1</div>
  <h1>Website Architecture &amp; Conversion Flow</h1>
  <p>Your public website has one job: help a busy freight owner recognize their own daily frustration within 5 seconds, see clear proof that FR8X Connect solves it, and take one friction-free step (either starting the ₹0 30-day trial or booking a 15-minute live walkthrough).</p>
  <figure>
    <img src="../../diagrams/fig12_website_funnel.svg" alt="Website Conversion Funnel"/>
    <figcaption>Figure 5.1 — FR8X Connect Website Showcase &amp; Trial Conversion Architecture</figcaption>
  </figure>
</article>`;

webSections.forEach((w, idx) => {
  p5Html += `
<article class="chapter" id="p5-${w[0]}">
  <div class="chapter-num">Part V · Website Copy · Section ${idx + 1}</div>
  <h1>${esc(w[1])}</h1>
  <blockquote>${w[2]}</blockquote>
  <p><strong>Design Tip:</strong> Pair each section above with a crisp, annotated screenshot of the live FR8X screen (e.g., UN/LOCODE filter bar, AI Parser preview, Auction bid table, or Checkout UTR modal) and keep the CTA button visible without scrolling.</p>
</article>`;
});

const demoSeqs = [
  ['demo-startup', '15-Minute Demo Sequence: Newly Established & Small Forwarders', '1. Open /rates and search a common lane (INNSA->AEJEA) [3 min]. 2. Paste a messy carrier email into AI Rate Parser [3 min]. 3. Open /nexus to show credit protection [3 min]. 4. Show /people to find a partner [3 min]. 5. Show ₹0 30-Day Trial & ₹1,500 Pro plan [3 min].'],
  ['demo-mid', '15-Minute Demo Sequence: Medium & Established Forwarders', '1. Reassure on ERP coexistence & RLS privacy [2 min]. 2. Show Bulk Rate Import for multi-branch standardization [4 min]. 3. Walk through Reverse Auction bid comparison [4 min]. 4. Show /jobs for maritime hiring [3 min]. 5. Propose a 30-day branch pilot on Premium/Enterprise [2 min].'],
  ['demo-nvocc', '15-Minute Demo Sequence: NVOCC Operators', '1. Emphasize 0% TEU commission [2 min]. 2. Demonstrate /api/rates/bulk weekly FAK publishing [4 min]. 3. Show Trade Feed slot announcement [3 min]. 4. Show Reverse Auction bidding on live RFQs [4 min]. 5. Close on Premium ₹3,000/mo or Enterprise ₹9,999/mo [2 min].']
];

demoSeqs.forEach((d, idx) => {
  p5Html += `
<article class="chapter" id="p5-${d[0]}">
  <div class="chapter-num">Part V · Product Demonstration · Playbook ${idx + 1}</div>
  <h1>${esc(d[1])}</h1>
  <p><strong>Step-by-Step Screen Flow:</strong> ${esc(d[2])}</p>
  <div class="callout"><strong>Demo Golden Rule:</strong> Never click randomly through settings menus. Ask the prospect which 2 port pairs they quote most, type those exact UN/LOCODEs live, and stop talking for 5 seconds after showing each key screen so they absorb the clarity.</div>
</article>`;
});

p5Html += `
<article class="chapter" id="p5-brochure-deck">
  <div class="chapter-num">Part V · Brochures &amp; Executive Decks</div>
  <h1>Product Brochure Structure &amp; 10-Slide Business Presentation</h1>
  <h2>A. Tri-Fold / 2-Page PDF Brochure Layout</h2>
  <ul>
    <li><strong>Panel 1 (Cover):</strong> Headline ("Commercial Freight Intelligence Without the Chaos") + ` + '`https://con.fr8x.in`' + ` + QR code to 30-day trial.</li>
    <li><strong>Panel 2 (The Problem):</strong> Scattered WhatsApp rates, slow email RFQs, unverified buyer credit risk, and generic hiring portals.</li>
    <li><strong>Panel 3–4 (The Solution):</strong> 5 core modules (Rate Matrix + AI Parser, Reverse Auctions, Nexus Reviews, Verified People/Chat, Jobs Board).</li>
    <li><strong>Panel 5 (Pricing &amp; Billing):</strong> Transparent INR plans (₹0 Trial, ₹1,500 Pro, ₹3,000 Premium, ₹9,999 Enterprise) + Razorpay &amp; NEFT UTR.</li>
    <li><strong>Panel 6 (Contact &amp; Next Step):</strong> Direct founder contact + ` + '`support@fr8x.in`' + ` + 15-minute live demo booking.</li>
  </ul>
  <h2>B. 10-Slide Business Presentation Outline (For Directors &amp; Managers)</h2>
  <ol>
    <li>Title &amp; Purpose: Commercial Velocity for Modern Freight Forwarders &amp; NVOCCs.</li>
    <li>The Hidden Cost of Fragmented Quoting (WhatsApp + Excel + Email Chains).</li>
    <li>What FR8X Connect Does (And What It Intentionally Leaves to Your Existing ERP).</li>
    <li>Module 1: UN/LOCODE Rate Matrix &amp; 60-Second AI Rate Sheet Parser.</li>
    <li>Module 2: Reverse Freight Auctions for Transparent Spot Sourcing.</li>
    <li>Module 3: Nexus Counterparty Trust &amp; KYB Verification.</li>
    <li>Module 4: Verified Agency Network, Direct Chat &amp; Maritime Jobs Board.</li>
    <li>Security &amp; Data Isolation (PostgreSQL RLS, First-Login OTP, Privacy Controls).</li>
    <li>Transparent Zero-Commission INR Pricing (Razorpay + Manual NEFT UTR).</li>
    <li>Recommended Next Step: 30-Day Free Pilot on Your Top 3 Trade Lanes.</li>
  </ol>
</article>`;

fs.writeFileSync(path.join(outDir, 'part05.html'), p5Html, 'utf8');

// ============================================================================
// PART VI: PROMOTING THE SOFTWARE
// ============================================================================
let p6Html = `
<section class="part-cover" id="part-6">
  <div class="part-label">Part VI</div>
  <h1 class="part-title">Promoting the Software</h1>
  <p class="part-lead">Practical email marketing, WhatsApp messaging, LinkedIn content, cold outreach playbooks, and competitor communication insights tailored to the freight forwarding industry.</p>
</section>

<article class="chapter" id="p6-channels">
  <div class="chapter-num">Part VI · Chapter 1</div>
  <h1>Channel Strategy &amp; Competitor Communication Analysis</h1>
  <p>In freight forwarding, decision-makers live on three channels: <strong>WhatsApp</strong> (for fast daily operations), <strong>Email</strong> (for formal proposals and finance approvals), and <strong>LinkedIn</strong> (for industry credibility and hiring). Studying how established logistics software vendors communicate reveals a clear gap:</p>
  <ul>
    <li><strong>Enterprise ERPs (CargoWise, Logi-Sys):</strong> Speak heavily about compliance, accounting, and global enterprise transformation—often intimidating smaller forwarders.</li>
    <li><strong>Global Directories (WCA, JCTrans):</strong> Focus on annual conference networking in USD—expensive and disconnected from daily quoting workflows.</li>
    <li><strong>FR8X Connect’s Opportunity:</strong> Communicate in grounded, practical operational terms—fast INR pricing, zero commission, instant AI rate parsing, live spot auctions, and peer-verified credit safety.</li>
  </ul>
  <figure>
    <img src="../../diagrams/fig14_gtm_flywheel.svg" alt="FR8X Connect Acquisition Flywheel"/>
    <figcaption>Figure 6.1 — Multi-Channel Acquisition &amp; Network Flywheel for FR8X Connect</figcaption>
  </figure>
</article>

<article class="chapter" id="p6-email-pack">
  <div class="chapter-num">Part VI · Email Marketing</div>
  <h1>Five Ready-to-Send Promotional &amp; Follow-Up Emails</h1>
  <h2>1. Product Introduction Email (Cold / Warm Forwarder)</h2>
  <blockquote><strong>Subject:</strong> Organizing carrier rate sheets &amp; spot quotes for [Company Name]<br/>Hi [Name],<br/>Most forwarding teams I speak with spend hours every week digging through carrier emails and WhatsApp threads just to assemble a single FCL or LCL quote. We built <strong>FR8X Connect</strong> (<code>https://con.fr8x.in</code>) to give freight forwarders and NVOCCs one structured workspace for UN/LOCODE rate search, AI rate-sheet parsing, reverse auctions, and counterparty credit reviews on Nexus. You can test it free for 30 days (₹0 Trial, with paid plans from ₹1,500/mo and zero booking commissions). Would you be open to a 15-minute screen share this week?<br/>Best regards, [Your Name]</blockquote>
  <h2>2. Enquiry Response Email</h2>
  <blockquote><strong>Subject:</strong> Re: Your FR8X Connect enquiry — live walkthrough &amp; trial access<br/>Hi [Name],<br/>Thank you for reaching out about FR8X Connect. Based on your focus on [FCL/LCL/NVOCC/CHA], the quickest way to evaluate the platform is to test your top 2 trade lanes live. You can activate a ₹0 30-day trial directly at <code>https://con.fr8x.in</code>, or reply with a convenient time for a 15-minute guided walkthrough.<br/>Warm regards, [Your Name]</blockquote>
  <h2>3. Demonstration Invitation &amp; Post-Demo Follow-Up</h2>
  <blockquote><strong>Subject:</strong> Next steps from our FR8X Connect walkthrough<br/>Hi [Name],<br/>Thank you for your time today. As discussed, FR8X Connect works alongside your existing documentation/accounting setup—helping your team parse carrier sheets faster, compare spot auction bids cleanly, and vet counterparties via Nexus. Your ₹0 30-day trial is ready, and both Razorpay UPI/Cards and Manual NEFT UTR are enabled whenever you upgrade.<br/>Best regards, [Your Name]</blockquote>
</article>

<article class="chapter" id="p6-whatsapp-pack">
  <div class="chapter-num">Part VI · WhatsApp Communication</div>
  <h1>WhatsApp Scripts: Short, Medium &amp; Detailed</h1>
  <h2>Short Version (First Touch)</h2>
  <blockquote>"Hi [Name], hope business is going well. Quick note—we built FR8X Connect (con.fr8x.in) for freight forwarders &amp; NVOCCs to search UN/LOCODE rates, parse carrier sheets with AI, run spot auctions, and check buyer credit reviews. Free 30-day trial available—happy to share a 2-min overview if useful."</blockquote>
  <h2>Medium Version (Warm Follow-Up)</h2>
  <blockquote>"Hello [Name], following up briefly on FR8X Connect. Many forwarders use it alongside their existing Excel/ERP setup so their sales &amp; pricing teams stop wasting time in WhatsApp rate chains. Plans start at ₹0 (30-day trial) and ₹1,500/mo (Pro) with zero commission on shipments, plus NEFT UTR or UPI support. Would you like me to send your onboarding link?"</blockquote>
  <h2>Detailed Version (Post-Enquiry Breakdown)</h2>
  <blockquote>"Hi [Name], thank you for your interest in FR8X Connect (https://con.fr8x.in). Here is what is live today for your team:<br/>1. <strong>Rate Matrix + AI Parser:</strong> Paste messy carrier email rates and turn them into searchable port-pair rows.<br/>2. <strong>Reverse Auctions:</strong> Post spot RFQs or bid on live cargo cleanly.<br/>3. <strong>Nexus Trust Reviews:</strong> Check counterparty payment feedback before extending credit.<br/>4. <strong>People, Chat &amp; Jobs:</strong> Connect with verified partners and hire freight staff.<br/>Start on the ₹0 30-day trial anytime—happy to jump on a 15-min call to show your exact lanes."</blockquote>
</article>

<article class="chapter" id="p6-linkedin-outreach">
  <div class="chapter-num">Part VI · LinkedIn &amp; Direct Outreach</div>
  <h1>LinkedIn Content Blueprints &amp; Cold Outreach Cadence</h1>
  <h2>1. High-Performing LinkedIn Post Frameworks</h2>
  <ul>
    <li><strong>Post Type A (Operational Pain):</strong> "Why do freight teams spend 45 minutes hunting for a rate that was emailed to them on Monday? Here is how structured UN/LOCODE indexing fixes quoting speed."</li>
    <li><strong>Post Type B (Credit Protection):</strong> "One unpaid freight invoice hurts more than ten lost quotes. Before extending 30-day credit to a new shipper or agent, how do you verify payment discipline?"</li>
    <li><strong>Post Type C (Zero-Commission NVOCC):</strong> "Software should empower independent forwarders and NVOCCs—not take a percentage cut of their TEU margin."</li>
  </ul>
  <h2>2. 14-Day Direct Outreach Cadence for New Prospects</h2>
  <table>
    <thead><tr><th>Day</th><th>Channel</th><th>Action</th></tr></thead>
    <tbody>
      <tr><td><strong>Day 1</strong></td><td>LinkedIn</td><td>Connect with a personalized note referencing their port hub (e.g., INNSA/INMUN/INMAA).</td></tr>
      <tr><td><strong>Day 3</strong></td><td>Email</td><td>Send Product Introduction Email focused on their specific segment (Startup, CHA, Mid-Size, or NVOCC).</td></tr>
      <tr><td><strong>Day 6</strong></td><td>WhatsApp</td><td>Send Short Version WhatsApp note offering a 10-minute live lane check.</td></tr>
      <tr><td><strong>Day 10</strong></td><td>Email</td><td>Share a concrete example (e.g., AI Rate Sheet Parser before/after) with zero pressure.</td></tr>
      <tr><td><strong>Day 14</strong></td><td>WhatsApp / Call</td><td>Polite close-the-loop message leaving the ₹0 30-day trial link open whenever needed.</td></tr>
    </tbody>
  </table>
</article>`;

fs.writeFileSync(path.join(outDir, 'part06.html'), p6Html, 'utf8');
console.log('Generated Parts IV, V, and VI in book/handbook/chapters/');
