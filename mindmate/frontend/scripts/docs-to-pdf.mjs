// Defense documents to PDF (task 5 of docs-progress-update).
// Usage: node scripts/docs-to-pdf.mjs [--shots <dir>] [--probe <file.md>] [--only <name-fragment>]
// One headless Chromium shell, one page, documents one after another, 15 minute
// overall timeout, browser closed on every exit path. Dev tool only; not imported by src/.
import { execSync } from "node:child_process";
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
process.env.PLAYWRIGHT_BROWSERS_PATH ??= "D:\\mm-dev\\ms-playwright";
import { marked } from "marked";
import { chromium } from "playwright";

const TIMEOUT_MS = 15 * 60 * 1000;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const docsDir = path.resolve(root, "..", "docs", "defense");
const outDir = path.join(docsDir, "pdf");
const tmpDir = "D:\\mm-dev\\tmp\\pdf";
const mermaidJs = path.join(root, "node_modules", "mermaid", "dist", "mermaid.min.js");
const fontDir = (pkg) => path.join(root, "node_modules", "@fontsource", pkg, "files");

const DOCS = [
  ["MindMate_AI_Complete_Defense_Guide", "Complete Defense Guide"],
  ["MindMate_AI_Viva_Preparation_Pack", "Viva Preparation Pack"],
  ["MindMate_AI_Viva_Question_Bank", "Viva Question Bank"],
  ["MindMate_AI_Architecture_Diagrams", "Architecture Diagrams"],
  ["MindMate_AI_Master_Technical_Documentation", "Master Technical Documentation"],
  ["MindMate_AI_Implementation_Roadmap", "Implementation Roadmap"],
];
const COMBINED = ["MindMate_AI_Defense_Documents_All", "MindMate AI Defense Documents"];

const args = process.argv.slice(2);
const argVal = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
const shotsDir = argVal("--shots");
const probe = argVal("--probe");
const only = argVal("--only");

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const commit = execSync("git rev-parse --short HEAD", { cwd: root }).toString().trim();
const exportDate = new Date().toISOString().slice(0, 10);

const font = (family, pkg, file, weight) =>
  `@font-face{font-family:'${family}';font-weight:${weight};font-style:normal;src:url('${pathToFileURL(path.join(fontDir(pkg), file)).href}') format('woff2');}`;
const fontCss = [
  font("Literata", "literata", "literata-latin-400-normal.woff2", 400),
  font("Literata", "literata", "literata-latin-600-normal.woff2", 600),
  font("Literata", "literata", "literata-latin-700-normal.woff2", 700),
  font("Atkinson", "atkinson-hyperlegible-next", "atkinson-hyperlegible-next-latin-400-normal.woff2", 400),
  font("Atkinson", "atkinson-hyperlegible-next", "atkinson-hyperlegible-next-latin-700-normal.woff2", 700),
].join("\n");

const css = `
${fontCss}
@page { size: A4; margin: 22mm 18mm 20mm 18mm; }
*{box-sizing:border-box}
body{font-family:'Atkinson',sans-serif;font-size:10.5pt;line-height:1.5;color:#1c1b1a;background:#fff;margin:0}
h1,h2,h3,h4{font-family:'Literata',serif;color:#1c1b1a;line-height:1.25;break-after:avoid}
h1{font-size:20pt;border-bottom:1.5px solid #555;padding-bottom:4px;margin-top:0}
h2{font-size:15pt;margin-top:1.4em}
h3{font-size:12.5pt}
h4{font-size:11pt}
a{color:#1c1b1a;text-decoration:underline}
p,li{orphans:3;widows:3}
table{border-collapse:collapse;width:100%;margin:10px 0;font-size:9.5pt;break-inside:auto}
thead{display:table-header-group}
tr{break-inside:avoid}
th,td{border:1px solid #666;padding:4px 6px;vertical-align:top;text-align:left;overflow-wrap:anywhere}
th{background:#eee}
code{font-family:Consolas,'Courier New',monospace;font-size:9pt;background:#f2f2f2;padding:0 2px;overflow-wrap:anywhere}
pre{font-family:Consolas,'Courier New',monospace;font-size:8.5pt;background:#f6f6f6;border:1px solid #bbb;padding:8px;white-space:pre-wrap;overflow-wrap:anywhere;break-inside:auto}
pre code{background:none;padding:0}
blockquote{border-left:3px solid #888;margin:8px 0;padding:2px 12px;color:#333}
img{max-width:100%;max-height:200mm;object-fit:contain;height:auto;display:block;margin:8px auto;break-inside:avoid}
.doc{break-before:page}
.doc:first-child{break-before:auto}
.cover{height:245mm;display:flex;flex-direction:column;justify-content:center;border-left:6px solid #333;padding-left:18mm;break-after:page}
.cover .brand{font-family:'Literata',serif;font-size:14pt;letter-spacing:.04em}
.cover h1{font-size:30pt;border:none;margin:16px 0}
.cover p{margin:4px 0;font-size:12pt}
.cover .meta{margin-top:30px;font-size:10.5pt}
.toc{break-after:page}
.toc h1{font-size:18pt}
.toc ul{list-style:none;padding-left:0;margin:0}
.toc li{margin:2px 0}
.toc li.l2{padding-left:16px;font-size:10pt}
.mermaid-box{break-inside:avoid;margin:10px 0;text-align:center}
.mermaid-box svg{max-width:100%;height:auto}
@page wide{size:A4 landscape;margin:22mm 14mm 20mm 14mm}
.mermaid-box.wide{page:wide;break-before:page;break-after:page}
.mermaid-box.wide svg{max-height:160mm;width:100%}
.mermaid-fail{border:1.5px solid #900;padding:8px;margin:10px 0;break-inside:avoid}
.mermaid-fail p{margin:0 0 6px;color:#900;font-weight:700}
`;

function slugger() {
  const seen = new Map();
  return (text) => {
    let s = text.toLowerCase().replace(/<[^>]+>/g, "").replace(/&[a-z#0-9]+;/g, "").replace(/[^\p{L}\p{N}\s-]/gu, "").trim().replace(/\s+/g, "-") || "section";
    const n = seen.get(s) ?? 0;
    seen.set(s, n + 1);
    return n ? `${s}-${n}` : s;
  };
}

function renderDoc(idx, name, title, srcDir, md) {
  const renderer = new marked.Renderer();
  renderer.code = ({ text, lang }) =>
    lang === "mermaid"
      ? `<div class="mermaid-src" data-src="${esc(text)}"></div>`
      : `<pre><code>${esc(text)}</code></pre>`;
  const html = marked.parse(md, { renderer, gfm: true });
  const slug = slugger();
  const toc = [];
  const withIds = html
    .replace(/<img([^>]*?)src="([^"]+)"/g, (m, pre, src) => {
      if (/^(https?:|data:|file:)/.test(src)) return m;
      return `<img${pre}src="${pathToFileURL(path.resolve(srcDir, decodeURI(src))).href}"`;
    })
    .replace(/<h([1-4])>([\s\S]*?)<\/h\1>/g, (m, lvl, inner) => {
      const id = `d${idx}-${slug(inner)}`;
      if (lvl <= 2) toc.push({ lvl: Number(lvl), id, text: inner.replace(/<[^>]+>/g, "") });
      return `<h${lvl} id="${id}">${inner}</h${lvl}>`;
    });
  const tocHtml = toc.map((t) => `<li class="l${t.lvl}"><a href="#${t.id}">${esc(t.text)}</a></li>`).join("\n");
  return `<section class="doc" data-name="${name}">
<div class="cover"><div class="brand">MindMate AI, Final Year Project, University of Haripur</div>
<h1>${esc(title)}</h1><p>Aleesha Iftikhar and Tooba Iqbal</p>
<p class="meta">Exported ${exportDate}<br>Commit ${commit}</p></div>
<nav class="toc"><h1>Contents</h1><ul>${tocHtml}</ul></nav>
<main>${withIds}</main></section>`;
}

const pageHtml = (docTitle, body) =>
  `<!doctype html><html><head><meta charset="utf-8"><title>${esc(docTitle)}</title><style>${css}</style></head><body>${body}</body></html>`;

const header = `<div style="font-family:Arial,sans-serif;font-size:8px;color:#444;width:100%;padding:0 18mm;"><span class="title"></span></div>`;
const footer = `<div style="font-family:Arial,sans-serif;font-size:8px;color:#444;width:100%;padding:0 18mm;text-align:right;">Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>`;

async function renderMermaid(page) {
  await page.addScriptTag({ path: mermaidJs });
  return page.evaluate(async () => {
    window.mermaid.initialize({ startOnLoad: false, theme: "neutral", securityLevel: "strict", fontFamily: "Atkinson, sans-serif" });
    const nodes = [...document.querySelectorAll(".mermaid-src")];
    const failed = [];
    let i = 0;
    for (const n of nodes) {
      const src = n.getAttribute("data-src");
      try {
        const { svg } = await window.mermaid.render(`mm-${i++}`, src);
        n.className = "mermaid-box";
        n.innerHTML = svg;
        const vb = n.querySelector('svg')?.viewBox?.baseVal;
        if (vb && vb.height && vb.width / vb.height > 1.8) n.classList.add('wide');
      } catch (e) {
        failed.push(String(e && e.message ? e.message : e).slice(0, 200));
        n.className = "mermaid-fail";
        const p = document.createElement("p");
        p.textContent = "Diagram could not be rendered; Mermaid source shown instead.";
        const pre = document.createElement("pre");
        pre.textContent = src;
        n.replaceChildren(p, pre);
        document.getElementById(`dmm-${i - 1}`)?.remove();
      }
    }
    await document.fonts.ready;
    return { total: nodes.length, failed };
  });
}

function pageCount(file) {
  const s = readFileSync(file).toString("latin1");
  return (s.match(/\/Type\s*\/Page(?![s\w])/g) ?? []).length;
}

async function build(page, outName, title, sections, shots) {
  mkdirSync(tmpDir, { recursive: true });
  const htmlFile = path.join(tmpDir, `${outName}.html`);
  writeFileSync(htmlFile, pageHtml(title, sections.join("\n")));
  await page.goto(pathToFileURL(htmlFile).href, { waitUntil: "load" });
  await page.emulateMedia({ media: "print" });
  const mm = await renderMermaid(page);
  await page.evaluate(() => Promise.all([...document.images].map((im) => im.complete ? 0 : new Promise((r) => { im.onload = im.onerror = r; }))));
  if (shots) {
    mkdirSync(shots, { recursive: true });
    const clipOf = async (sel, nth = 0) =>
      (await page.locator(sel).count()) > nth ? await page.locator(sel).nth(nth).boundingBox() : null;
    const cover = await clipOf(".cover");
    if (cover) await page.screenshot({ path: path.join(shots, `${outName}-cover.png`), fullPage: true, clip: { x: 0, y: cover.y + (await page.evaluate(() => scrollY)), width: 794, height: 1123 } });
    const toc = await clipOf(".toc");
    if (toc) await page.screenshot({ path: path.join(shots, `${outName}-toc.png`), fullPage: true, clip: { x: 0, y: toc.y + (await page.evaluate(() => scrollY)), width: 794, height: 1123 } });
    const box = await clipOf(".mermaid-box");
    if (box) await page.screenshot({ path: path.join(shots, `${outName}-mermaid.png`), fullPage: true, clip: { x: 0, y: Math.max(0, box.y - 150), width: 794, height: 1123 } });
    const img = await clipOf("main img");
    if (img) await page.screenshot({ path: path.join(shots, `${outName}-image.png`), fullPage: true, clip: { x: 0, y: Math.max(0, img.y - 150), width: 794, height: 1123 } });
  }
  const pdfPath = path.join(outDir, `${outName}.pdf`);
  mkdirSync(outDir, { recursive: true });
  await page.pdf({
    path: pdfPath, format: "A4", printBackground: true, preferCSSPageSize: true, displayHeaderFooter: true,
    headerTemplate: header, footerTemplate: footer,
    margin: { top: "22mm", bottom: "20mm", left: "18mm", right: "18mm" },
  });
  const pages = pageCount(pdfPath);
  const kb = (statSync(pdfPath).size / 1024).toFixed(0);
  console.log(`${outName}.pdf pages=${pages} size=${kb} KiB diagrams=${mm.total} failed=${mm.failed.length}`);
  for (const f of mm.failed) console.log(`  DIAGRAM FAILED: ${f}`);
}

async function main() {
  const browser = await chromium.launch();
  const timer = setTimeout(async () => {
    console.error("Overall timeout reached; closing browser.");
    await browser.close().catch(() => {});
    process.exit(2);
  }, TIMEOUT_MS);
  const onSignal = async () => { await browser.close().catch(() => {}); process.exit(130); };
  process.on("SIGINT", onSignal);
  process.on("SIGTERM", onSignal);
  try {
    const page = await browser.newPage({ viewport: { width: 794, height: 1123 } });
    if (probe) {
      const md = readFileSync(probe, "utf8");
      await build(page, "probe", "Probe", [renderDoc(0, "probe", "Probe", path.dirname(probe), md)], shotsDir);
      return;
    }
    const sections = [];
    for (const [i, [name, title]] of DOCS.entries()) {
      const md = readFileSync(path.join(docsDir, `${name}.md`), "utf8");
      sections.push(renderDoc(i, name, title, docsDir, md));
    }
    for (const [i, [name, title]] of DOCS.entries()) {
      if (only && !name.includes(only)) continue;
      await build(page, name, title, [sections[i]], i === 0 || name.includes("Architecture") ? shotsDir : undefined);
    }
    if (!only) await build(page, COMBINED[0], COMBINED[1], sections, undefined);
  } finally {
    clearTimeout(timer);
    await browser.close().catch(() => {});
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
