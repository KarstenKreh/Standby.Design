import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { marked } from 'marked';

export const SITE = 'https://standby.design';
export const SITEMAP_PATH = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'sitemap.xml');

const CALLOUT_LABELS = {
  tip: 'Regel',
  summary: 'Zusammenfassung',
  quote: 'Zitat',
  note: 'Hinweis',
  warning: 'Achtung',
};

const FOOTER_LINKS = [
  ['/docs/mcp', 'MCP Server'],
  ['/docs/rules', 'Design Rules'],
  ['/docs/lint', 'Design Lint'],
  ['/docs/research', 'Research'],
  ['/impressum.html', 'Imprint'],
  ['/privacy.html', 'Privacy'],
];

const PIRATE_PATH = 'M8.2 12.1c-.3.2-.5.6-.4.9c0 .7.7 1.2 1.3 1.2s1.2-.5 1.2-1.2q-.9-.6-2.1-.9M22 11l1-4s-2 0-5-2s-3-4-6-4s-3 2-6 4s-5 2-5 2l1 4h.1c-.1.3-.1.7-.1 1c0 3.5 1.8 6.6 4.5 8.4l-.5.9c6.4 4.1 12 0 12 0l-.5-.9c2.7-1.8 4.5-4.9 4.5-8.4zM11.3 4.5L9.9 3.1l.7-.7L12 3.8l1.4-1.4l.7.7l-1.4 1.4l1.4 1.4l-.7.7L12 5.2l-1.4 1.4l-.7-.7zm-2 4c1-.3 2-.5 2.7-.5c2.2 0 5.9 1.6 7.8 2.4c.1.3.1.6.1.9zm4.3 10.6c-.7.4-1.4.7-2.2.8c-.5-.4-.5-1.2 0-1.6c.4-.4 1.3-.6 1.8-.1c.3.1.4.6.4.9m6.4-5.7c-.5 2.1-1.8 4-3.5 5.2L15 16H9l-1.5 2.6C5.4 17.2 4 14.8 4 12c0-.5.1-1 .2-1.5c.5-.2 1.1-.5 1.8-.8l7.1 1.9V14c0 .5.4 1 1 1h2c.5 0 1-.4 1-1v-1.4z';

export function slugify(name) {
  return name
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function parseFrontmatter(raw) {
  const match = raw.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!match) return { meta: {}, body: raw };
  const meta = {};
  let listKey = null;
  for (const line of match[1].split('\n')) {
    const listItem = line.match(/^\s+-\s+(.*)$/);
    if (listItem && listKey) {
      meta[listKey].push(unquote(listItem[1]));
      continue;
    }
    const pair = line.match(/^([A-Za-z-]+):\s*(.*)$/);
    if (!pair) continue;
    if (pair[2] === '') {
      listKey = pair[1];
      meta[listKey] = [];
    } else {
      listKey = null;
      meta[pair[1]] = unquote(pair[2]);
    }
  }
  return { meta, body: raw.slice(match[0].length) };
}

function unquote(value) {
  return value.replace(/^"(.*)"$/, '$1').replace(/^'(.*)'$/, '$1');
}

function splitTitle(body) {
  const match = body.match(/^\s*#\s+(.+)\n/);
  if (!match) return { title: null, rest: body };
  return { title: match[1].trim(), rest: body.slice(match[0].length) };
}

function dropSections(body, headings) {
  const lines = body.split('\n');
  const kept = [];
  let dropping = false;
  for (const line of lines) {
    const h2 = line.match(/^##\s+(.+)$/);
    if (h2) dropping = headings.includes(h2[1].trim());
    if (!dropping) kept.push(line);
  }
  return kept.join('\n');
}

function mapOutsideFences(body, transform) {
  const parts = body.split(/(^```[\s\S]*?^```$)/m);
  return parts.map((part) => (part.startsWith('```') ? part : transform(part))).join('');
}

function resolveWikilinks(text, notesByName, toLink) {
  return text.replace(/\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]+))?\]\]/g, (_, target, alias) => {
    const name = target.trim();
    const note = notesByName.get(name);
    const label = (alias || note?.title || name).trim();
    return note ? toLink(label, note) : label;
  });
}

function extractCallouts(text, renderCallout) {
  const lines = text.split('\n');
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const head = lines[i].match(/^>\s*\[!(\w+)\][+-]?\s*(.*)$/);
    if (!head) {
      out.push(lines[i]);
      continue;
    }
    const inner = [];
    while (i + 1 < lines.length && /^>/.test(lines[i + 1])) {
      inner.push(lines[i + 1].replace(/^>\s?/, ''));
      i++;
    }
    const type = head[1].toLowerCase();
    const title = head[2].trim() || CALLOUT_LABELS[type] || head[1];
    out.push(renderCallout(type, title, inner.join('\n')));
  }
  return out.join('\n');
}

export function loadNotes({ sourceDir, hubFile, indexUrl, droppedHubSections = [] }) {
  const files = fs.readdirSync(sourceDir).filter((f) => f.endsWith('.md')).sort();
  return files.map((file) => {
    const name = file.replace(/\.md$/, '');
    const raw = fs.readFileSync(path.join(sourceDir, file), 'utf8').replace(/\r\n/g, '\n');
    const { meta, body } = parseFrontmatter(raw);
    const { title, rest } = splitTitle(body);
    const isHub = file === hubFile;
    const category = name.includes(' - ') ? name.split(' - ')[0] : null;
    return {
      file,
      name,
      meta,
      title: title || name,
      body: isHub ? dropSections(rest, droppedHubSections) : rest,
      isHub,
      category,
      slug: isHub ? null : slugify(name),
      url: isHub ? indexUrl : `${indexUrl}/${slugify(name)}`,
    };
  });
}

export function indexNotes(notes) {
  const notesByName = new Map(notes.map((n) => [n.name, n]));
  for (const note of notes) {
    for (const alias of Array.isArray(note.meta.aliases) ? note.meta.aliases : []) notesByName.set(alias, note);
  }
  return notesByName;
}

const LINK_CELL = /^<a href="([^"]+)">([\s\S]*)<\/a>$/;

function renderLinkList(entries) {
  const items = entries
    .map(({ href, title, text }) => `<li><a href="${href}"><span class="link-title">${title}</span>${text ? `<span class="link-text">${text}</span>` : ''}</a></li>`)
    .join('\n');
  return `<ul class="link-list">\n${items}\n</ul>`;
}

function linkTablesToLists(html) {
  return html.replace(/<table>[\s\S]*?<\/table>/g, (table) => {
    const rows = [...table.matchAll(/<tr>([\s\S]*?)<\/tr>/g)]
      .map(([, row]) => [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(([, cell]) => cell.trim()))
      .filter((cells) => cells.length > 0);
    const links = rows.map((cells) => cells[0].match(LINK_CELL));
    if (rows.length === 0 || links.some((link) => !link)) return table;
    return renderLinkList(rows.map((cells, i) => ({ href: links[i][1], title: links[i][2], text: cells.at(-1) })));
  });
}

function linkItemsToLists(html) {
  return html.replace(/<ul>\n((?:<li>(?:(?!<\/li>)[\s\S])*<\/li>\n)+)<\/ul>/g, (list, body) => {
    const links = [...body.matchAll(/<li>([\s\S]*?)<\/li>/g)].map(([, item]) => item.trim().match(LINK_CELL));
    if (links.some((link) => !link || link[2].includes('<a '))) return list;
    return renderLinkList(links.map((link) => ({ href: link[1], title: link[2] })));
  });
}

function wrapTables(html) {
  return html.replace(/<table>/g, '<div class="table-wrap"><table>').replace(/<\/table>/g, '</table></div>');
}

function dropDrawnExamples(body) {
  return body.replace(/^## Richtig \/ falsch\n([\s\S]*?)(?=^## |(?![\s\S]))/gm, (_, section) => {
    const rest = section.replace(/^```(?:plaintext)?\n[\s\S]*?^```$/gm, '').trim();
    return rest ? `## Richtig / falsch\n\n${rest}\n\n` : '';
  });
}

const WIREFRAME_ICONS = {
  bad: '<svg viewBox="0 0 16 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 7l10 10M13 7L3 17"/></svg>',
  good: '<svg viewBox="0 0 16 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12.5l4 4 8-9"/></svg>',
};

export function loadWireframes(dir) {
  const css = fs.readFileSync(path.join(dir, 'kit.css'), 'utf8').replace(/\r\n/g, '\n');
  const bySlug = new Map();
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.html'))) {
    const raw = fs.readFileSync(path.join(dir, file), 'utf8').replace(/\r\n/g, '\n');
    const match = raw.match(/^(<!-- untereinander -->\n)?<!-- falsch: (.+?) -->\n([\s\S]+?)\n<!-- richtig: (.+?) -->\n([\s\S]+)$/);
    if (!match) throw new Error(`Wireframe ${file} does not follow the format in docs/README.md`);
    const side = (kind, label, caption, drawing) =>
      `<figure class="wf-side wf-side-${kind}"><div class="wf-canvas" aria-hidden="true">\n${drawing.trim()}\n</div><figcaption class="wf-caption">${WIREFRAME_ICONS[kind]}<span><strong>${label}:</strong> ${escapeHtml(caption)}</span></figcaption></figure>`;
    bySlug.set(
      file.replace(/\.html$/, ''),
      `<div class="wf${match[1] ? ' wf-stacked' : ''}">\n${side('bad', 'Falsch', match[2], match[3])}\n${side('good', 'Richtig', match[4], match[5])}\n</div>`,
    );
  }
  return { css, bySlug };
}

function renderCalloutHtml(note, type, title, inner) {
  const body = wrapTables(marked.parse(inner));
  if (note.isHub && type === 'summary') return body;
  const heading = type === 'tip' ? '' : `<p class="callout-title">${escapeHtml(title)}</p>`;
  return `<aside class="callout callout-${escapeHtml(type)}">${heading}${body}</aside>`;
}

export function renderHtmlBody(note, notesByName, { wireframe } = {}) {
  const placeholders = [];
  const prepared = mapOutsideFences(wireframe ? dropDrawnExamples(note.body) : note.body, (text) => {
    const linked = resolveWikilinks(text, notesByName, (label, target) => `[${label}](${target.url})`);
    return extractCallouts(linked, (type, title, inner) => {
      const drawing = type === 'tip' && wireframe && !placeholders.some((html) => html.includes(wireframe)) ? `\n${wireframe}` : '';
      placeholders.push(`${renderCalloutHtml(note, type, title, inner)}${drawing}`);
      return `\n\nCALLOUTPLACEHOLDER${placeholders.length - 1}\n\n`;
    });
  });
  return wrapTables(linkItemsToLists(linkTablesToLists(marked.parse(prepared))))
    .replace(/<p>CALLOUTPLACEHOLDER(\d+)<\/p>/g, (_, index) => placeholders[Number(index)]);
}

export function renderMarkdownBody(note, notesByName, { demote = true } = {}) {
  return mapOutsideFences(note.body, (text) => {
    const linked = resolveWikilinks(text, notesByName, (label) => label);
    const flattened = extractCallouts(linked, (_, title, inner) =>
      [`> **${title}**`, ...inner.split('\n').map((line) => (line ? `> ${line}` : '>'))].join('\n'),
    );
    return demote ? flattened.replace(/^(#{2,5})\s/gm, '#$1 ') : flattened;
  });
}

export function renderMetaHtml(lines) {
  const filled = lines.filter(Boolean);
  if (filled.length === 0) return '';
  return `<p class="meta">${filled.map(escapeHtml).join('<br>')}</p>`;
}

export function withActions(html, links) {
  const actions = links.map(([href, label]) => `<a class="action" href="${href}">${escapeHtml(label)}</a>`).join('');
  return html.replace('<h2>', `<nav class="actions">${actions}</nav>\n<h2>`);
}

const STYLES = `
    :root {
      color-scheme: dark;
      --font-heading: 'Satoshi', sans-serif;
      --font-body: 'Satoshi', sans-serif;
      --font-mono: 'JetBrains Mono', monospace;
      --text-h3: clamp(1.9344rem, 0.2719vw + 1.8707rem, 2.197rem);
      --text-h5: clamp(1.246rem, 0.0559vw + 1.2329rem, 1.3rem);
      --text-body-s: 1rem;
      --text-small: 0.875rem;
      --leading-h3: 1.2;
      --leading-h5: 1.3;
      --leading-body-s: 1.5;
      --tracking-h3: -0.01em;
      --tracking-body-s: 0.01em;
      --background: oklch(0.145 0 0);
      --foreground: oklch(0.985 0 0);
      --card: oklch(0.205 0 0);
      --card-hover: oklch(0.26 0 0);
      --muted-foreground: oklch(0.708 0 0);
      --border: oklch(1 0 0 / 10%);
      --emphasis: oklch(0.78 0.1 230);
    }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: var(--font-body);
      font-size: var(--text-body-s);
      line-height: var(--leading-body-s);
      letter-spacing: var(--tracking-body-s);
      background: var(--background);
      color: var(--foreground);
      padding: 2rem 1.5rem 3rem;
    }
    main { max-width: 720px; margin: 0 auto; }
    .back {
      display: inline-block;
      padding: 0.5rem 0.75rem;
      margin: 0 0 2rem -0.75rem;
      border-radius: 8px;
      color: var(--muted-foreground);
      text-decoration: none;
      transition: color 0.2s, background 0.2s;
    }
    .back:hover { color: var(--foreground); background: var(--card); }
    h1 {
      font-family: var(--font-heading);
      font-size: var(--text-h3);
      font-weight: 700;
      line-height: var(--leading-h3);
      letter-spacing: var(--tracking-h3);
      margin-bottom: 0.4em;
    }
    h2 {
      font-family: var(--font-heading);
      font-size: var(--text-h5);
      font-weight: 700;
      line-height: var(--leading-h5);
      margin-top: 2.25em;
      margin-bottom: 0.5em;
    }
    h3 {
      font-family: var(--font-heading);
      font-size: var(--text-body-s);
      font-weight: 700;
      margin-top: 1.5em;
      margin-bottom: 0.4em;
    }
    p, li { color: var(--muted-foreground); margin-bottom: 0.75em; }
    strong { color: var(--foreground); font-weight: 500; }
    ul, ol { padding-left: 1.25rem; margin-bottom: 0.75em; }
    a { color: var(--foreground); text-underline-offset: 0.2em; text-decoration-color: var(--muted-foreground); overflow-wrap: anywhere; }
    a:hover { text-decoration-color: currentColor; }
    a:focus-visible { outline: 2px solid var(--emphasis); outline-offset: 2px; }
    code { font-family: var(--font-mono); font-size: 0.9em; }
    pre {
      font-family: var(--font-mono);
      font-size: var(--text-small);
      line-height: 1.5;
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 0.9rem 1rem;
      margin-bottom: 1rem;
      overflow-x: auto;
      white-space: pre;
    }
    pre code { font-size: inherit; color: var(--foreground); }
    hr { border: 0; border-top: 1px solid var(--border); margin: 2rem 0; }
    .table-wrap { overflow-x: auto; margin-bottom: 1rem; }
    table { width: 100%; border-collapse: collapse; }
    th, td {
      text-align: left;
      vertical-align: top;
      padding: 0.6rem 0.75rem 0.6rem 0;
      border-bottom: 1px solid var(--border);
    }
    th { color: var(--foreground); font-weight: 500; }
    td { color: var(--muted-foreground); }
    td code { color: var(--foreground); }
    blockquote {
      border-left: 2px solid var(--border);
      padding-left: 1rem;
      margin-bottom: 0.9rem;
    }
    blockquote p { margin-bottom: 0; }
    .callout {
      background: var(--card);
      border-radius: 8px;
      padding: 0.9rem 1rem;
      margin-bottom: 1.25rem;
    }
    .callout p:last-child, .callout ul:last-child { margin-bottom: 0; }
    .callout-title { color: var(--foreground); font-weight: 500; margin-bottom: 0.25rem; }
    .callout-tip p, .callout-tip li { color: var(--foreground); }
    .meta { font-size: var(--text-small); margin-bottom: 1.5rem; }
    .actions { display: flex; flex-wrap: wrap; gap: 0.5rem; margin: 1.5rem 0; }
    .action {
      padding: 0.5rem 0.875rem;
      border-radius: 8px;
      background: var(--card);
      color: var(--foreground);
      font-weight: 500;
      text-decoration: none;
      transition: background 0.2s;
    }
    .action:hover { background: var(--card-hover); }
    .link-list { list-style: none; padding: 0; margin: 0 0 1rem; background: var(--card); border-radius: 8px; overflow: hidden; }
    .link-list li { margin: 0; }
    .link-list li + li { border-top: 1px solid var(--border); }
    .link-list a { display: block; padding: 0.75rem 1rem; text-decoration: none; transition: background 0.2s; }
    .link-list a:hover { background: var(--card-hover); }
    .link-list a:focus-visible { outline-offset: -2px; }
    .link-title { display: block; color: var(--foreground); font-weight: 500; }
    .link-text { display: block; color: var(--muted-foreground); }
    .site-footer {
      margin-top: 4rem;
      font-size: var(--text-small);
      color: var(--muted-foreground);
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.25rem;
    }
    .site-footer .pirate-line {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      margin: 0.25rem 0 1.75rem;
    }
    .site-footer svg { width: 1.8em; height: 1.8em; }
    .legal-links {
      display: flex;
      justify-content: center;
      flex-wrap: wrap;
      gap: 0.25rem;
    }
    .legal-links a {
      padding: 0.6rem 1rem;
      border-radius: 8px;
      color: var(--muted-foreground);
      text-decoration: none;
      transition: color 0.2s, background 0.2s;
    }
    .legal-links a:hover { color: var(--foreground); background: var(--card); }
`;

export function renderPage({ section, title, description, url, back, meta, styles = '', content }) {
  const pageTitle = url === section.url ? `${section.name} — standby.design` : `${title} — ${section.name} — standby.design`;
  const fullUrl = `${SITE}${url}`;
  const footer = FOOTER_LINKS.map(([href, label]) => `        <a href="${href}">${label}</a>`).join('\n');
  return `<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(pageTitle)}</title>
  <meta name="description" content="${escapeHtml(description)}" />
  <link rel="canonical" href="${fullUrl}" />
  <link rel="alternate" type="text/markdown" href="${SITE}${section.markdownUrl}" title="${escapeHtml(section.name)} (Markdown)" />

  <meta property="og:type" content="article" />
  <meta property="og:title" content="${escapeHtml(pageTitle)}" />
  <meta property="og:description" content="${escapeHtml(description)}" />
  <meta property="og:url" content="${fullUrl}" />
  <meta property="og:site_name" content="standby.design" />
  <meta property="og:image" content="${SITE}/og-image?tool=github" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:image" content="${SITE}/og-image?tool=github" />

  <link rel="icon" href="data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2032%2032%22%3E%3Crect%20width%3D%2232%22%20height%3D%2232%22%20rx%3D%228%22%20fill%3D%22%23335A7F%22%2F%3E%3Cg%20fill%3D%22%23ffffff%22%3E%3Cpath%20fill-rule%3D%22evenodd%22%20d%3D%22M16%207a9%209%200%201%200%200%2018%209%209%200%200%200%200-18Zm0%204a5%205%200%201%201%200%2010%205%205%200%200%201%200-10Z%22%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E">
  <link href="https://api.fontshare.com/v2/css?f[]=satoshi@1,2&f[]=jet-brains-mono@1,2&display=swap" rel="stylesheet">
  <style>${STYLES}${styles}  </style>
  <script defer src="https://umami.standby.design/script.js" data-website-id="255e8c46-9a39-4cc8-ba66-5cb4fc53b91e"></script>
</head>
<body>
  <main>
    <a class="back" href="${back.href}">&larr; ${escapeHtml(back.label)}</a>

    <h1>${escapeHtml(title)}</h1>
${meta ? `    ${meta}\n` : ''}
${content}

    <footer class="site-footer">
      <div class="pirate-line">
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${PIRATE_PATH}"/></svg>
        No copyright — take what you need, make it yours.
      </div>
      <nav class="legal-links">
${footer}
      </nav>
    </footer>
  </main>
</body>
</html>
`;
}

export function updateSitemap(notes, indexUrl) {
  if (!fs.existsSync(SITEMAP_PATH)) return;
  const sitemap = fs.readFileSync(SITEMAP_PATH, 'utf8');
  const escapedIndex = `${SITE}${indexUrl}`.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
  const ownEntries = new RegExp(`\\n  <url>\\n    <loc>${escapedIndex}(?:/[^<]*)?</loc>[\\s\\S]*?</url>`, 'g');
  const withoutOwn = sitemap.replace(ownEntries, '');
  const entries = notes
    .map((note) => `  <url>\n    <loc>${SITE}${note.url}</loc>\n    <priority>${note.isHub ? '0.8' : '0.6'}</priority>\n  </url>`)
    .join('\n');
  fs.writeFileSync(SITEMAP_PATH, withoutOwn.replace('</urlset>', `${entries}\n</urlset>`));
}
