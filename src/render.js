// 노드 트리를 SVG 문자열로 그린다. 화면 미리보기와 PNG/SVG 내보내기가 같은 결과를 쓴다.

const FONT =
  "ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, 'Liberation Mono', 'D2Coding', monospace";

const THEMES = {
  dark: {
    label: '다크',
    bg: '#16181d', bar: '#1d2027', border: '#2a2e36',
    text: '#e4e7ec', dir: '#f1f3f6', muted: '#7b828e', line: '#353a44',
    folder: '#e0b04a', frame: ['#3b4a68', '#151b27'],
  },
  light: {
    label: '라이트',
    bg: '#ffffff', bar: '#f4f5f7', border: '#e2e5e9',
    text: '#24292f', dir: '#111418', muted: '#8a929c', line: '#d5d9de',
    folder: '#d29b28', frame: ['#e6ecf5', '#c9d5e6'],
  },
  midnight: {
    label: '미드나잇',
    bg: '#0f1629', bar: '#151e36', border: '#212c4a',
    text: '#d7e0fa', dir: '#eef2ff', muted: '#6f7fa6', line: '#283659',
    folder: '#7da2ff', frame: ['#4a3d8f', '#152a66'],
  },
  paper: {
    label: '페이퍼',
    bg: '#fbf7ef', bar: '#f2ebdc', border: '#e4d9c3',
    text: '#3b342a', dir: '#2a241c', muted: '#9a8e78', line: '#ddd1b9',
    folder: '#c2873a', frame: ['#ecdfc3', '#d5bf95'],
  },
};

const EXT_COLORS = {
  js: '#e5c03b', mjs: '#e5c03b', cjs: '#e5c03b', jsx: '#e5c03b',
  ts: '#3f8cf0', mts: '#3f8cf0', cts: '#3f8cf0', tsx: '#3f8cf0', 'd.ts': '#3f8cf0',
  json: '#e9973a', jsonc: '#e9973a', yml: '#d9534f', yaml: '#d9534f', toml: '#b0703a', xml: '#e9973a',
  md: '#6f8bab', mdx: '#6f8bab', txt: '#8b95a1', pdf: '#d9534f',
  css: '#d65ba7', scss: '#d65ba7', sass: '#d65ba7', less: '#d65ba7',
  html: '#e6693e', vue: '#3fb27f', svelte: '#f0603a', astro: '#f0603a',
  py: '#4a8fd4', ipynb: '#e9973a', rb: '#d34a4a', php: '#7a86c8',
  go: '#2fb3d1', rs: '#d9814a', java: '#d0602f', kt: '#9b6cf0', kts: '#9b6cf0', gradle: '#2fa39a',
  c: '#5b8fd1', h: '#8c6fd1', cpp: '#5b8fd1', hpp: '#8c6fd1', cs: '#8a5fd6', swift: '#f0723a', dart: '#2fa8d9',
  sh: '#55b04a', bash: '#55b04a', zsh: '#55b04a', ps1: '#4a7fd4', bat: '#55b04a',
  sql: '#d9a13a', prisma: '#5a6fb0', graphql: '#e535ab', proto: '#7a8ba8',
  png: '#a46fd6', jpg: '#a46fd6', jpeg: '#a46fd6', gif: '#a46fd6', webp: '#a46fd6', svg: '#e5a43b', ico: '#a46fd6',
  lock: '#8b95a1', log: '#8b95a1', env: '#8fbf3a',
};
const NAME_COLORS = {
  dockerfile: '#2f9fe0', makefile: '#b05a3a', license: '#a3a3a3',
  '.gitignore': '#e5683b', '.dockerignore': '#2f9fe0', '.env': '#8fbf3a', '.editorconfig': '#8b95a1',
  '.prettierrc': '#c596c7', '.eslintrc': '#7a6fd6', 'readme.md': '#4f8fd6',
};

function fileColor(name, theme) {
  const lower = name.toLowerCase();
  if (NAME_COLORS[lower]) return NAME_COLORS[lower];
  if (lower.startsWith('.env')) return NAME_COLORS['.env'];
  if (lower.endsWith('.d.ts')) return EXT_COLORS['d.ts'];
  const dot = lower.lastIndexOf('.');
  if (dot > 0) return EXT_COLORS[lower.slice(dot + 1)] || theme.muted;
  return theme.muted;
}

let ctx;
function measure(text, size, weight = 400) {
  ctx ||= document.createElement('canvas').getContext('2d');
  ctx.font = `${weight} ${size}px ${FONT}`;
  return ctx.measureText(text).width;
}

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const r1 = (n) => Math.round(n * 10) / 10;

/** 보이는 줄 목록. guides[i]는 i+1단계 세로선을 이어 그릴지 여부. */
function flatten(roots, collapsed) {
  const rows = [];
  const walk = (nodes, depth, guides) => {
    nodes.forEach((node, i) => {
      const last = i === nodes.length - 1;
      const isCollapsed = node.children.length > 0 && collapsed.has(node.path);
      rows.push({ node, depth, guides, last, isCollapsed });
      if (node.children.length && !isCollapsed) {
        walk(node.children, depth + 1, depth === 0 ? [] : [...guides, !last]);
      }
    });
  };
  walk(roots, 0, []);
  return rows;
}

function folderIcon(x, y, s, color, open) {
  const p = (fx, fy) => `${r1(x + fx * s)},${r1(y + fy * s)}`;
  const back =
    `M${p(0, 0.26)} Q${p(0, 0.14)} ${p(0.12, 0.14)} H${r1(x + 0.38 * s)} L${p(0.48, 0.25)} ` +
    `H${r1(x + 0.88 * s)} Q${p(1, 0.25)} ${p(1, 0.37)} V${r1(y + 0.8 * s)} Q${p(1, 0.9)} ${p(0.88, 0.9)} ` +
    `H${r1(x + 0.12 * s)} Q${p(0, 0.9)} ${p(0, 0.8)} Z`;
  if (!open) return `<path d="${back}" fill="${color}"/>`;
  const front = `M${p(0.14, 0.42)} H${r1(x + 1.04 * s)} L${p(0.9, 0.9)} H${r1(x + 0.02 * s)} Z`;
  return `<path d="${back}" fill="${color}" opacity="0.55"/><path d="${front}" fill="${color}" stroke="${color}" stroke-width="1" stroke-linejoin="round"/>`;
}

function fileIcon(x, y, s, color) {
  const p = (fx, fy) => `${r1(x + fx * s)},${r1(y + fy * s)}`;
  const body =
    `M${p(0.2, 0.08)} H${r1(x + 0.6 * s)} L${p(0.84, 0.32)} V${r1(y + 0.84 * s)} ` +
    `Q${p(0.84, 0.94)} ${p(0.74, 0.94)} H${r1(x + 0.3 * s)} Q${p(0.2, 0.94)} ${p(0.2, 0.84)} Z`;
  const fold = `M${p(0.6, 0.08)} V${r1(y + 0.32 * s)} H${r1(x + 0.84 * s)}`;
  return (
    `<path d="${body}" fill="${color}" fill-opacity="0.18" stroke="${color}" stroke-width="1.3" stroke-linejoin="round"/>` +
    `<path d="${fold}" fill="none" stroke="${color}" stroke-width="1.3" stroke-linejoin="round"/>`
  );
}

function buildSvg({ roots, opts, collapsed, title, counts }) {
  const t = THEMES[opts.theme] || THEMES.dark;
  const fs = opts.fontSize;
  const rowH = Math.round(fs * 1.8);
  const indent = Math.round(fs * 1.55);
  const icon = opts.icons ? Math.round(fs * 1.15) : 0;
  const gap = opts.icons ? Math.round(fs * 0.55) : 0;
  const padX = Math.round(fs * 1.6);
  const padY = Math.round(fs * 1.1);
  const barH = opts.chrome ? Math.round(fs * 2.6) : 0;
  const frame = opts.frame ? Math.round(fs * 3.4) : 0;
  const radius = 10;
  const commentSize = r1(fs * 0.93);
  const smallSize = r1(fs * 0.86);

  const rows = flatten(roots, collapsed);

  let nameEnd = 0;
  let commentW = 0;
  let sizeW = 0;
  const items = rows.map((row) => {
    const n = row.node;
    const x = padX + row.depth * indent;
    const textX = x + icon + gap;
    const weight = n.isDir ? 600 : 400;
    let extra = n.link ? ` → ${n.link}` : '';
    if (row.isCollapsed || n.truncated) extra += ' …';
    const end = textX + measure(n.name, fs, weight) + (extra ? measure(extra, fs) : 0);
    nameEnd = Math.max(nameEnd, end);
    const comment = opts.comments && n.comment ? n.comment : '';
    if (comment) commentW = Math.max(commentW, measure(comment, commentSize));
    const size = opts.sizes && n.size ? n.size : '';
    if (size) sizeW = Math.max(sizeW, measure(size, smallSize));
    return { ...row, x, textX, weight, extra, comment, size };
  });

  const commentX = nameEnd + fs * 2.2;
  let right = commentW ? commentX + commentW : nameEnd;
  const sizeRight = sizeW ? right + fs * 2.2 + sizeW : right;
  const summaryText = opts.summary && rows.length ? `${counts.dirs} directories, ${counts.files} files` : '';
  const minW = Math.max(320, opts.chrome ? measure(title, smallSize) + 180 : 0);
  const cardW = Math.ceil(Math.max(sizeRight + padX, minW));
  const bodyH = Math.max(rows.length, 1) * rowH + (summaryText ? Math.round(rowH * 1.25) : 0);
  const cardH = barH + padY * 2 + bodyH;
  const W = cardW + frame * 2;
  const H = cardH + frame * 2;

  const out = [];
  out.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${esc(FONT)}">`,
  );
  out.push(
    '<defs>' +
      `<linearGradient id="pt-frame" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${t.frame[0]}"/><stop offset="1" stop-color="${t.frame[1]}"/></linearGradient>` +
      '<filter id="pt-shadow" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="12" stdDeviation="16" flood-color="#000" flood-opacity="0.28"/></filter>' +
      '</defs>',
  );
  if (frame) out.push(`<rect width="${W}" height="${H}" fill="url(#pt-frame)"/>`);
  out.push(`<g transform="translate(${frame},${frame})">`);
  out.push(
    `<rect width="${cardW}" height="${cardH}" rx="${radius}" fill="${t.bg}"${frame ? ' filter="url(#pt-shadow)"' : ''}/>`,
  );
  out.push(
    `<rect x="0.5" y="0.5" width="${cardW - 1}" height="${cardH - 1}" rx="${radius - 0.5}" fill="none" stroke="${t.border}"/>`,
  );

  if (opts.chrome) {
    const bar =
      `M0.5,${barH} V${radius} Q0.5,0.5 ${radius},0.5 H${cardW - radius} ` +
      `Q${cardW - 0.5},0.5 ${cardW - 0.5},${radius} V${barH} Z`;
    out.push(`<path d="${bar}" fill="${t.bar}"/>`);
    out.push(`<line x1="0" y1="${barH - 0.5}" x2="${cardW}" y2="${barH - 0.5}" stroke="${t.border}"/>`);
    const cy = barH / 2;
    const dot = Math.max(5, Math.round(fs * 0.42));
    ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => {
      out.push(`<circle cx="${padX * 0.8 + dot + i * dot * 3.2}" cy="${cy}" r="${dot}" fill="${c}"/>`);
    });
    out.push(
      `<text x="${cardW / 2}" y="${cy}" text-anchor="middle" dominant-baseline="central" font-size="${smallSize}" fill="${t.muted}">${esc(title)}</text>`,
    );
  }

  out.push(`<g transform="translate(0,${barH + padY})">`);

  const lineX = (level) => padX + (level - 1) * indent + (icon ? icon / 2 : 3);
  const stroke = `stroke="${t.line}" stroke-width="1.2" fill="none" stroke-linecap="round"`;

  if (!rows.length) {
    out.push(
      `<text x="${padX}" y="${rowH / 2}" dominant-baseline="central" font-size="${fs}" fill="${t.muted}">tree 출력을 붙여넣어 보세요</text>`,
    );
  }

  items.forEach((it, i) => {
    const n = it.node;
    const top = i * rowH;
    const mid = top + rowH / 2;
    const dirAttr = n.isDir && n.children.length ? ` data-dir="${esc(n.path)}"` : '';
    out.push(`<rect class="hit"${dirAttr} x="4" y="${top}" width="${cardW - 8}" height="${rowH}" rx="5" fill="transparent"/>`);

    if (opts.lines && it.depth > 0) {
      for (let l = 1; l < it.depth; l++) {
        if (it.guides[l - 1]) {
          const lx = r1(lineX(l));
          out.push(`<path d="M${lx},${top} V${top + rowH}" ${stroke}/>`);
        }
      }
      const lx = r1(lineX(it.depth));
      const end = r1(it.x - (icon ? 4 : 6));
      const rr = Math.min(5, (end - lx) / 2);
      if (it.last) {
        out.push(`<path d="M${lx},${top} V${r1(mid - rr)} Q${lx},${r1(mid)} ${r1(lx + rr)},${r1(mid)} H${end}" ${stroke}/>`);
      } else {
        out.push(`<path d="M${lx},${top} V${top + rowH} M${lx},${r1(mid)} H${end}" ${stroke}/>`);
      }
    }
    // 펼친 폴더 아이콘 아래에서 첫 자식까지 이어지는 선
    if (opts.lines && n.children.length && !it.isCollapsed) {
      const lx = r1(lineX(it.depth + 1));
      out.push(`<path d="M${lx},${r1(mid + (icon ? icon / 2 + 1 : fs * 0.55))} V${top + rowH}" ${stroke}/>`);
    }

    if (icon) {
      const iy = r1(mid - icon / 2);
      out.push(
        n.isDir
          ? folderIcon(it.x, iy, icon, t.folder, n.children.length > 0 && !it.isCollapsed)
          : fileIcon(it.x, iy, icon, fileColor(n.name, t)),
      );
    }

    const hidden = n.name.startsWith('.') && n.name !== '.';
    const nameFill = n.isDir ? t.dir : hidden ? t.muted : t.text;
    out.push(
      `<text x="${r1(it.textX)}" y="${r1(mid)}" dominant-baseline="central" font-size="${fs}" font-weight="${it.weight}" fill="${nameFill}">` +
        esc(n.name) +
        (it.extra ? `<tspan font-weight="400" fill="${t.muted}">${esc(it.extra)}</tspan>` : '') +
        '</text>',
    );
    if (it.comment) {
      out.push(
        `<text x="${r1(commentX)}" y="${r1(mid)}" dominant-baseline="central" font-size="${commentSize}" fill="${t.muted}">${esc(it.comment)}</text>`,
      );
    }
    if (it.size) {
      out.push(
        `<text x="${r1(sizeRight)}" y="${r1(mid)}" text-anchor="end" dominant-baseline="central" font-size="${smallSize}" fill="${t.muted}" opacity="0.85">${esc(it.size)}</text>`,
      );
    }
  });

  if (summaryText) {
    const y = rows.length * rowH + Math.round(rowH * 0.75);
    out.push(
      `<text x="${padX}" y="${y}" dominant-baseline="central" font-size="${smallSize}" fill="${t.muted}">${esc(summaryText)}</text>`,
    );
  }

  out.push('</g></g></svg>');
  return { svg: out.join(''), width: W, height: H };
}

/** 화면에 보이는 그대로(접힌 폴더 포함) tree 형식 텍스트로. 주석은 한 열에 맞춘다. */
function toText(roots, opts, collapsed) {
  const flat = flatten(roots, collapsed);
  const sizeW = Math.max(0, ...flat.map((r) => (r.node.size || '').length));
  const rows = flat.map((r) => {
    const n = r.node;
    let prefix = '';
    if (r.depth > 0) prefix = r.guides.map((g) => (g ? '│   ' : '    ')).join('') + (r.last ? '└── ' : '├── ');
    const size = opts.sizes && n.size ? `[${n.size.padStart(sizeW)}]  ` : '';
    const slash = n.isDir && n.name !== '.' && !n.name.endsWith('/') ? '/' : '';
    const link = n.link ? ` -> ${n.link}` : '';
    return { head: prefix + size + n.name + slash + link, comment: opts.comments ? n.comment : null };
  });
  const width = Math.max(0, ...rows.filter((r) => r.comment).map((r) => r.head.length));
  return rows
    .map((r) => (r.comment ? `${r.head}${' '.repeat(width - r.head.length + 2)}# ${r.comment}` : r.head))
    .join('\n');
}
