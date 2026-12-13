// tree 출력(또는 들여쓰기 목록)을 노드 트리로 바꾼다.
//
// 지원하는 입력
//   - tree / tree -h / tree -F / tree --charset ascii 출력
//   - 공백 들여쓰기나 "- " 글머리표로 만든 목록
//   - 줄 끝 주석: "src   # 설명", "src  // 설명", "src  <- 설명"

const ANSI_RE = /\x1b\[[0-9;]*m/g;
const SUMMARY_RE = /^\d+\s+director(y|ies)(,\s*\d+\s+files?)?$/i;
// 연결선 문자. "-"와 "+"는 파일명 첫 글자일 수 있어서(-foo, +page.svelte) 뒤에 선이 이어질 때만 접두어로 본다.
const PREFIX_RE = /^(?:[\s │├└─┃┣┗━|`\\]|\+(?=[-─])|[-─]{2,}|-(?=\s))*/;
const CONNECTOR_RE = /[├└┣┗|`\\]|[-─]{2}|\+[-─]/;
// Windows cmd의 tree /F 머리말
const HEADER_RE = /^(Folder PATH listing|Volume serial number|폴더 PATH|볼륨 일련 번호)/i;

function parseEntry(text) {
  let s = text.trim();

  let size = null;
  // tree -h 는 "[4.0K]  name", -ph 등은 "[drwxr-xr-x user 4.0K]  name" 처럼 나온다.
  // Next.js 의 "[id]", "[turbopack]_runtime.js" 같은 이름과 헷갈리지 않도록
  // 대괄호 뒤에 공백과 이름이 오고, 안쪽이 크기이거나 여러 토큰일 때만 메타 정보로 본다.
  const bracket = s.match(/^\[([^\]]*)\]\s+(?=\S)/);
  if (bracket) {
    const tokens = bracket[1].trim().split(/\s+/);
    const last = tokens[tokens.length - 1];
    const sizeLike = /^\d[\d.,]*[KMGTPE]?i?B?$/i.test(last);
    if (sizeLike || tokens.length > 1) {
      size = sizeLike ? last : null;
      s = s.slice(bracket[0].length);
    }
  }

  let comment = null;
  const c = s.match(/\s+(?:#|\/\/|<-+|←)\s*(.*)$/);
  if (c) {
    comment = c[1].trim() || null;
    s = s.slice(0, c.index);
  }

  let link = null;
  const l = s.match(/\s+->\s+(.+)$/);
  if (l) {
    link = l[1].trim();
    s = s.slice(0, l.index);
  }

  let explicitDir = false;
  if (s.length > 1 && /[\\/]$/.test(s)) {
    explicitDir = true;
    s = s.slice(0, -1);
  }

  // Windows tree 의 최상위 "C:." 는 현재 폴더 "." 와 같다.
  if (/^[a-z]:\.?$/i.test(s)) s = '.';

  return { name: s, size, comment, link, explicitDir, children: [] };
}

function parseTree(input) {
  const lines = input
    .replace(ANSI_RE, '')
    .replace(/\r\n?/g, '\n')
    .replace(/\t/g, '    ')
    .split('\n');

  const entries = [];
  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed || SUMMARY_RE.test(trimmed) || HEADER_RE.test(trimmed) || trimmed.startsWith('```')) continue;
    const prefix = raw.match(PREFIX_RE)[0];
    const rest = raw.slice(prefix.length);
    if (!rest.trim()) continue;
    entries.push({
      prefix,
      rest,
      tree: CONNECTOR_RE.test(prefix),
      indent: raw.match(/^[  ]*/)[0].length,
    });
  }

  // 연결선이 한 줄이라도 있으면 tree 출력으로 보고 모든 줄을 4칸 단위로 읽는다.
  // (Windows tree /F 는 파일 줄에 연결선 없이 공백만 있다.)
  const treeMode = entries.some((e) => e.tree);

  // 들여쓰기 목록: 가장 얕은 들여쓰기를 0으로 두고, 가장 작은 차이를 한 단계로 본다.
  const plain = entries.filter((e) => !e.tree);
  const base = plain.length ? Math.min(...plain.map((e) => e.indent)) : 0;
  const steps = plain.map((e) => e.indent - base).filter((n) => n > 0);
  const unit = steps.length ? Math.min(...steps) : 2;

  const top = { depth: -1, path: '', children: [] };
  const stack = [top];
  const used = new Set();

  for (const e of entries) {
    const node = parseEntry(e.rest);
    if (!node.name) continue;
    // Windows tree 는 폴더에만 "+---", "├───" 를 붙인다(파일은 연결선 없음). 빈 폴더도 폴더로 보이게 한다.
    if (/[-─]{3}$/.test(e.prefix)) node.explicitDir = true;
    const depth = treeMode ? Math.round(e.prefix.length / 4) : Math.round((e.indent - base) / unit);
    while (stack[stack.length - 1].depth >= depth) stack.pop();
    const parent = stack[stack.length - 1];

    let path = `${parent.path}/${node.name}`;
    for (let n = 2; used.has(path); n++) path = `${parent.path}/${node.name}#${n}`;
    used.add(path);

    node.depth = depth;
    node.path = path;
    parent.children.push(node);
    stack.push(node);
  }

  const finalize = (nodes) => {
    for (const n of nodes) {
      finalize(n.children);
      n.isDir = n.explicitDir || n.children.length > 0 || n.name === '.' || n.name === '~';
    }
  };
  finalize(top.children);

  return top.children;
}

function globToRegExp(glob) {
  const body = glob.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.');
  return new RegExp(`^${body}$`, 'i');
}

/**
 * 제외 패턴에 맞는 항목을 빼고, maxDepth보다 깊은 항목은 잘라낸다.
 * 잘린 폴더는 truncated로 표시해 "…"를 붙인다. maxDepth가 0이면 깊이 제한 없음.
 */
function filterTree(roots, { exclude = '', maxDepth = 0 } = {}) {
  const patterns = exclude
    .split(/[,\n]+/)
    .map((s) => s.trim().replace(/\/$/, ''))
    .filter(Boolean)
    .map(globToRegExp);
  const keep = (n) => !patterns.some((re) => re.test(n.name));
  const walk = (nodes, depth) =>
    nodes.filter(keep).map((n) => {
      const cut = maxDepth > 0 && depth >= maxDepth && n.children.length > 0;
      return { ...n, truncated: cut, children: cut ? [] : walk(n.children, depth + 1) };
    });
  return walk(roots, 0);
}

/** 폴더를 위로. 같은 종류끼리는 원래 순서를 지킨다. */
function sortDirsFirst(nodes) {
  nodes.sort((a, b) => Number(b.isDir) - Number(a.isDir));
  for (const n of nodes) sortDirsFirst(n.children);
  return nodes;
}

/** tree처럼 최상위 폴더는 빼고 센다. */
function countTree(roots) {
  let dirs = 0;
  let files = 0;
  const walk = (nodes, isRoot) => {
    for (const n of nodes) {
      if (n.isDir) {
        if (!isRoot) dirs++;
      } else files++;
      walk(n.children, false);
    }
  };
  walk(roots, true);
  return { dirs, files };
}

function allDirPaths(roots) {
  const out = [];
  const walk = (nodes, isRoot) => {
    for (const n of nodes) {
      if (n.isDir && n.children.length && !isRoot) out.push(n.path);
      walk(n.children, false);
    }
  };
  walk(roots, true);
  return out;
}
