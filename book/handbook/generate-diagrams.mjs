import fs from 'node:fs';
import path from 'node:path';

const outDir = path.join(process.cwd(), 'book', 'diagrams');
fs.mkdirSync(outDir, { recursive: true });

function makeSvg(title, subtitle, boxes, arrows = []) {
  const boxXml = boxes
    .map(
      b => `  <rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="6" fill="${b.fill || '#F8FAFC'}" stroke="${b.stroke || '#0F4C81'}" stroke-width="1.5"/>
  <text x="${b.x + b.w / 2}" y="${b.y + 22}" text-anchor="middle" fill="${b.titleColor || '#0F172A'}" font-size="11.5" font-weight="700">${b.title}</text>
  <text x="${b.x + b.w / 2}" y="${b.y + 40}" text-anchor="middle" fill="#334155" font-size="10">${b.l1 || ''}</text>
  <text x="${b.x + b.w / 2}" y="${b.y + 55}" text-anchor="middle" fill="#475569" font-size="9.5">${b.l2 || ''}</text>`
    )
    .join('\n');

  const arrowXml = arrows
    .map(
      a => `  <line x1="${a.x1}" y1="${a.y1}" x2="${a.x2}" y2="${a.y2}" stroke="#0F4C81" stroke-width="1.6" marker-end="url(#arrow)"/>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 250" font-family="'Calibri Light', Calibri, Arial, sans-serif">
  <defs>
    <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#0F4C81"/>
    </marker>
  </defs>
  <rect width="860" height="250" rx="8" fill="#FFFFFF" stroke="#CBD5E1"/>
  <text x="24" y="28" fill="#0F4C81" font-size="14" font-weight="700">${title}</text>
  <text x="24" y="45" fill="#64748B" font-size="10.5">${subtitle}</text>
${boxXml}
${arrowXml}
</svg>`;
}

const specs = [
  ['fig01_architecture.svg', 'FR8X Connect Platform Architecture', 'Verified Stack: Next.js 14.2 (Cloudflare Workers) · Supabase PostgreSQL RLS · Razorpay + UTR · ZeptoMail',
    [
      { x: 25, y: 72, w: 185, h: 80, title: 'Member Workspace', l1: '/rates, /auctions, /nexus', l2: '/people, /contacts, /jobs', fill: '#EFF6FF' },
      { x: 245, y: 72, w: 185, h: 80, title: 'Next.js Edge APIs', l1: 'Cloudflare Workers', l2: 'AI Parser &amp; Bounded Queries', fill: '#F8FAFC' },
      { x: 465, y: 72, w: 185, h: 80, title: 'Supabase PostgreSQL', l1: 'Row-Level Security (RLS)', l2: 'Auth, OTP &amp; Realtime', fill: '#FFFBEB', stroke: '#D97706' },
      { x: 685, y: 72, w: 150, h: 80, title: 'Billing &amp; Mail', l1: 'Razorpay + NEFT UTR', l2: 'ZeptoMail Dispatch', fill: '#F0FDF4', stroke: '#059669' },
      { x: 245, y: 175, w: 370, h: 58, title: 'Godfather Sovereign Control Plane (/godfather)', l1: 'KYB Vetting · Blacklist · Moderation · Audit Trail', l2: '20px Excel Grid Governance', fill: '#FEF2F2', stroke: '#DC2626' }
    ],
    [{ x1: 210, y1: 112, x2: 245, y2: 112 }, { x1: 430, y1: 112, x2: 465, y2: 112 }, { x1: 650, y1: 112, x2: 685, y2: 112 }]
  ],
  ['fig02_value_chain.svg', 'Feature-to-Benefit Translation Value Chain', 'Converting Technical Capabilities into Freight Forwarding Commercial Outcomes',
    [
      { x: 25, y: 80, w: 180, h: 90, title: '1. Verified Feature', l1: 'UN/LOCODE Matrix &amp; AI', l2: 'Auctions, Nexus &amp; Jobs', fill: '#EFF6FF' },
      { x: 235, y: 80, w: 185, h: 90, title: '2. Daily Ops Relief', l1: 'Zero Excel Re-Typing', l2: 'Structured Spot Bids', fill: '#F8FAFC' },
      { x: 450, y: 80, w: 185, h: 90, title: '3. Risk &amp; Margin Gain', l1: 'Faster Quote Turnaround', l2: 'Fewer Bad-Debt Defaults', fill: '#F0FDF4', stroke: '#059669' },
      { x: 665, y: 80, w: 170, h: 90, title: '4. Growth Outcome', l1: 'More Won Bookings', l2: 'Flat INR SaaS ROI', fill: '#FFFBEB', stroke: '#D97706' }
    ],
    [{ x1: 205, y1: 125, x2: 235, y2: 125 }, { x1: 420, y1: 125, x2: 450, y2: 125 }, { x1: 635, y1: 125, x2: 665, y2: 125 }]
  ],
  ['fig04_buyer_personas.svg', 'Five Freight Buyer Categories', 'Tailored Positioning Across Startups, Small, Mid-Size, Established &amp; NVOCCs',
    [
      { x: 20, y: 80, w: 150, h: 100, title: '1. Startup (0-2 Yr)', l1: 'Needs Credibility', l2: '₹0 Trial -> ₹1,500 Pro', fill: '#EFF6FF' },
      { x: 185, y: 80, w: 150, h: 100, title: '2. Small (3-15)', l1: 'Needs Time Savings', l2: 'AI Parser + Nexus', fill: '#F8FAFC' },
      { x: 350, y: 80, w: 155, h: 100, title: '3. Mid-Size (15-80)', l1: 'Branch Consistency', l2: 'Bulk Rates + Auctions', fill: '#F0FDF4', stroke: '#059669' },
      { x: 520, y: 80, w: 155, h: 100, title: '4. Established (80+)', l1: 'ERP Coexistence', l2: 'Spot Desk + Jobs', fill: '#FFFBEB', stroke: '#D97706' },
      { x: 690, y: 80, w: 150, h: 100, title: '5. NVOCCs', l1: 'Slot Utilization', l2: '0% TEU Commission', fill: '#FEF2F2', stroke: '#DC2626' }
    ], []
  ],
  ['fig05_sales_playbook.svg', 'End-to-End Sales &amp; Conversion Workflow', 'From First Outreach to Activated Paid Subscription',
    [
      { x: 25, y: 85, w: 175, h: 85, title: '1. Targeted Outreach', l1: 'LinkedIn / Email / WA', l2: 'Port-Hub Hook', fill: '#EFF6FF' },
      { x: 230, y: 85, w: 185, h: 85, title: '2. Discovery Call', l1: 'Ask Quoting &amp; Credit Pain', l2: 'Qualify Lanes &amp; Role', fill: '#F8FAFC' },
      { x: 445, y: 85, w: 185, h: 85, title: '3. 15-Min Live Demo', l1: 'Show Their 2 Port Pairs', l2: 'AI Parse + Nexus', fill: '#FFFBEB', stroke: '#D97706' },
      { x: 660, y: 85, w: 175, h: 85, title: '4. Trial -> Paid Close', l1: '30-Day ₹0 Trial', l2: 'Razorpay / NEFT UTR', fill: '#F0FDF4', stroke: '#059669' }
    ],
    [{ x1: 200, y1: 127, x2: 230, y2: 127 }, { x1: 415, y1: 127, x2: 445, y2: 127 }, { x1: 630, y1: 127, x2: 660, y2: 127 }]
  ],
  ['fig06_objection_tree.svg', 'Calm Objection Resolution Decision Tree', 'Listen -> Validate -> Reframe with Verified Facts -> Low-Risk Next Step',
    [
      { x: 25, y: 85, w: 175, h: 85, title: '1. Listen Fully', l1: 'Spot Real Barrier', l2: 'ERP / Cost / Trust', fill: '#FEF2F2', stroke: '#DC2626' },
      { x: 230, y: 85, w: 185, h: 85, title: '2. Validate Calmly', l1: 'Never Argue', l2: 'Respect Their Setup', fill: '#F8FAFC' },
      { x: 445, y: 85, w: 185, h: 85, title: '3. Reframe Truthfully', l1: 'Complementary Layer', l2: 'Honest Scope Only', fill: '#EFF6FF' },
      { x: 660, y: 85, w: 175, h: 85, title: '4. Micro-Step Close', l1: '2-Lane ₹0 Test', l2: '10-Min Follow-Up', fill: '#F0FDF4', stroke: '#059669' }
    ],
    [{ x1: 200, y1: 127, x2: 230, y2: 127 }, { x1: 415, y1: 127, x2: 445, y2: 127 }, { x1: 630, y1: 127, x2: 660, y2: 127 }]
  ],
  ['fig08_pricing_tiers.svg', 'FR8X Connect INR Subscription Tiers', 'Zero Booking Commissions · Native Razorpay UPI/Cards &amp; Manual NEFT UTR',
    [
      { x: 25, y: 80, w: 185, h: 95, title: 'sub_trial (₹0)', l1: '30-Day Evaluation', l2: 'Zero Card Required', fill: '#F8FAFC' },
      { x: 235, y: 80, w: 185, h: 95, title: 'sub_pro (₹1,500)', l1: 'Professional Plan', l2: 'Startups &amp; Small Desks', fill: '#EFF6FF' },
      { x: 445, y: 80, w: 185, h: 95, title: 'sub_premium (₹3,000)', l1: 'Premium Plan', l2: 'Mid-Size &amp; NVOCCs', fill: '#F0FDF4', stroke: '#059669' },
      { x: 655, y: 80, w: 180, h: 95, title: 'sub_enterprise (₹9,999)', l1: 'Enterprise Custom', l2: 'Multi-Branch Agencies', fill: '#FFFBEB', stroke: '#D97706' }
    ],
    [{ x1: 210, y1: 127, x2: 235, y2: 127 }, { x1: 420, y1: 127, x2: 445, y2: 127 }, { x1: 630, y1: 127, x2: 655, y2: 127 }]
  ],
  ['fig10_auction_workflow.svg', 'Reverse Freight Auction Lifecycle', 'Structured Spot RFQ Creation -> Verified Bidding -> Transparent Award',
    [
      { x: 25, y: 85, w: 180, h: 85, title: '1. Post Spot RFQ', l1: 'UN/LOCODE &amp; Cargo', l2: 'Set UTC Deadline', fill: '#EFF6FF' },
      { x: 235, y: 85, w: 185, h: 85, title: '2. Verified Bids', l1: 'Price + Transit Days', l2: 'Free-Time Terms', fill: '#F8FAFC' },
      { x: 450, y: 85, w: 185, h: 85, title: '3. Compare Cleanly', l1: 'Single Table View', l2: 'Check Nexus Trust', fill: '#FFFBEB', stroke: '#D97706' },
      { x: 665, y: 85, w: 170, h: 85, title: '4. Award &amp; Coordinate', l1: 'Direct /contacts Chat', l2: 'Zero Commission', fill: '#F0FDF4', stroke: '#059669' }
    ],
    [{ x1: 205, y1: 127, x2: 235, y2: 127 }, { x1: 420, y1: 127, x2: 450, y2: 127 }, { x1: 635, y1: 127, x2: 665, y2: 127 }]
  ],
  ['fig11_nexus_trust.svg', 'Nexus Counterparty Trust &amp; Credit Mitigation', 'Reducing Bad-Debt Exposure Before Extending 30-to-60-Day Freight Credit',
    [
      { x: 25, y: 85, w: 180, h: 85, title: '1. New Enquiry', l1: 'Shipper / Agent', l2: 'Requests Credit Terms', fill: '#FEF2F2', stroke: '#DC2626' },
      { x: 235, y: 85, w: 185, h: 85, title: '2. Check KYB &amp; Nexus', l1: 'Verified Corporate ID', l2: 'Peer Payment Reviews', fill: '#EFF6FF' },
      { x: 450, y: 85, w: 185, h: 85, title: '3. Governance Filter', l1: 'Anti-Self-Review', l2: 'Blacklist Checks', fill: '#FFFBEB', stroke: '#D97706' },
      { x: 665, y: 85, w: 170, h: 85, title: '4. Informed Decision', l1: 'Approve or Advance', l2: 'Protected Cash Flow', fill: '#F0FDF4', stroke: '#059669' }
    ],
    [{ x1: 205, y1: 127, x2: 235, y2: 127 }, { x1: 420, y1: 127, x2: 450, y2: 127 }, { x1: 635, y1: 127, x2: 665, y2: 127 }]
  ],
  ['fig12_website_funnel.svg', 'Website Showcase &amp; Trial Conversion Funnel', 'Clear Value Proposition -> Live Proof -> Friction-Free Trial or Demo',
    [
      { x: 25, y: 85, w: 180, h: 85, title: '1. Hero &amp; Problem', l1: '5-Second Clarity', l2: 'Quote Faster, Vet Risk', fill: '#EFF6FF' },
      { x: 235, y: 85, w: 185, h: 85, title: '2. Module Proof', l1: 'Rates, Auctions, Nexus', l2: 'Annotated Screens', fill: '#F8FAFC' },
      { x: 450, y: 85, w: 185, h: 85, title: '3. Segment Fit &amp; INR', l1: 'Forwarders &amp; NVOCCs', l2: 'Razorpay + NEFT UTR', fill: '#FFFBEB', stroke: '#D97706' },
      { x: 665, y: 85, w: 170, h: 85, title: '4. Clear CTA', l1: '₹0 30-Day Trial', l2: '15-Min Live Demo', fill: '#F0FDF4', stroke: '#059669' }
    ],
    [{ x1: 205, y1: 127, x2: 235, y2: 127 }, { x1: 420, y1: 127, x2: 450, y2: 127 }, { x1: 635, y1: 127, x2: 665, y2: 127 }]
  ],
  ['fig14_gtm_flywheel.svg', 'Multi-Channel Acquisition &amp; Network Flywheel', 'Outreach + Hiring Wedge + Corridor Content -> Compounding Network Liquidity',
    [
      { x: 25, y: 85, w: 180, h: 85, title: '1. Direct Outreach', l1: 'LinkedIn, Email &amp; WA', l2: 'Port-Hub Targeting', fill: '#EFF6FF' },
      { x: 235, y: 85, w: 185, h: 85, title: '2. Utility Wedges', l1: 'AI Rate Parser &amp; /jobs', l2: 'Instant Day-1 Value', fill: '#F8FAFC' },
      { x: 450, y: 85, w: 185, h: 85, title: '3. Network Liquidity', l1: 'More Rates &amp; Bids', l2: 'More Nexus Reviews', fill: '#FFFBEB', stroke: '#D97706' },
      { x: 665, y: 85, w: 170, h: 85, title: '4. Peer Referrals', l1: 'Verified /r/ Links', l2: 'Organic Growth', fill: '#F0FDF4', stroke: '#059669' }
    ],
    [{ x1: 205, y1: 127, x2: 235, y2: 127 }, { x1: 420, y1: 127, x2: 450, y2: 127 }, { x1: 635, y1: 127, x2: 665, y2: 127 }]
  ],
  ['fig15_onboarding_journey.svg', '30-Day Trial Activation &amp; Upgrade Milestones', 'Guiding New Signups from First OTP to Paid Retention',
    [
      { x: 25, y: 85, w: 180, h: 85, title: 'Day 1: Activation', l1: 'OTP + KYB Start', l2: 'Search 2 Port Pairs', fill: '#EFF6FF' },
      { x: 235, y: 85, w: 185, h: 85, title: 'Day 3-7: Habit', l1: 'Run AI Rate Parse', l2: 'Check 2 Nexus Profiles', fill: '#F8FAFC' },
      { x: 450, y: 85, w: 185, h: 85, title: 'Day 14: Value Proof', l1: 'Post/Bid 1 Auction', l2: 'Connect with Partners', fill: '#FFFBEB', stroke: '#D97706' },
      { x: 665, y: 85, w: 170, h: 85, title: 'Day 25-30: Upgrade', l1: '₹1,500 Pro / ₹3,000', l2: 'Razorpay or NEFT UTR', fill: '#F0FDF4', stroke: '#059669' }
    ],
    [{ x1: 205, y1: 127, x2: 235, y2: 127 }, { x1: 420, y1: 127, x2: 450, y2: 127 }, { x1: 635, y1: 127, x2: 665, y2: 127 }]
  ],
  ['fig17_security_rls.svg', 'Database-Level Row-Level Security &amp; Governance', 'Protecting Commercial Confidentiality &amp; Platform Integrity',
    [
      { x: 25, y: 85, w: 180, h: 85, title: '1. Identity Gate', l1: 'Supabase Auth + OTP', l2: 'Rate-Limited Login', fill: '#EFF6FF' },
      { x: 235, y: 85, w: 185, h: 85, title: '2. PostgreSQL RLS', l1: 'Tenant Row Isolation', l2: 'Bounded 50-Row Queries', fill: '#F8FAFC' },
      { x: 450, y: 85, w: 185, h: 85, title: '3. Privacy Controls', l1: 'UserPrivacySettings', l2: 'Scoped Auction Bids', fill: '#F0FDF4', stroke: '#059669' },
      { x: 665, y: 85, w: 170, h: 85, title: '4. Godfather Audit', l1: 'Signed Admin Sessions', l2: 'Immutable Audit Trail', fill: '#FEF2F2', stroke: '#DC2626' }
    ],
    [{ x1: 205, y1: 127, x2: 235, y2: 127 }, { x1: 420, y1: 127, x2: 450, y2: 127 }, { x1: 635, y1: 127, x2: 665, y2: 127 }]
  ],
  ['fig18_growth_roadmap.svg', '30-60-90 Day Commercial Launch Roadmap', 'Disciplined Execution from Initial Indian Hubs to NVOCC &amp; Regional Scale',
    [
      { x: 25, y: 85, w: 180, h: 85, title: 'Days 1-30: Foundation', l1: 'INNSA / INMUN CHAs', l2: 'First 25 Active Trials', fill: '#EFF6FF' },
      { x: 235, y: 85, w: 185, h: 85, title: 'Days 31-60: Liquidity', l1: 'NVOCC Bulk Sheets', l2: 'Live Auction Cadence', fill: '#F8FAFC' },
      { x: 450, y: 85, w: 185, h: 85, title: 'Days 61-90: Scale', l1: 'INMAA / INTKD / INCCU', l2: 'Pro &amp; Premium Renewals', fill: '#FFFBEB', stroke: '#D97706' },
      { x: 665, y: 85, w: 170, h: 85, title: 'Quarter 2+: Flywheel', l1: 'Referrals &amp; Case Studies', l2: 'Enterprise Pilots', fill: '#F0FDF4', stroke: '#059669' }
    ],
    [{ x1: 205, y1: 127, x2: 235, y2: 127 }, { x1: 420, y1: 127, x2: 450, y2: 127 }, { x1: 635, y1: 127, x2: 665, y2: 127 }]
  ]
];

for (const [file, title, sub, boxes, arrows] of specs) {
  fs.writeFileSync(path.join(outDir, file), makeSvg(title, sub, boxes, arrows), 'utf8');
}
console.log(`Generated ${specs.length} clean SVG diagrams in book/diagrams/`);
