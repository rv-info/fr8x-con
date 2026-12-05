import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';

const root = process.cwd();
const chaptersDir = path.join(root, 'book', 'handbook', 'chapters');
const diagramsDir = path.join(root, 'book', 'diagrams');
const outDir = path.join(root, 'book', 'output');
const epubWorkDir = path.join(outDir, '_handbook_epub_build');
const epubPath = path.join(outDir, 'FR8X_Connect_Marketing_Sales_Handbook.epub');

fs.rmSync(epubWorkDir, { recursive: true, force: true });
fs.mkdirSync(path.join(epubWorkDir, 'META-INF'), { recursive: true });
fs.mkdirSync(path.join(epubWorkDir, 'OEBPS', 'diagrams'), { recursive: true });

// 1. mimetype (exact 20 bytes, stored uncompressed)
fs.writeFileSync(path.join(epubWorkDir, 'mimetype'), 'application/epub+zip', 'ascii');

// 2. META-INF/container.xml
fs.writeFileSync(
  path.join(epubWorkDir, 'META-INF', 'container.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`,
  'utf8'
);

// 3. OEBPS/styles.css (Calibri Light 11pt)
fs.writeFileSync(
  path.join(epubWorkDir, 'OEBPS', 'styles.css'),
  `body {
  font-family: 'Calibri Light', Calibri, Carlito, 'Segoe UI', Arial, sans-serif;
  font-size: 11pt;
  font-weight: 300;
  line-height: 1.56;
  color: #1E293B;
  margin: 1.2em;
}
.title-page { padding: 2em 1em; border-left: 5px solid #0F4C81; }
.title-kicker { font-size: 11pt; font-weight: 700; color: #0F4C81; text-transform: uppercase; letter-spacing: 0.1em; }
.title-main { font-size: 24pt; font-weight: 700; color: #0F172A; margin: 0.5em 0; line-height: 1.2; }
.title-sub { font-size: 13pt; color: #334155; }
.part-cover { padding: 1.5em 1em; border-top: 4px solid #0F4C81; background: #F8FAFC; margin-bottom: 1.5em; page-break-before: always; }
.part-label { font-size: 10.5pt; font-weight: 700; color: #0F4C81; text-transform: uppercase; }
.part-title { font-size: 20pt; font-weight: 700; color: #0F172A; margin: 0.3em 0; }
.chapter { page-break-before: always; margin-top: 1em; }
.chapter-num { font-size: 10pt; font-weight: 700; color: #0F4C81; text-transform: uppercase; }
h1 { font-size: 17pt; font-weight: 700; color: #0F172A; border-bottom: 1px solid #CBD5E1; padding-bottom: 0.25em; }
h2 { font-size: 12.5pt; font-weight: 700; color: #0F4C81; margin-top: 1.1em; }
h3 { font-size: 11pt; font-weight: 700; color: #1E293B; margin-top: 0.9em; }
p { margin: 0 0 0.7em; }
table { width: 100%; border-collapse: collapse; margin: 0.9em 0; font-size: 10pt; }
th, td { border: 1px solid #CBD5E1; padding: 5px 7px; text-align: left; vertical-align: top; }
th { background: #F1F5F9; font-weight: 700; color: #0F172A; }
code { font-family: Consolas, 'Courier New', monospace; font-size: 9.5pt; background: #F1F5F9; padding: 1px 4px; color: #0F4C81; }
blockquote, .callout { margin: 0.8em 0; padding: 0.7em 1em; background: #EFF6FF; border-left: 3px solid #0F4C81; }
figure { margin: 1em 0; text-align: center; }
figure img { max-width: 100%; height: auto; }
figcaption { font-size: 9.5pt; color: #475569; margin-top: 0.4em; }
`,
  'utf8'
);

// 4. Copy & XML-sanitize SVG diagrams
const svgFiles = fs.readdirSync(diagramsDir).filter(f => f.endsWith('.svg')).sort();
for (const svg of svgFiles) {
  let svgText = fs.readFileSync(path.join(diagramsDir, svg), 'utf8');
  svgText = svgText
    .replace(/&(?!(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/g, '&amp;')
    .replace(/<(?=\d|\s)/g, '&lt;');
  fs.writeFileSync(path.join(epubWorkDir, 'OEBPS', 'diagrams', svg), svgText, 'utf8');
}

const htmlEntities = {
  nbsp: '&#160;', mdash: '—', ndash: '–', rarr: '→', larr: '←', harr: '↔',
  le: '≤', ge: '≥', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“',
  bull: '•', middot: '·', times: '×', divide: '÷', plusmn: '±',
  copy: '©', reg: '®', trade: '™', hellip: '…', check: '✓', cross: '✗',
  sect: '§', para: '¶', deg: '°', euro: '€', pound: '£', yen: '¥'
};

function toXhtmlBody(rawHtml) {
  return rawHtml
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\.\.\/\.\.\/diagrams\//g, 'diagrams/')
    .replace(/<br\s*>/gi, '<br/>')
    .replace(/<hr\s*>/gi, '<hr/>')
    .replace(/<img([^>]*?)(?<!\/)>/gi, '<img$1/>')
    .replace(/&([a-zA-Z]+);/g, (full, name) => {
      if (name === 'amp' || name === 'lt' || name === 'gt' || name === 'quot' || name === 'apos') return full;
      return htmlEntities[name] ?? full;
    })
    .replace(/&(?!(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/g, '&amp;');
}

function wrapXhtml(title, bodyHtml) {
  const safeTitle = title.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="en" lang="en">
<head>
  <meta charset="UTF-8"/>
  <title>${safeTitle}</title>
  <link rel="stylesheet" type="text/css" href="styles.css"/>
</head>
<body>
${bodyHtml}
</body>
</html>`;
}

// 5. Title Page
fs.writeFileSync(
  path.join(epubWorkDir, 'OEBPS', 'title.xhtml'),
  wrapXhtml(
    'FR8X Connect — Marketing & Sales Handbook (Working Draft)',
    `<div class="title-page">
  <div class="title-kicker">FR8X Connect · Founder &amp; Commercial Reference · Working Draft</div>
  <div class="title-main">Marketing, Product Presentation, Benefits &amp; Sales Handbook</div>
  <div class="title-sub">A source-review-based guide to explaining, demonstrating and positioning FR8X Connect for freight businesses. Production behavior and commercial terms require confirmation.</div>
  <p style="margin-top:2em;"><strong>Typography Standard:</strong> Calibri Light · 11 pt · EPUB 3.0 Edition · Copyright © 2026 FR8X Connect</p>
</div>`
  ),
  'utf8'
);

// 6. Convert Part 01..10 into XHTML & collect TOC entries
const partFiles = Array.from({ length: 10 }, (_, i) => `part${String(i + 1).padStart(2, '0')}.html`);
const navLinks = [];
const ncxPoints = [];
let playOrder = 1;

for (let i = 0; i < partFiles.length; i++) {
  const partHtml = fs.readFileSync(path.join(chaptersDir, partFiles[i]), 'utf8');
  const xhtmlFile = `part${String(i + 1).padStart(2, '0')}.xhtml`;

  const partMatch = partHtml.match(/<section class="part-cover" id="([^"]+)">[\s\S]*?<div class="part-label">([^<]+)<\/div>[\s\S]*?<h1[^>]*>([\s\S]*?)<\/h1>/);
  const partId = partMatch ? partMatch[1] : `part-${i + 1}`;
  const partLabel = partMatch ? partMatch[2].trim() : `Part ${i + 1}`;
  const partTitle = partMatch ? partMatch[3].replace(/<[^>]+>/g, '').trim() : `Part ${i + 1}`;

  const chRegex = /<article class="chapter" id="([^"]+)">[\s\S]*?<div class="chapter-num">([^<]+)<\/div>\s*<h1[^>]*>([\s\S]*?)<\/h1>/g;
  const chItems = [];
  let cm;
  while ((cm = chRegex.exec(partHtml)) !== null) {
    chItems.push({
      id: cm[1],
      num: cm[2].trim(),
      title: cm[3].replace(/<[^>]+>/g, '').trim()
    });
  }

  navLinks.push({
    href: `${xhtmlFile}#${partId}`,
    label: `${partLabel}: ${partTitle}`,
    children: chItems.map(c => ({ href: `${xhtmlFile}#${c.id}`, label: `${c.num} — ${c.title}` }))
  });

  ncxPoints.push({
    id: `navPoint-${playOrder}`,
    order: playOrder++,
    label: `${partLabel}: ${partTitle}`,
    src: `${xhtmlFile}#${partId}`,
    children: chItems.map(c => ({
      id: `navPoint-${playOrder}`,
      order: playOrder++,
      label: `${c.num} — ${c.title}`,
      src: `${xhtmlFile}#${c.id}`
    }))
  });

  fs.writeFileSync(
    path.join(epubWorkDir, 'OEBPS', xhtmlFile),
    wrapXhtml(`${partLabel}: ${partTitle}`, toXhtmlBody(partHtml)),
    'utf8'
  );
}

function escXml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// 7. OEBPS/nav.xhtml
const navOl = navLinks
  .map(p => {
    const sub = p.children.length
      ? `\n      <ol>\n${p.children.map(c => `        <li><a href="${escXml(c.href)}">${escXml(c.label)}</a></li>`).join('\n')}\n      </ol>`
      : '';
    return `    <li><a href="${escXml(p.href)}">${escXml(p.label)}</a>${sub}</li>`;
  })
  .join('\n');

fs.writeFileSync(
  path.join(epubWorkDir, 'OEBPS', 'nav.xhtml'),
  `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="en" lang="en">
<head>
  <meta charset="UTF-8"/>
  <title>Table of Contents</title>
  <link rel="stylesheet" type="text/css" href="styles.css"/>
</head>
<body>
  <nav epub:type="toc" id="toc">
    <h1>Table of Contents</h1>
    <ol>
${navOl}
    </ol>
  </nav>
</body>
</html>`,
  'utf8'
);

// 8. OEBPS/toc.ncx
const ncxNavMap = ncxPoints
  .map(p => {
    const chXml = p.children
      .map(
        c => `      <navPoint id="${c.id}" playOrder="${c.order}">
        <navLabel><text>${escXml(c.label)}</text></navLabel>
        <content src="${escXml(c.src)}"/>
      </navPoint>`
      )
      .join('\n');
    return `    <navPoint id="${p.id}" playOrder="${p.order}">
      <navLabel><text>${escXml(p.label)}</text></navLabel>
      <content src="${escXml(p.src)}"/>
${chXml}
    </navPoint>`;
  })
  .join('\n');

fs.writeFileSync(
  path.join(epubWorkDir, 'OEBPS', 'toc.ncx'),
  `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="urn:uuid:fr8x-connect-handbook-2026"/>
    <meta name="dtb:depth" content="2"/>
    <meta name="dtb:totalPageCount" content="0"/>
    <meta name="dtb:maxPageNumber" content="0"/>
  </head>
  <docTitle><text>FR8X Connect — Marketing, Product Presentation &amp; Sales Handbook</text></docTitle>
  <navMap>
${ncxNavMap}
  </navMap>
</ncx>`,
  'utf8'
);

// 9. OEBPS/content.opf
const manifestItems = [
  `<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>`,
  `<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>`,
  `<item id="css" href="styles.css" media-type="text/css"/>`,
  `<item id="title" href="title.xhtml" media-type="application/xhtml+xml"/>`,
  ...partFiles.map((_, i) => `<item id="part${String(i + 1).padStart(2, '0')}" href="part${String(i + 1).padStart(2, '0')}.xhtml" media-type="application/xhtml+xml"/>`),
  ...svgFiles.map((f, i) => `<item id="svg${i + 1}" href="diagrams/${escXml(f)}" media-type="image/svg+xml"/>`)
].join('\n    ');

const spineItems = [
  `<itemref idref="title"/>`,
  `<itemref idref="nav"/>`,
  ...partFiles.map((_, i) => `<itemref idref="part${String(i + 1).padStart(2, '0')}"/>`)
].join('\n    ');

fs.writeFileSync(
  path.join(epubWorkDir, 'OEBPS', 'content.opf'),
  `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="BookId" xml:lang="en">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="BookId">urn:uuid:fr8x-connect-handbook-2026</dc:identifier>
    <dc:title>FR8X Connect — Marketing &amp; Sales Handbook (Working Draft)</dc:title>
    <dc:creator>FR8X Connect</dc:creator>
    <dc:language>en</dc:language>
    <meta property="dcterms:modified">2026-12-03T09:50:00Z</meta>
  </metadata>
  <manifest>
    ${manifestItems}
  </manifest>
  <spine toc="ncx">
    ${spineItems}
  </spine>
</package>`,
  'utf8'
);

// 10. Package EPUB natively in Node.js (mimetype first & uncompressed STORE)
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function collectFiles(dir, base = dir) {
  let out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out = out.concat(collectFiles(full, base));
    else out.push({ full, rel: path.relative(base, full).replace(/\\/g, '/') });
  }
  return out;
}

const allEntries = collectFiles(epubWorkDir).filter(e => e.rel !== 'mimetype');
allEntries.unshift({ full: path.join(epubWorkDir, 'mimetype'), rel: 'mimetype', store: true });

const localParts = [];
const centralParts = [];
let offset = 0;

for (const item of allEntries) {
  const raw = fs.readFileSync(item.full);
  const nameBuf = Buffer.from(item.rel, 'utf8');
  const crc = crc32(raw);
  const method = item.store ? 0 : 8;
  const payload = item.store ? raw : zlib.deflateRawSync(raw);

  const lfh = Buffer.alloc(30);
  lfh.writeUInt32LE(0x04034b50, 0);
  lfh.writeUInt16LE(20, 4);
  lfh.writeUInt16LE(0x0800, 6);
  lfh.writeUInt16LE(method, 8);
  lfh.writeUInt16LE(0, 10);
  lfh.writeUInt16LE(0, 12);
  lfh.writeUInt32LE(crc, 14);
  lfh.writeUInt32LE(payload.length, 18);
  lfh.writeUInt32LE(raw.length, 22);
  lfh.writeUInt16LE(nameBuf.length, 26);
  lfh.writeUInt16LE(0, 28);
  localParts.push(lfh, nameBuf, payload);

  const cdh = Buffer.alloc(46);
  cdh.writeUInt32LE(0x02014b50, 0);
  cdh.writeUInt16LE(20, 4);
  cdh.writeUInt16LE(20, 6);
  cdh.writeUInt16LE(0x0800, 8);
  cdh.writeUInt16LE(method, 10);
  cdh.writeUInt16LE(0, 12);
  cdh.writeUInt16LE(0, 14);
  cdh.writeUInt32LE(crc, 16);
  cdh.writeUInt32LE(payload.length, 20);
  cdh.writeUInt32LE(raw.length, 24);
  cdh.writeUInt16LE(nameBuf.length, 28);
  cdh.writeUInt16LE(0, 30);
  cdh.writeUInt16LE(0, 32);
  cdh.writeUInt16LE(0, 34);
  cdh.writeUInt16LE(0, 36);
  cdh.writeUInt32LE(0, 38);
  cdh.writeUInt32LE(offset, 42);
  centralParts.push(cdh, nameBuf);
  offset += lfh.length + nameBuf.length + payload.length;
}

const centralBuf = Buffer.concat(centralParts);
const eocd = Buffer.alloc(22);
eocd.writeUInt32LE(0x06054b50, 0);
eocd.writeUInt16LE(0, 4);
eocd.writeUInt16LE(0, 6);
eocd.writeUInt16LE(allEntries.length, 8);
eocd.writeUInt16LE(allEntries.length, 10);
eocd.writeUInt32LE(centralBuf.length, 12);
eocd.writeUInt32LE(offset, 16);
eocd.writeUInt16LE(0, 20);

if (fs.existsSync(epubPath)) fs.unlinkSync(epubPath);
fs.writeFileSync(epubPath, Buffer.concat([...localParts, centralBuf, eocd]));

// 11. Validate EPUB structure & XML well-formedness
const psScript = `
Add-Type -AssemblyName System.IO.Compression.FileSystem
$epub = '${epubPath.replace(/'/g, "''")}'
$zip = [System.IO.Compression.ZipFile]::OpenRead($epub)
try {
  $entries = $zip.Entries
  if ($entries[0].FullName -ne 'mimetype') { throw "First ZIP entry must be mimetype, got $($entries[0].FullName)" }
  if ($entries[0].CompressedLength -ne $entries[0].Length) { throw "mimetype must be stored uncompressed" }
  $xmlCount = 0
  foreach ($e in $entries) {
    if ($e.FullName -match '\\.(xml|opf|ncx|xhtml|svg)$') {
      $sr = New-Object System.IO.StreamReader($e.Open())
      $txt = $sr.ReadToEnd()
      $sr.Close()
      $doc = New-Object System.Xml.XmlDocument
      $doc.XmlResolver = $null
      try {
        $doc.LoadXml($txt)
      } catch {
        throw "XML parse failed in $($e.FullName): $($_.Exception.Message)"
      }
      $xmlCount++
    }
  }
  $kb = [math]::Round((Get-Item $epub).Length / 1024, 1)
  Write-Host "Handbook EPUB validated: $epub ($kb KB, $($entries.Count) entries, $xmlCount XML/XHTML/SVG files parsed cleanly)"
} finally {
  $zip.Dispose()
}
`;

execFileSync('powershell', ['-NoProfile', '-Command', psScript], { stdio: 'inherit' });
fs.rmSync(epubWorkDir, { recursive: true, force: true });
