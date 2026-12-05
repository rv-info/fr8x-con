import fs from 'node:fs';
import path from 'node:path';

const chaptersDir = path.join(process.cwd(), 'book', 'handbook', 'chapters');
const MARKER_START = '<!-- HANDBOOK_EXPAND3_START -->';
const MARKER_END = '<!-- HANDBOOK_EXPAND3_END -->';

function esc(s) {
  return String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

function appendClean3(partNum, htmlChunk) {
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

// 1. PART II (+15 CHAPTERS): CONCRETE ROI CASE STUDIES
const roiCases = [
  ['3-Person Startup Forwarder (Mumbai)', '₹1,500/mo (Pro)', 'Saves ~6 hrs/week on manual rate lookups + wins 1 extra LCL booking/month.'],
  ['Independent CHA Expanding into Sea Freight (Nhava Sheva)', '₹1,500/mo (Pro)', 'Captures ocean margin on existing clearance clients using /rates & /auctions.'],
  ['12-Person Small Forwarder (Ahmedabad)', '₹1,500/mo (Pro)', 'Avoids 1 bad-debt shipper via /nexus reviews—saving multiples of annual fee.'],
  ['35-Person Multi-Branch Forwarder (Mumbai + Delhi)', '₹3,000/mo (Premium)', 'Standardizes UN/LOCODE quoting across branches and cuts Monday circular re-typing.'],
  ['NVOCC Slot Operator (Mundra / Jebel Ali)', '₹3,000/mo (Premium)', 'Fills 1 additional 20GP slot before cutoff via Bulk Rate Upload & Trade Feed.'],
  ['LCL Console Operator (Chennai / Singapore)', '₹3,000/mo (Premium)', 'Publishes weekly CBM cutoffs to active forwarders with zero booking commission.'],
  ['Established 100-Person Forwarder (Spot Desk)', '₹9,999/mo (Enterprise)', 'Runs spot Reverse Auctions & Maritime Jobs hiring alongside legacy CargoWise ERP.'],
  ['Reefer & Pharma Export Agency (Hyderabad)', '₹3,000/mo (Premium)', 'Filters 40RF lanes rapidly and vets cold-chain partners in /people & /nexus.'],
  ['Air Cargo Consolidator (Andheri East)', '₹1,500/mo (Pro)', 'Turns urgent air RFQs around in under 30 minutes via structured bidding.'],
  ['Tier-2 City Forwarder (Coimbatore)', '₹1,500/mo (Pro)', 'Accesses metro port rates (INMAA/INCOK/INNSA) without big carrier commitments.'],
  ['ICD Rail-Linked Forwarder (Tughlakabad)', '₹3,000/mo (Premium)', 'Keeps sea + rail FPOD remarks crystal clear across sales and operations teams.'],
  ['Project & OOG Cargo Specialist', '₹3,000/mo (Premium)', 'Finds vetted destination partners in /people and documents terms in /contacts.'],
  ['Maritime HR & Recruitment Team', '₹1,500/mo (Pro)', 'Hires 1 Sea Export Docs Executive via /jobs, saving external recruiter agency fees.'],
  ['Finance-Driven Forwarder Paying via NEFT UTR', '₹1,500/mo (Pro)', 'Zero card friction—accounts team settles smoothly via Manual Bank UTR.'],
  ['Overseas Agency Partner Seeker', '₹1,500/mo (Pro)', 'Shares verified /r/ profile credentials instead of paying costly USD conference fees.']
];

let p2 = '';
roiCases.forEach((rc, i) => {
  p2 += `
<article class="chapter" id="p2-roi-${i + 1}">
  <div class="chapter-num">Part II · ROI Illustration ${i + 1}</div>
  <h1>Business Case: ${esc(rc[0])}</h1>
  <p><strong>Recommended Plan:</strong> ${esc(rc[1])}</p>
  <p><strong>Practical Value Mechanism:</strong> ${esc(rc[2])}</p>
  <p>When explaining ROI to this buyer, never use abstract percentages—walk through one concrete shipment, one saved afternoon, or one avoided credit default in plain rupees.</p>
</article>`;
});
appendClean3(2, p2);

// 2. PART V (+15 CHAPTERS): ROLE-TAILORED PITCH OUTLINES
const roles = [
  'Managing Director / Founder', 'Pricing & Procurement Head', 'Sales & Business Development Manager',
  'Operations & Documentation Lead', 'Customs Broker (CHA) Principal', 'NVOCC Slot & Equipment Manager',
  'HR & Talent Acquisition Lead', 'Finance & Accounts Controller', 'IT & Data Security Reviewer',
  'Branch Manager (Regional Office)', 'Air Freight Desk Head', 'Sea Export Desk Head',
  'Sea Import Desk Head', 'Overseas Agency Coordinator', 'Newly Licensed Startup Founder'
];

let p5 = '';
roles.forEach((r, i) => {
  p5 += `
<article class="chapter" id="p5-role-${i + 1}">
  <div class="chapter-num">Part V · Role Presentation ${i + 1}</div>
  <h1>Tailoring Your Presentation for a ${esc(r)}</h1>
  <p><strong>What This Role Cares About Most:</strong> Speak directly to the daily pressure on a ${esc(r)}'s desk—quoting speed, margin protection, credit safety, staffing, or compliance—rather than walking through every menu item in alphabetical order.</p>
  <p><strong>First Screen to Open:</strong> Choose the single FR8X module that solves their top daily headache within the first 90 seconds of your meeting.</p>
</article>`;
});
appendClean3(5, p5);

// 3. PART VII (+15 CHAPTERS): LIVE CALL & MEETING SCENARIOS
const callScens = [
  'Polite Gatekeeper / Receptionist Screening Call', 'Maritime Trade Expo 45-Second Booth Pitch',
  'Coffee-Table Founder-to-Founder Conversation', 'Rescheduling a Missed Demo Call Gracefully',
  'Handling a Skeptical Co-Founder Joining Late', 'Asking for the Prospect’s Top 2 Lanes Before Demoing',
  'Explaining Why FR8X Takes 0% Commission on Containers', 'Pivoting From "We Use WhatsApp" to a 5-Minute Test',
  'Handling a Director Who Wants Everything in 2 Minutes', 'Confirming Manual NEFT UTR Steps With an Accountant',
  'Responding to "Call Me Next Month" Respectfully', 'Turning a LinkedIn Comment Into a Direct Call',
  'Handling an Operations Manager Worried About Staff Training', 'Conducting a 10-Minute Trial Midpoint Check-In Call',
  'Closing a Multi-Branch Enterprise Pilot Calmly'
];

let p7 = '';
callScens.forEach((cs, i) => {
  p7 += `
<article class="chapter" id="p7-call-${i + 1}">
  <div class="chapter-num">Part VII · Live Scenario ${i + 1}</div>
  <h1>Scenario Script: ${esc(cs)}</h1>
  <blockquote>"Hi [Name], respecting your time—in one sentence, FR8X Connect helps your forwarding team organize rates by UN/LOCODE, run spot auctions, and verify counterparty credit on Nexus without changing your existing B/L or accounting software. Would a 10-minute look at your main lane be helpful?"</blockquote>
  <p><strong>Delivery Tip:</strong> Keep your voice calm, unhurried, and respectful. Never talk faster when someone sounds busy—slow down slightly and offer a clear, low-pressure exit or next step.</p>
</article>`;
});
appendClean3(7, p7);

// 4. PART X (+10 CHAPTERS): CUSTOMER SUCCESS & RETENTION PLAYBOOKS
const csGuides = [
  'Day-1 Welcome & First-Login OTP Assistance', 'Day-3 First Rate Search & UN/LOCODE Check',
  'Day-7 AI Rate Sheet Parser Concierge Session', 'Day-14 Auction & Nexus Activation Check',
  'Day-25 Calm Trial-to-Pro Upgrade Conversation', 'Pro (₹1,500) to Premium (₹3,000) Expansion Trigger',
  'Premium (₹3,000) to Enterprise (₹9,999) Pilot Upgrade', 'Collecting Authentic Customer Testimonials Ethically',
  'Resolving Billing & Manual UTR Queries Promptly', 'Re-Activating Expired Trial Accounts With Zero Pressure'
];

let p10 = '';
csGuides.forEach((cg, i) => {
  p10 += `
<article class="chapter" id="p10-cs-${i + 1}">
  <div class="chapter-num">Part X · Customer Success ${i + 1}</div>
  <h1>${esc(cg)}</h1>
  <p>Consistent post-signup care turns ₹0 trial users into long-term paying subscribers. Reach out proactively with practical help—like converting their first carrier email sheet—rather than waiting for them to figure everything out alone.</p>
</article>`;
});
appendClean3(10, p10);

console.log('Added 55 final expansion chapters via expand-handbook-3.mjs.');
