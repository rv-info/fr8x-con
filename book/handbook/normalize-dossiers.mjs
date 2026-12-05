import fs from 'node:fs';
import path from 'node:path';

const file = path.join(process.cwd(), 'book', 'handbook', 'chapters', 'part02.html');
let html = fs.readFileSync(file, 'utf8');

const esc = value => value.replaceAll('&amp;', '&').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const strip = value => value.replace(/<[^>]+>/g, '').replaceAll('&amp;', '&').replaceAll('&quot;', '"').trim();
const articles = [...html.matchAll(/<article class="chapter" id="([^"]+)">([\s\S]*?)<\/article>/g)];
for (const match of articles.reverse()) {
  const [, id, body] = match;
  if (id === 'p2-intro') continue;
  const title = strip(body.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? 'FR8X Connect feature');
  const operation = strip(body.match(/<tr><td><strong>B\. Operational Explanation<\/strong><\/td><td>([\s\S]*?)<\/td><\/tr>/)?.[1] ?? 'a freight forwarding workflow');
  const benefit = strip(body.match(/<tr><td><strong>D\. Practical Benefits<\/strong><\/td><td>([\s\S]*?)<\/td><\/tr>/)?.[1] ?? 'an organized workflow for the task');
  const route = title.match(/`([^`]+)`/)?.[1] ?? 'relevant workspace screen';
  const cleanTitle = title.replace(/\s*\(`[^`]+`\)/g, '');
  const normalize = value => value.replace(/\.$/, '').replace(/\s+/g, ' ').trim();
  const op = normalize(operation);
  const publicRoute = route.startsWith('/api/') ? 'the corresponding workspace screen' : `<code>${esc(route)}</code>`;
  const operationText = esc(op.charAt(0).toLowerCase() + op.slice(1));
  const replacement = `  <h2>Three Communication Lengths (Ready to Adapt)</h2>\n  <ul>\n    <li><strong>Short Version:</strong> ${esc(cleanTitle)} is relevant to freight teams handling ${operationText}. Confirm live access and account eligibility before presenting it.</li>\n    <li><strong>Medium Version:</strong> ${esc(cleanTitle)} supports work related to ${operationText}. In a demonstration, use a realistic example and show the user’s actual steps. Ask the prospect whether the workflow fits its operation; measure any claimed time or commercial benefit in that company’s own pilot.</li>\n    <li><strong>Extended Version:</strong> Freight teams handling ${operationText} can evaluate ${esc(cleanTitle)} as one part of that workflow. Open ${publicRoute}, show what the user enters and what the application displays, and explain the checks that remain with the user. Confirm account permissions, plan availability, data visibility, and current production behavior before describing it as available. Treat possible efficiency or commercial value as a hypothesis to measure against the prospect’s baseline; do not promise savings, additional revenue, or risk prevention.</li>\n  </ul>`;
  const updated = match[0].replace(/  <h2>Three Communication Lengths[\s\S]*?<\/ul>/, replacement);
  html = html.replace(match[0], updated);
}

// Replace unsupported claims in the dossier tables with wording a source review can substantiate.
const replacements = new Map([
  ['AI Rate Sheet Parser', 'Natural-Language Rate Text Parser'],
  ['AI Rate Text Parser', 'Natural-Language Rate Text Parser'],
  ['("AI Rate Sheet Parser")', '("Natural-Language Rate Text Parser")'],
  ['quotes shippers 3x faster', 'organizes rate information for review'],
  ['in seconds—zero manual re-keying required.', 'with a user review step before use.'],
  ['in seconds—zero manual data entry required.', 'with a user review step before use.'],
  ['in seconds with confidence warnings for ambiguous fields.', 'for review; users should check extracted fields before use.'],
  ['in under a minute with confidence warnings for ambiguous fields.', 'for review; users should check extracted fields before use.'],
  ['In the 18 chapters that follow, every verified capability of FR8X Connect is broken down across 10 practical dimensions (A through J) plus three ready-to-use speaking/writing lengths:', 'The feature dossiers below connect code-observed functionality to possible operational use, with three communication examples:'],
  ['<th>Verified Application &amp; Freight Forwarding Translation</th>', '<th>Code Observation &amp; Potential Freight Forwarding Use (Verify Live)</th>'],
  ['lessen bad debts', 'support careful internal review'],
  ['fewer bad debts', 'more organized commercial workflows'],
  ['in seconds', 'in a user-reviewed workflow'],
  ['High-velocity', 'Searchable'],
  ['Eliminate quoting delays', 'Organize rate information for review'],
  ['instantly increases booking win rates', 'may support quote preparation; outcomes should be measured'],
  ['directly improves gross margin per TEU', 'may support comparison; margin outcomes should be measured'],
  ['protects working capital', 'may provide additional context for internal review'],
  ['Staff waste 20–45 minutes digging through WhatsApp chats and outdated Excel tabs to quote a single lane.', 'Teams may need to consult several files or conversations; whether this reduces search time depends on their workflow and data quality.'],
  ['Faster quote turnaround directly increases booking win rates—first credible quote often wins the shipment.', 'A more organized rate lookup may support quote preparation; booking conversion depends on many factors and must be measured by the company.'],
  ['A single defaulting shipper or overseas agent can wipe out 6 months of forwarding profit.', 'Unpaid receivables can affect cash flow; the scale of exposure varies by company and transaction.'],
  ['Gives your team real peer feedback before approving 30-to-60-day credit terms or releasing Original B/Ls.', 'Can display member-submitted information for consideration; it is not a credit decision or substitute for due diligence.'],
  ['Reduces payment-risk write-offs and protects working capital—especially critical for small and growing forwarders.', 'May provide additional context for internal review; it does not verify creditworthiness or prevent loss.'],
  ['Increases response rates on connection requests and win rates in Reverse Auctions.', 'Displays a verification status where available; commercial outcomes depend on the customer and market.'],
  ['Small forwarders lose EXW/DAP/DDP business because they lack reliable partners in destination ports.', 'Some forwarders seek destination contacts to support EXW, DAP, or DDP service requests; directory entries require independent assessment.'],
  ['Expands the geographic services you can offer clients without opening expensive branch offices.', 'May help a company identify listed operators to contact; it does not establish a partner relationship or replace local due diligence.'],
  ['Keeps your commercial conversations organized inside your company’s FR8X workspace.', 'Provides messaging functionality; confirm retention, account access, and organization-wide availability before promising a durable company record.'],
  ['Preserves institutional memory and speeds up back-and-forth clarifications during active quotes.', 'Potential continuity benefits depend on message retention, account administration, and staff practices.'],
  ['Signals immediately to shippers and overseas partners that your company is legally registered and listed.', 'A platform verification indicator should be described only according to the documents reviewed and the scope of the current verification process.'],
  ['Q: How long does KYB verification take? A: Once you submit valid GSTIN/IEC details, Godfather compliance reviews it promptly.', 'Q: How long does review take? A: Confirm the current review queue and service target with the administrator; no turnaround time is promised here.'],
  ['Q: What stops a competitor from posting fake bad reviews? A: Self-reviewing is blocked, accounts are OTP/KYB verified, and Godfather moderation filters abuse.', 'Q: How are reviews handled? A: Reviews are member-submitted and moderation controls should be demonstrated. Do not describe them as independently verified credit data.'],
  ['Q: Can competitors see our private buy rates? A: No—Row-Level Security ensures you only publish the market/sell rates you choose to share.', 'Q: Who can see a rate? A: Explain the current visibility controls and verify access with separate test accounts before making a privacy claim.'],
]);
for (const [from, to] of replacements) html = html.replaceAll(from, to);

fs.writeFileSync(file, html, 'utf8');
console.log(`Normalized ${articles.length - 1} feature benefit dossiers in ${file}`);
