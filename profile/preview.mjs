import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CARDS_DIR = path.join(__dirname, 'cards');
const CONFIG_PATH = path.join(__dirname, 'config.json');

export async function validateAllSvgs() {
  const files = (await fs.readdir(CARDS_DIR)).filter((f) => f.endsWith('.svg')).sort();
  if (files.length === 0) {
    throw new Error('No SVG files found in profile/cards/. Run node profile/render.mjs first.');
  }

  for (const file of files) {
    const fullPath = path.join(CARDS_DIR, file);
    const content = await fs.readFile(fullPath, 'utf8');

    if (!content.startsWith('<?xml') || !content.includes('<svg ') || !content.includes('</svg>')) {
      throw new Error(`Invalid SVG envelope in ${file}`);
    }
    if (/<script[\s>]/i.test(content)) {
      throw new Error(`Forbidden <script> tag in ${file}`);
    }
    if (!content.includes('prefers-reduced-motion')) {
      throw new Error(`Missing prefers-reduced-motion rule in ${file}`);
    }
    if (!content.includes('data:font/woff2;base64,')) {
      throw new Error(`Missing embedded woff2 font in ${file}`);
    }

    // Verify librsvg / sharp can parse and inspect dimensions
    const meta = await sharp(fullPath).metadata();
    if (!meta.width || !meta.height) {
      throw new Error(`Failed to parse SVG dimensions for ${file}`);
    }
  }

  return files;
}

function buildPreviewHtml(config) {
  const projects = config.projects ?? [];
  const links = config.links ?? [];

  const renderReadmeColumn = (theme) => {
    const img = (name, alt, width) =>
      `<img alt="${alt}" src="/cards/${name}-${theme}.svg" style="width:${width};display:inline-block;vertical-align:top;" />`;

    const projectPairs = [];
    for (let i = 0; i < projects.length; i += 2) {
      const pair = projects.slice(i, i + 2).map((p, o) => {
        const idx = i + o;
        return `<a href="${p.url}" target="_blank" rel="noreferrer" style="text-decoration:none;display:inline-block;width:49%;">${img(`project-${idx}`, p.name, '100%')}</a>`;
      });
      projectPairs.push(`<div class="row pair">${pair.join(' ')}</div>`);
    }

    const linkRow = links
      .map(
        (l, idx) =>
          `<a href="${l.url}" target="_blank" rel="noreferrer" style="text-decoration:none;display:inline-block;width:23.5%;">${img(`link-${idx}`, l.label, '100%')}</a>`,
      )
      .join(' ');

    return `
      <div class="gh-readme ${theme}">
        <div class="gh-header">
          <span>${theme === 'dark' ? 'GitHub Dark Mode' : 'GitHub Light Mode'} · 896px README width</span>
          <span>@${config.username}</span>
        </div>
        <div class="row">${img('header', config.shortName, '100%')}</div>
        <div class="row">${img('about', 'About', '100%')}</div>
        <div class="row">${img('stack', 'Stack', '100%')}</div>
        <div class="row pair">
          <div style="width:49%;display:inline-block;">${img('stats', 'Stats', '100%')}</div>
          <div style="width:49%;display:inline-block;">${img('languages', 'Languages', '100%')}</div>
        </div>
        <div class="row">${img('streak', 'Streak', '100%')}</div>
        <div class="row">${img('projects-heading', 'Projects', '100%')}</div>
        ${projectPairs.join('\n')}
        <div class="row links">${linkRow}</div>
        <div class="row">${img('footer', 'Footer', '100%')}</div>
      </div>
    `;
  };

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>@${config.username} — GitHub Profile Cards Preview</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      background: #0d1117;
      color: #e6edf3;
    }
    .toolbar {
      max-width: 1840px;
      margin: 0 auto 20px;
      display: flex;
      gap: 12px;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
    }
    .tabs { display: flex; gap: 8px; }
    button {
      background: #161b22;
      color: #e6edf3;
      border: 1px solid #30363d;
      padding: 8px 14px;
      border-radius: 8px;
      cursor: pointer;
      font: inherit;
      font-size: 13px;
    }
    button.active {
      border-color: #e1141a;
      background: #24100f;
    }
    .stage {
      max-width: 1840px;
      margin: 0 auto;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(896px, 1fr));
      gap: 24px;
      justify-items: center;
    }
    .gh-readme {
      width: 896px;
      max-width: 100%;
      padding: 24px;
      border-radius: 12px;
      border: 1px solid #30363d;
    }
    .gh-readme.dark {
      background: #0d1117;
      color: #e6edf3;
    }
    .gh-readme.light {
      background: #ffffff;
      color: #1f2328;
      border-color: #d0d7de;
    }
    .gh-header {
      display: flex;
      justify-content: space-between;
      font-size: 12px;
      opacity: 0.75;
      margin-bottom: 14px;
      padding-bottom: 10px;
      border-bottom: 1px solid currentColor;
    }
    .row { margin-bottom: 12px; text-align: center; }
    .row.pair { display: flex; justify-content: space-between; align-items: stretch; }
    .row.links { display: flex; justify-content: space-between; align-items: stretch; }
    .hidden { display: none !important; }
  </style>
</head>
<body>
  <div class="toolbar">
    <div><strong>@${config.username}</strong> · Profile SVG Preview (896px GitHub README width)</div>
    <div class="tabs">
      <button class="active" onclick="setView('both', this)">Side by Side</button>
      <button onclick="setView('dark', this)">Dark Only</button>
      <button onclick="setView('light', this)">Light Only</button>
    </div>
  </div>
  <div class="stage" id="stage">
    ${renderReadmeColumn('dark')}
    ${renderReadmeColumn('light')}
  </div>
  <script>
    function setView(mode, btn) {
      document.querySelectorAll('.tabs button').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const darkEl = document.querySelector('.gh-readme.dark');
      const lightEl = document.querySelector('.gh-readme.light');
      darkEl.classList.toggle('hidden', mode === 'light');
      lightEl.classList.toggle('hidden', mode === 'dark');
    }
  </script>
</body>
</html>`;
}

async function main() {
  const files = await validateAllSvgs();
  console.log(`Validated ${files.length} SVG cards in profile/cards/.`);

  if (process.argv.includes('--validate-only')) {
    return;
  }

  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  const port = Number(process.env.PORT || 4321);
  const html = buildPreviewHtml(config);

  const server = http.createServer(async (req, res) => {
    const urlPath = (req.url || '/').split('?')[0];
    if (urlPath === '/' || urlPath === '/index.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
      return;
    }
    if (urlPath.startsWith('/cards/') && urlPath.endsWith('.svg')) {
      const fileName = path.basename(urlPath);
      try {
        const svg = await fs.readFile(path.join(CARDS_DIR, fileName));
        res.writeHead(200, { 'Content-Type': 'image/svg+xml; charset=utf-8' });
        res.end(svg);
      } catch {
        res.writeHead(404);
        res.end('Not found');
      }
      return;
    }
    res.writeHead(404);
    res.end('Not found');
  });

  server.listen(port, '127.0.0.1', () => {
    console.log(`Preview server running at http://127.0.0.1:${port}`);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
