// 화면 조작, 저장, 공유, 내보내기.
// index.html 을 파일로 바로 열어도 동작하도록 모듈 대신 일반 스크립트를 쓴다.
// parse.js → render.js → main.js 순서로 불러오며, 앞 파일의 함수를 전역으로 쓴다.

const SAMPLE = `.
├── [4.0K]  src                    # 앱 소스
│   ├── [4.0K]  components
│   │   ├── [1.2K]  Button.tsx
│   │   └── [ 860]  TreeView.tsx     # 미리보기 렌더링
│   ├── [4.0K]  lib
│   │   ├── [2.3K]  parse.ts         # tree 출력 파서
│   │   └── [ 940]  export.ts
│   ├── [ 512]  index.css
│   └── [1.1K]  main.tsx             # 진입점
├── [4.0K]  public
│   └── [ 15K]  favicon.svg
├── [ 120]  .gitignore
├── [ 682]  package.json
├── [1.4K]  README.md
└── [ 410]  tsconfig.json

3 directories, 11 files`;

const DEFAULT_OPTS = {
  theme: 'dark',
  title: '',
  fontSize: 14,
  exclude: 'node_modules, .git, dist, build, .next, __pycache__, .venv, target',
  maxDepth: 0,
  sizes: true,
  comments: true,
  icons: true,
  lines: true,
  chrome: true,
  frame: true,
  summary: true,
  dirsFirst: false,
};
const STORAGE_KEY = 'prettree:v1';

const $ = (sel) => document.querySelector(sel);
const input = $('#input');
const preview = $('#preview');
const stats = $('#stats');

const state = { text: '', opts: { ...DEFAULT_OPTS }, collapsed: new Set() };
let current = null;

// ---------- 렌더링 ----------

function build() {
  const roots = filterTree(parseTree(state.text), state.opts);
  if (state.opts.dirsFirst) sortDirsFirst(roots);
  return roots;
}

function titleFor(roots) {
  const custom = state.opts.title.trim();
  if (custom) return custom;
  if (roots.length === 1 && roots[0].name !== '.') return roots[0].name;
  return 'project';
}

function render() {
  const roots = build();
  const counts = countTree(roots);
  const title = titleFor(roots);
  current = { roots, title, ...buildSvg({ roots, opts: state.opts, collapsed: state.collapsed, title, counts }) };
  preview.innerHTML = current.svg;
  stats.textContent = roots.length ? `폴더 ${counts.dirs} · 파일 ${counts.files}` : '';
  save();
}

let timer;
function scheduleRender() {
  clearTimeout(timer);
  timer = setTimeout(render, 80);
}

// ---------- 저장 / 공유 ----------

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ t: state.text, o: state.opts }));
  } catch {
    /* 저장 공간이 없으면 무시 */
  }
}

const toB64 = (buf) =>
  btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function encodeState() {
  const json = JSON.stringify({ t: state.text, o: state.opts, c: [...state.collapsed] });
  const stream = new Blob([json]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  return toB64(await new Response(stream).arrayBuffer());
}

async function decodeState(s) {
  const stream = new Blob([fromB64(s)]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return JSON.parse(await new Response(stream).text());
}

function applySaved(data) {
  if (typeof data?.t === 'string') state.text = data.t;
  if (data?.o) state.opts = { ...DEFAULT_OPTS, ...data.o };
  if (Array.isArray(data?.c)) state.collapsed = new Set(data.c);
}

async function load() {
  const hash = location.hash.match(/^#s=(.+)$/);
  if (hash) {
    try {
      applySaved(await decodeState(hash[1]));
      return;
    } catch {
      toast('공유 링크를 읽지 못했어요');
    }
  }
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved) {
      applySaved(saved);
      return;
    }
  } catch {
    /* 무시 */
  }
  state.text = SAMPLE;
}

// ---------- 내보내기 ----------

function fileBase() {
  return current.title.replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '') || 'tree';
}

function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function pngBlob(scale = 2) {
  const { svg, width, height } = current;
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
      img.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = height * scale;
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function copyText(text, message) {
  try {
    await navigator.clipboard.writeText(text);
    toast(message);
  } catch {
    toast('클립보드에 접근하지 못했어요');
  }
}

const actions = {
  async copyPng() {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob() })]);
      toast('이미지를 복사했어요');
    } catch {
      toast('이미지 복사를 지원하지 않는 브라우저예요. PNG 저장을 써 주세요');
    }
  },
  async savePng() {
    download(await pngBlob(), `${fileBase()}.png`);
  },
  saveSvg() {
    download(new Blob([current.svg], { type: 'image/svg+xml' }), `${fileBase()}.svg`);
  },
  copyText() {
    copyText(toText(current.roots, state.opts, state.collapsed), '텍스트를 복사했어요');
  },
  async share() {
    const url = `${location.origin}${location.pathname}#s=${await encodeState()}`;
    history.replaceState(null, '', url);
    copyText(url, '공유 링크를 복사했어요');
  },
  expand() {
    state.collapsed.clear();
    render();
  },
  collapse() {
    state.collapsed = new Set(allDirPaths(current.roots));
    render();
  },
  sample() {
    state.text = input.value = SAMPLE;
    state.collapsed.clear();
    render();
  },
  clear() {
    state.text = input.value = '';
    state.collapsed.clear();
    render();
    input.focus();
  },
};

// ---------- UI ----------

let toastTimer;
function toast(message) {
  const el = $('#toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
}

function buildThemePicker() {
  const wrap = $('#themes');
  for (const [key, t] of Object.entries(THEMES)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'swatch';
    b.dataset.theme = key;
    b.title = t.label;
    b.style.setProperty('--a', t.frame[0]);
    b.style.setProperty('--b', t.bg);
    b.style.setProperty('--c', t.folder);
    b.innerHTML = `<i></i><span>${t.label}</span>`;
    wrap.append(b);
  }
  wrap.addEventListener('click', (e) => {
    const b = e.target.closest('[data-theme]');
    if (!b) return;
    state.opts.theme = b.dataset.theme;
    syncControls();
    render();
  });
}

function updateOutputs() {
  $('#fsOut').textContent = `${state.opts.fontSize}px`;
  $('#depthOut').textContent = state.opts.maxDepth ? `${state.opts.maxDepth}단계` : '전체';
}

function syncControls() {
  input.value = state.text;
  for (const el of document.querySelectorAll('[data-opt]')) {
    const v = state.opts[el.dataset.opt];
    if (el.type === 'checkbox') el.checked = Boolean(v);
    else el.value = v;
  }
  updateOutputs();
  for (const b of document.querySelectorAll('[data-theme]')) {
    b.setAttribute('aria-pressed', String(b.dataset.theme === state.opts.theme));
  }
}

function bind() {
  input.addEventListener('input', () => {
    state.text = input.value;
    scheduleRender();
  });

  for (const el of document.querySelectorAll('[data-opt]')) {
    el.addEventListener('input', () => {
      const key = el.dataset.opt;
      state.opts[key] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? Number(el.value) : el.value;
      updateOutputs();
      scheduleRender();
    });
  }

  for (const el of document.querySelectorAll('[data-action]')) {
    el.addEventListener('click', () => actions[el.dataset.action]());
  }

  preview.addEventListener('click', (e) => {
    const hit = e.target.closest('[data-dir]');
    if (!hit) return;
    const path = hit.dataset.dir;
    if (state.collapsed.has(path)) state.collapsed.delete(path);
    else state.collapsed.add(path);
    render();
  });

  // 입력칸에서 Tab 키는 포커스 이동 대신 공백 4칸 들여쓰기로 쓴다.
  input.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    e.preventDefault();
    document.execCommand('insertText', false, '    ');
  });
}

load().then(() => {
  buildThemePicker();
  syncControls();
  bind();
  render();
  // 글자 폭을 재서 배치하므로, 글꼴이 늦게 잡히면 한 번 더 그린다.
  document.fonts?.ready.then(render);
});
