/**
 * Lightweight OG-tag injection server.
 * - /{tool}/?t=Name&c=HEX → injects theme name + dynamic OG image URL
 * - /{tool}/og-image?c=HEX → 1200x630 PNG: tool figure on the
 *   brand color (falls back to the tool's own color without ?c)
 * - /og-image?tool=github → 1280x640 banner for hub, docs and repo
 * Text rendering requires the Satoshi fonts baked into the image
 * (og-assets/fonts → /usr/share/fonts, see Dockerfile).
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 80;
const STATIC_ROOT = '/app/public';
const COLOR_INDEX = path.join(STATIC_ROOT, 'color', 'index.html');
const TYPE_INDEX = path.join(STATIC_ROOT, 'type', 'index.html');
const SYSTEM_INDEX = path.join(STATIC_ROOT, 'system', 'index.html');
const SHAPE_INDEX = path.join(STATIC_ROOT, 'shape', 'index.html');
const SYMBOL_INDEX = path.join(STATIC_ROOT, 'symbol', 'index.html');
const SPACE_INDEX = path.join(STATIC_ROOT, 'space', 'index.html');
const ROLE_INDEX = path.join(STATIC_ROOT, 'role', 'index.html');
const MOTION_INDEX = path.join(STATIC_ROOT, 'motion', 'index.html');
const QA_INDEX = path.join(STATIC_ROOT, 'qa', 'index.html');
const MOVED_DOCS = {
  '/docs/rules/layout-erst-abstand-dann-flaeche-dann-linie': '/docs/rules/layout-erst-abstand-dann-flaeche-oder-linie',
  '/docs/rules/zustand-rot-ist-nicht-ein-rot': '/docs/rules/zustand-jeder-zustand-hat-eine-farbfamilie-der-untergrund-waehlt-daraus',
};
const ROOT_INDEX = path.join(STATIC_ROOT, 'index.html');

const MIME_TYPES = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain',
  '.md': 'text/markdown; charset=utf-8',
  '.xml': 'application/xml',
};

let colorHtmlTemplate = '';
try {
  colorHtmlTemplate = fs.readFileSync(COLOR_INDEX, 'utf-8');
} catch (e) {
  console.error('Could not read color index.html:', e.message);
}

let typeHtmlTemplate = '';
try {
  typeHtmlTemplate = fs.readFileSync(TYPE_INDEX, 'utf-8');
} catch (e) {
  console.error('Could not read type index.html:', e.message);
}

let systemHtmlTemplate = '';
try {
  systemHtmlTemplate = fs.readFileSync(SYSTEM_INDEX, 'utf-8');
} catch (e) {
  console.error('Could not read system index.html:', e.message);
}

let shapeHtmlTemplate = '';
try {
  shapeHtmlTemplate = fs.readFileSync(SHAPE_INDEX, 'utf-8');
} catch (e) {
  console.error('Could not read shape index.html:', e.message);
}

let symbolHtmlTemplate = '';
try {
  symbolHtmlTemplate = fs.readFileSync(SYMBOL_INDEX, 'utf-8');
} catch (e) {
  console.error('Could not read symbol index.html:', e.message);
}

let spaceHtmlTemplate = '';
try {
  spaceHtmlTemplate = fs.readFileSync(SPACE_INDEX, 'utf-8');
} catch (e) {
  console.error('Could not read space index.html:', e.message);
}

let roleHtmlTemplate = '';
try {
  roleHtmlTemplate = fs.readFileSync(ROLE_INDEX, 'utf-8');
} catch (e) {
  console.error('Could not read role index.html:', e.message);
}

let motionHtmlTemplate = '';
try {
  motionHtmlTemplate = fs.readFileSync(MOTION_INDEX, 'utf-8');
} catch (e) {
  console.error('Could not read motion index.html:', e.message);
}

let qaHtmlTemplate = '';
try {
  qaHtmlTemplate = fs.readFileSync(QA_INDEX, 'utf-8');
} catch (e) {
  console.error('Could not read qa index.html:', e.message);
}

const HEX_RE = /^[0-9a-fA-F]{6}$/;

// ---- OG image generation ------------------------------------------------
// Figures, names and descriptions come from the tiles in the hub (index.html).
// Colors are hex because librsvg has to render them.
const OG_BG = '#0a0a0a';
const OG_FG = '#fafafa';
const OG_MUTED = '#ababab';
const OG_PANEL = '#1b1b1b';

const OG_COLORS = {
  color: { bright: '#4ebdf7', ink: '#001929', deep: '#00324c', figure: '#3cbbf9' },
  type: { bright: '#b0a2fe', ink: '#16112b', deep: '#2e274e', figure: '#ad9dff' },
  shape: { bright: '#f39762', ink: '#270e01', deep: '#492107', figure: '#f49157' },
  symbol: { bright: '#df92d8', ink: '#220c21', deep: '#411f3e', figure: '#df8cd8' },
  space: { bright: '#9ebf5f', ink: '#111a00', deep: '#263305', figure: '#9abd53' },
  role: { bright: '#f98e8f', ink: '#290b0c', deep: '#4b1d1f', figure: '#fa8789' },
  motion: { bright: '#83b0ff', ink: '#09152c', deep: '#1a2d51', figure: '#7cadff' },
};
const OG_PARTS = Object.keys(OG_COLORS);

const hubHtml = fs.readFileSync(ROOT_INDEX, 'utf-8').replace(/\r\n/g, '\n');

function hubMatch(pattern, what) {
  const match = hubHtml.match(pattern);
  if (!match) throw new Error(`index.html: ${what} not found`);
  return match.slice(1).map(part => part.trim());
}

const OG_FIGURES = Object.fromEntries(OG_PARTS.map(part =>
  [part, hubMatch(new RegExp(`<symbol id="figure-${part}"[^>]*>(.*?)</symbol>`, 's'), `figure ${part}`)[0]]
));
const OG_TILES = Object.fromEntries([...OG_PARTS, 'system'].map(tool =>
  [tool, hubMatch(new RegExp(`<a class="tile [^"]*" href="/${tool}">.*?<h2>(.*?)</h2>\\s*<p>(.*?)</p>`, 's'), `tile ${tool}`)]
));
const OG_HEADLINE = hubMatch(/<h1>(.*?)<\/h1>/s, 'headline')[0].split(/(?<=\.) /);

function ogFigure(part, x, y, size, fill, surface) {
  const figure = OG_FIGURES[part].replace('class="knob"', `fill="${surface}"`);
  return `<g transform="translate(${x} ${y}) scale(${size / 160})" fill="${fill}">${figure}</g>`;
}

function ogText(x, y, size, weight, fill, text) {
  const tracking = size > 60 ? -size * 0.03 : 0;
  return `<text x="${x}" y="${y}" font-family="Satoshi" font-weight="${weight}" font-size="${size}" letter-spacing="${tracking}" fill="${fill}">${text}</text>`;
}

function ogWordmark(x, y) {
  return `<rect x="${x}" y="${y}" width="48" height="48" rx="12" fill="#262626"/>
  <circle cx="${x + 24}" cy="${y + 24}" r="9" fill="none" stroke="${OG_FG}" stroke-width="3"/>
  ${ogText(x + 66, y + 35, 32, 700, OG_FG, 'standby.design')}`;
}

function wrapWords(text, limit) {
  return text.split(' ').reduce((lines, word) => {
    const last = lines[lines.length - 1];
    if (last && `${last} ${word}`.length <= limit) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
    return lines;
  }, []);
}

function balanceWords(text, limit) {
  const { length } = wrapWords(text, limit);
  let width = limit;
  while (wrapWords(text, width - 1).length === length) width -= 1;
  return wrapWords(text, width);
}

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map(i => {
    const value = parseInt(hex.slice(i, i + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function readableInk(hex) {
  return luminance(hex) > 0.179 ? OG_BG : OG_FG;
}

function ogPanel(tool, brand) {
  const left = 570, size = 630;
  if (tool !== 'system') {
    const surface = brand || OG_COLORS[tool].bright;
    const ink = brand ? readableInk(brand) : OG_COLORS[tool].ink;
    return `<rect x="${left}" width="${size}" height="${size}" fill="${surface}"/>
  ${ogFigure(tool, left, 0, size, ink, surface)}`;
  }
  const surface = brand || OG_PANEL;
  const cell = 144;
  const figures = OG_PARTS.map((part, i) =>
    ogFigure(part, left + 27 + (i % 4) * cell, size / 2 - cell + Math.floor(i / 4) * cell, cell, brand ? readableInk(brand) : OG_COLORS[part].figure, surface)
  ).join('\n  ');
  return `<rect x="${left}" width="${size}" height="${size}" fill="${surface}"/>
  ${figures}`;
}

function generateOgSvg(tool, brand) {
  const [name, description] = OG_TILES[tool];
  const lines = balanceWords(description, 29);
  const top = 566 - (lines.length - 1) * 44;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="${OG_BG}"/>
  ${ogPanel(tool, brand)}
  ${ogWordmark(64, 64)}
  ${ogText(60, top - 64, 120, 700, OG_FG, name)}
  ${lines.map((line, i) => ogText(64, top + i * 44, 34, 500, OG_MUTED, line)).join('\n  ')}
</svg>`;
}

// Hub, docs and GitHub social preview: headline above the band of all parts (1280x640)
function generateHubOgSvg() {
  const cell = 1280 / OG_PARTS.length;
  const top = 640 - cell;
  const band = OG_PARTS.map((part, i) => {
    const { bright, ink, deep, figure } = OG_COLORS[part];
    const surface = i % 2 ? deep : bright;
    return `<rect x="${i * cell}" y="${top}" width="${cell + 1}" height="${cell}" fill="${surface}"/>
  ${ogFigure(part, i * cell, top, cell, i % 2 ? figure : ink, surface)}`;
  }).join('\n  ');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="640" viewBox="0 0 1280 640">
  <rect width="1280" height="640" fill="${OG_BG}"/>
  ${ogWordmark(64, 64)}
  ${OG_HEADLINE.map((line, i) => ogText(59, 270 + i * 116, 112, 700, OG_FG, line)).join('\n  ')}
  ${band}
</svg>`;
}

function injectOgTags(html, themeName, brandHex, tool = 'color', label = 'Color Palette Generator', desc = 'color palette') {
  const safeName = themeName.replace(/[<>"&]/g, c =>
    ({ '<': '&lt;', '>': '&gt;', '"': '&quot;', '&': '&amp;' })[c]
  );

  const title = `${safeName} — ${label}`;
  const description = `${safeName} — a ${desc} created on standby.design. Production-ready tokens as CSS, Tailwind v4, or W3C design tokens.`;

  // Dynamic OG image URL: tool figure on the brand color
  const ogTool = OG_TILES[tool] ? tool : 'color';
  const imageUrl = brandHex
    ? `https://standby.design/${ogTool}/og-image?c=${brandHex}`
    : `https://standby.design/${ogTool}/og-image`;

  html = html.replace(
    /<meta property="og:title" content="[^"]*"/,
    `<meta property="og:title" content="${title}"`
  );
  html = html.replace(
    /<meta property="og:description" content="[^"]*"/,
    `<meta property="og:description" content="${description}"`
  );
  html = html.replace(
    /<meta property="og:image" content="[^"]*"/,
    `<meta property="og:image" content="${imageUrl}"`
  );
  html = html.replace(
    /<meta name="twitter:title" content="[^"]*"/,
    `<meta name="twitter:title" content="${title}"`
  );
  html = html.replace(
    /<meta name="twitter:description" content="[^"]*"/,
    `<meta name="twitter:description" content="${description}"`
  );
  html = html.replace(
    /<meta name="twitter:image" content="[^"]*"/,
    `<meta name="twitter:image" content="${imageUrl}"`
  );
  html = html.replace(
    /<title>[^<]*<\/title>/,
    `<title>${title}</title>`
  );

  return html;
}

// Cache Fontshare catalog in memory (refreshed on restart)
let fontshareCache = null;
let fontshareFetchPromise = null;

function fetchFontshare() {
  if (fontshareFetchPromise) return fontshareFetchPromise;
  fontshareFetchPromise = new Promise((resolve) => {
    const https = require('https');
    https.get('https://api.fontshare.com/v2/fonts', (apiRes) => {
      const chunks = [];
      apiRes.on('data', (c) => chunks.push(c));
      apiRes.on('end', () => {
        fontshareCache = Buffer.concat(chunks);
        resolve(fontshareCache);
      });
    }).on('error', () => {
      resolve(fontshareCache || Buffer.from('{"fonts":[]}'));
    });
  });
  return fontshareFetchPromise;
}

// Pre-fetch on startup
fetchFontshare();

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathname = url.pathname;

  // Fontshare catalog proxy (avoids CORS)
  if (pathname === '/api/fonts') {
    fetchFontshare().then((data) => {
      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, max-age=3600',
        'Access-Control-Allow-Origin': '*',
      });
      res.end(data);
    });
    return;
  }

  // Dynamic OG image endpoints:
  //   /{tool}/og-image?c=HEX → 1200x630 PNG (tool figure, brand or default color)
  //   /og-image?tool=github  → 1280x640 banner for hub, docs and repo
  const ogMatch = pathname.match(/^\/(color|type|shape|symbol|space|role|motion|system)\/og-image$/);
  if (ogMatch || pathname === '/og-image') {
    let svgString = null;
    let width = 1200, height = 630;
    if (ogMatch) {
      const tool = ogMatch[1];
      const hex = url.searchParams.get('c') || '';
      const brand = HEX_RE.test(hex) ? `#${hex}` : null;
      svgString = generateOgSvg(tool, brand);
    } else {
      const tool = url.searchParams.get('tool') || '';
      if (tool === 'github') {
        svgString = generateHubOgSvg();
        width = 1280; height = 640;
      } else if (OG_TILES[tool]) {
        const hex = url.searchParams.get('c') || '';
        const brand = HEX_RE.test(hex) ? `#${hex}` : null;
        svgString = generateOgSvg(tool, brand);
      }
    }
    if (!svgString) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    try {
      const sharp = require('sharp');
      const svg = Buffer.from(svgString);
      sharp(svg).resize(width, height).png().toBuffer().then(png => {
        res.writeHead(200, {
          'Content-Type': 'image/png',
          'Cache-Control': 'public, max-age=86400',
        });
        res.end(png);
      }).catch(() => {
        res.writeHead(500);
        res.end('Image generation failed');
      });
    } catch (e) {
      res.writeHead(500);
      res.end('sharp not available');
    }
    return;
  }

  if (pathname === '/mcp' || pathname === '/mcp/') {
    res.writeHead(301, { Location: '/docs/mcp' });
    res.end();
    return;
  }

  const movedDoc = MOVED_DOCS[pathname.replace(/\/$/, '')];
  if (movedDoc) {
    res.writeHead(301, { Location: movedDoc });
    res.end();
    return;
  }

  const docsMatch = pathname.match(/^\/docs\/([a-z0-9-]+(?:\/[a-z0-9-]+)?)(\/)?$/);
  if (docsMatch) {
    if (docsMatch[2]) {
      res.writeHead(301, { Location: `/docs/${docsMatch[1]}` });
      res.end();
      return;
    }
    fs.readFile(path.join(STATIC_ROOT, 'docs', `${docsMatch[1]}.html`), (err, html) => {
      if (err) {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('Not found');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
      res.end(html);
    });
    return;
  }

  // Tool name mapping for OG descriptions
  const TOOL_META = {
    color:  { template: colorHtmlTemplate,  label: 'Color Palette Generator',    desc: 'color palette' },
    type:   { template: typeHtmlTemplate,   label: 'Type Scale Generator',       desc: 'typographic scale' },
    shape:  { template: shapeHtmlTemplate,  label: 'Shape Token Generator',      desc: 'shape token set' },
    symbol: { template: symbolHtmlTemplate, label: 'Icon Style Recommender',     desc: 'icon style recommendation' },
    space:  { template: spaceHtmlTemplate,  label: 'Spacing & Layout Generator', desc: 'spacing and layout token set' },
    role:   { template: roleHtmlTemplate,   label: 'Interaction Roles',          desc: 'interaction role rules' },
    motion: { template: motionHtmlTemplate, label: 'Motion Token Generator',     desc: 'motion token set' },
    system: { template: systemHtmlTemplate, label: 'Design System',              desc: 'design system' },
    qa:     { template: qaHtmlTemplate,     label: 'QA Gallery',                 desc: 'internal QA gallery' },
  };

  // SPA fallback for all tools — inject OG tags when ?t= or ?c= present
  // /qa is a hidden internal gallery (noindex in its own HTML, Disallow in robots.txt)
  const toolMatch = pathname.match(/^\/(color|type|shape|symbol|space|role|motion|system|qa)(\/|$)/);
  if (toolMatch && !path.extname(pathname)) {
    const tool = toolMatch[1];
    const meta = TOOL_META[tool];
    const template = meta?.template;

    if (template && (url.searchParams.has('t') || url.searchParams.has('c'))) {
      const themeName = url.searchParams.get('t') || '';
      const brandHex = url.searchParams.get('c') || '';
      if (themeName) {
        const safeHex = HEX_RE.test(brandHex) ? brandHex : '';
        const html = injectOgTags(template, themeName, safeHex, tool, meta.label, meta.desc);
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(html);
        return;
      }
    }

    // Plain SPA fallback (no query params)
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(template || 'Not found');
    return;
  }

  // Static file serving
  let filePath = path.join(STATIC_ROOT, pathname);
  if (pathname === '/' || pathname === '') {
    filePath = ROOT_INDEX;
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    // Mutable, unversioned files: HTML and crawler-facing text files
    // (llms.txt, robots.txt) must not be cached as immutable.
    const isMutable = ext === '.html' || ext === '.txt' || ext === '.md';
    const stream = fs.createReadStream(filePath);
    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': isMutable ? 'no-cache' : 'public, max-age=31536000, immutable',
    });
    stream.pipe(res);
  });
});

server.listen(PORT, () => {
  console.log(`OG server running on port ${PORT}`);
});
