import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = process.cwd();
const chaptersDir = path.join(root, 'book', 'handbook', 'chapters');
const diagramsDir = path.join(root, 'book', 'diagrams');
const outDir = path.join(root, 'book', 'output');
fs.mkdirSync(chaptersDir, { recursive: true });
fs.mkdirSync(outDir, { recursive: true });

const partFiles = Array.from({ length: 10 }, (_, i) => `part${String(i + 1).padStart(2, '0')}.html`);
const partsHtml = partFiles
  .map(f => {
    const p = path.join(chaptersDir, f);
    return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '';
  })
  .join('\n');

// Extract TOC entries (Parts and Chapters)
const tocEntries = [];
const regex = /<(section class="part-cover" id="([^"]+)"|article class="chapter" id="([^"]+)")>[\s\S]*?<(?:div class="(part-label|chapter-num)">([^<]+)<\/div>\s*)?<h1[^>]*>([\s\S]*?)<\/h1>/g;
let m;
while ((m = regex.exec(partsHtml)) !== null) {
  const id = m[2] || m[3];
  const label = (m[5] || '').trim();
  const title = m[6].replace(/<[^>]+>/g, '').trim();
  const isPart = Boolean(m[2]);
  tocEntries.push({ id, label, title, isPart });
}

const figures = [];
const figRe = /<figcaption>([^<]+)<\/figcaption>/g;
while ((m = figRe.exec(partsHtml)) !== null) figures.push(m[1].trim());

const tocHtml = tocEntries
  .map(e =>
    e.isPart
      ? `<div class="toc-part"><a href="#${e.id}"><strong>${e.label}:</strong> ${e.title}</a></div>`
      : `<div class="toc-ch"><a href="#${e.id}">${e.label} — ${e.title}</a></div>`
  )
  .join('\n');

const figListHtml = figures.length
  ? figures.map((f, idx) => `<div class="toc-ch">${idx + 1}. ${f}</div>`).join('\n')
  : '<div class="toc-ch">Embedded diagrams indexed inline across Parts I–X.</div>';

const fullHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>FR8X Connect — Marketing &amp; Sales Handbook (Working Draft)</title>
<style>
  @page {
    size: A4;
    margin: 21mm 19mm 21mm 19mm;
    @top-left {
      content: "FR8X Connect · Marketing, Product Presentation & Sales Handbook";
      font-family: 'Calibri Light', Calibri, Arial, sans-serif;
      font-size: 9pt;
      color: #64748B;
    }
    @bottom-center {
      content: "Page " counter(page) " of " counter(pages);
      font-family: 'Calibri Light', Calibri, Arial, sans-serif;
      font-size: 9pt;
      color: #475569;
    }
  }
  @page :first {
    @top-left { content: ""; }
    @bottom-center { content: ""; }
  }
  * { box-sizing: border-box; }
  body {
    font-family: 'Calibri Light', Calibri, Carlito, 'Segoe UI', Arial, sans-serif;
    font-size: 11pt;
    font-weight: 300;
    line-height: 1.56;
    color: #1E293B;
    margin: 0;
    padding: 0;
  }
  .title-page {
    page-break-after: always;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    min-height: 245mm;
    padding: 18mm 12mm;
    border-left: 6px solid #0F4C81;
  }
  .title-kicker {
    font-size: 11pt;
    font-weight: 700;
    letter-spacing: 0.12em;
    color: #0F4C81;
    text-transform: uppercase;
  }
  .title-main {
    font-size: 27pt;
    font-weight: 700;
    color: #0F172A;
    line-height: 1.18;
    margin: 14pt 0 10pt;
  }
  .title-sub {
    font-size: 13.5pt;
    color: #334155;
    line-height: 1.45;
  }
  .title-meta {
    border-top: 1px solid #CBD5E1;
    padding-top: 12pt;
    font-size: 10.5pt;
    color: #475569;
  }
  .front-section {
    page-break-before: always;
  }
  .toc-part {
    margin: 10pt 0 3pt;
    font-size: 11pt;
    color: #0F4C81;
  }
  .toc-part a, .toc-ch a {
    text-decoration: none;
    color: inherit;
  }
  .toc-ch {
    margin: 2pt 0 2pt 14pt;
    font-size: 10pt;
    color: #334155;
    line-height: 1.38;
  }
  .part-cover {
    page-break-before: always;
    padding: 28mm 10mm 14mm;
    border-top: 4px solid #0F4C81;
    background: #F8FAFC;
    margin-bottom: 14pt;
  }
  .part-label {
    font-size: 11pt;
    font-weight: 700;
    letter-spacing: 0.14em;
    color: #0F4C81;
    text-transform: uppercase;
  }
  .part-title {
    font-size: 22pt;
    font-weight: 700;
    color: #0F172A;
    margin: 8pt 0;
    line-height: 1.25;
  }
  .part-lead {
    font-size: 11.5pt;
    color: #475569;
    line-height: 1.5;
  }
  .chapter {
    page-break-before: auto;
    margin-top: 18pt;
  }
  .chapter-num {
    font-size: 10pt;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #0F4C81;
    margin-bottom: 3pt;
  }
  h1 {
    font-size: 17.5pt;
    font-weight: 700;
    color: #0F172A;
    margin: 0 0 10pt;
    line-height: 1.24;
    border-bottom: 1.5px solid #E2E8F0;
    padding-bottom: 5pt;
  }
  h2 {
    font-size: 12.5pt;
    font-weight: 700;
    color: #0F4C81;
    margin: 13pt 0 5pt;
    break-after: avoid;
  }
  h3 {
    font-size: 11pt;
    font-weight: 700;
    color: #1E293B;
    margin: 9pt 0 4pt;
    break-after: avoid;
  }
  p {
    margin: 0 0 8pt;
    text-align: justify;
  }
  ul, ol {
    margin: 0 0 9pt 18pt;
    padding: 0;
  }
  li { margin-bottom: 3.5pt; }
  code {
    font-family: Consolas, 'Courier New', monospace;
    font-size: 9.5pt;
    background: #F1F5F9;
    padding: 1pt 3pt;
    border-radius: 3pt;
    color: #0F4C81;
  }
  blockquote {
    margin: 8pt 0;
    padding: 9pt 12pt;
    background: #F8FAFC;
    border-left: 3px solid #0F4C81;
    font-size: 10.5pt;
    color: #1E293B;
    break-inside: avoid;
  }
  .callout {
    margin: 8pt 0;
    padding: 8pt 11pt;
    background: #EFF6FF;
    border: 1px solid #BFDBFE;
    border-radius: 4pt;
    font-size: 10.5pt;
    color: #1E3A8A;
    break-inside: avoid;
  }
  .callout-warn {
    background: #FEF2F2;
    border-color: #FECACA;
    color: #991B1B;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    margin: 9pt 0;
    font-size: 10pt;
  }
  th, td {
    border: 1px solid #CBD5E1;
    padding: 5pt 7pt;
    text-align: left;
    vertical-align: top;
  }
  th {
    background: #F1F5F9;
    font-weight: 700;
    color: #0F172A;
  }
  figure {
    margin: 12pt 0;
    text-align: center;
    break-inside: avoid;
  }
  figure img {
    max-width: 100%;
    max-height: 155mm;
    height: auto;
    border: 1px solid #E2E8F0;
    border-radius: 4pt;
    padding: 4pt;
    background: #FFFFFF;
  }
  figcaption {
    font-size: 9.5pt;
    color: #475569;
    margin-top: 4pt;
    font-style: italic;
  }
</style>
</head>
<body>

<div class="title-page">
  <div>
    <div class="title-kicker">FR8X Connect · Founder &amp; Commercial Reference · Working Draft</div>
    <div class="title-main">Marketing, Product Presentation, Benefits &amp; Sales Handbook</div>
    <div class="title-sub">A source-review-based guide to explaining, demonstrating and positioning FR8X Connect (<code>https://con.fr8x.in</code>) for freight forwarders, NVOCCs and maritime trade businesses. Production behavior and commercial terms require confirmation.</div>
  </div>
  <div class="title-meta">
    <p><strong>Parts I–X:</strong> Product Audit · Feature-to-Benefit Translation · 5 Buyer Categories · B2B Marketing Language · Website &amp; Demo Showcase · Outreach Channels · Sales Scripts · Objection Encyclopaedia · Copywriting Library · Daily Commercial Playbook</p>
    <p><strong>Edition:</strong> Working draft · 152-page PDF · 3 December 2026 &nbsp;|&nbsp; <strong>Typography:</strong> Calibri Light · 11 pt body · A4</p>
  </div>
</div>

<section class="front-section">
  <div class="chapter-num">Front Matter</div>
  <h1>Copyright &amp; How to Use This Handbook</h1>
  <p>This founder reference manual was prepared from a targeted review of the FR8X Connect source tree, selected routes, UI modules, and database helpers available on 3 December 2026. It is not an exhaustive code audit, production configuration review, or end-to-end verification of the deployed application. Treat each capability as a source-code observation and confirm its live availability in the current environment before selling it.</p>
  <p><strong>Strict Honesty &amp; Credibility Standard:</strong> The manual flags features that need production verification and distinguishes application code from operational readiness. Billing terms, security posture, integrations, service levels, customer data migration, and live behavior require confirmation before external use. Do not claim capabilities that have not been checked.</p>
  <p><strong>Competitive research:</strong> Public product pages were reviewed for communication techniques only, not as evidence about FR8X Connect: <a href="https://www.freightos.com/forwarders/">Freightos for forwarders</a>, <a href="https://gofreight.com/product/workflow-automation/">GoFreight workflow automation</a>, <a href="https://gofreight.com/product/shipment-tracking-operations/">GoFreight operations</a>, and <a href="https://www.cargowise.com/solutions/cargowise-forwarding/">CargoWise forwarding</a>. No superiority claims are made.</p>
  <p><strong>How to Navigate This Book:</strong> Read Part I and Part II first to master what you are selling in plain business language. Use Part III before approaching a specific company size or NVOCC. Keep Part IV open when writing proposals or emails. Use Part VII and Part VIII as live desk references before calls, demos, and objection follow-ups.</p>
</section>

<section class="front-section">
  <div class="chapter-num">Navigation</div>
  <h1>Table of Contents</h1>
  ${tocHtml}
</section>

<section class="front-section">
  <div class="chapter-num">Visual Index</div>
  <h1>List of Diagrams &amp; Frameworks</h1>
  ${figListHtml}
</section>

${partsHtml}

</body>
</html>`;

// Inline SVGs cleanly or resolve relative ../diagrams/ paths from book/output/
const resolvedHtml = fullHtml.replace(/src="\.\.\/\.\.\/diagrams\/([^"]+)"/g, (_, file) => {
  const fullSvgPath = path.join(diagramsDir, file).replace(/\\/g, '/');
  return `src="file:///${fullSvgPath}"`;
});

const htmlPath = path.join(outDir, 'FR8X_Connect_Marketing_Sales_Handbook.html');
const pdfPath = path.join(outDir, 'FR8X_Connect_Marketing_Sales_Handbook.pdf');
fs.writeFileSync(htmlPath, resolvedHtml, 'utf8');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
execFileSync(chromePath, [
  '--headless=new',
  '--disable-gpu',
  '--no-sandbox',
  `--print-to-pdf=${pdfPath}`,
  '--print-to-pdf-no-header',
  `file:///${htmlPath.replace(/\\/g, '/')}`
], { stdio: 'inherit' });

const pdfBuf = fs.readFileSync(pdfPath);
const pdfStr = pdfBuf.toString('latin1');
const pages = (pdfStr.match(/\/Type\s*\/Page\b/g) || []).length;
console.log(`Handbook PDF generated: ${pdfPath}`);
console.log(`PDF size: ${(pdfBuf.length / 1024).toFixed(1)} KB`);
console.log(`Rendered PDF page count: ${pages}`);
