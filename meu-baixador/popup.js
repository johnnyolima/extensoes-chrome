'use strict';

const $ = (s, r = document) => r.querySelector(s);

const DEFAULTS = { folder: 'imagens', saveAs: false, columns: 2, showUrl: true, hideBroken: true };

const SORTS = [
  { label: 'Ordem da página', fn: (a, b) => a.order - b.order },
  { label: 'Maiores dimensões primeiro', fn: (a, b) => b.w * b.h - a.w * a.h || a.order - b.order },
  { label: 'Menores dimensões primeiro', fn: (a, b) => a.w * a.h - b.w * b.h || a.order - b.order },
  { label: 'Arquivo mais pesado primeiro', fn: (a, b) => (b.bytes ?? -1) - (a.bytes ?? -1) || a.order - b.order },
  { label: 'Arquivo mais leve primeiro', fn: (a, b) => (a.bytes ?? Infinity) - (b.bytes ?? Infinity) || a.order - b.order },
  { label: 'Por tipo', fn: (a, b) => (a.type || '~').localeCompare(b.type || '~') || a.order - b.order },
  { label: 'Por URL (A–Z)', fn: (a, b) => a.url.localeCompare(b.url) },
];

const TYPE_LABEL = {
  jpeg: 'JPG', jpg: 'JPG', pjpeg: 'JPG', png: 'PNG', apng: 'PNG', gif: 'GIF', webp: 'WEBP',
  'svg+xml': 'SVG', svg: 'SVG', avif: 'AVIF', bmp: 'BMP', 'x-icon': 'ICO',
  'vnd.microsoft.icon': 'ICO', ico: 'ICO', tiff: 'TIFF', tif: 'TIFF',
};
const EXT = { JPG: 'jpg', PNG: 'png', GIF: 'gif', WEBP: 'webp', SVG: 'svg', AVIF: 'avif', BMP: 'bmp', ICO: 'ico', TIFF: 'tiff' };
const OTHER = 'OUTRO';

const state = {
  images: [],
  visible: [],
  settings: { ...DEFAULTS },
  sort: 0,
  lastClicked: null,
  filters: { minW: 0, minH: 0, maxW: 0, maxH: 0, hiddenTypes: new Set(), layout: 'all', url: '', regex: false },
};

/* ---------- roda DENTRO da página: coleta todas as URLs de imagem ---------- */
function collectImages() {
  const out = [];
  const seen = new Set();
  const add = (u) => {
    if (!u || typeof u !== 'string') return;
    u = u.trim();
    if (!u) return;
    if (u.startsWith('data:')) {
      if (!u.startsWith('data:image/')) return;
    } else {
      try { u = new URL(u, document.baseURI).href; } catch { return; }
      if (!/^(https?|file):/.test(u)) return;
    }
    if (!seen.has(u)) { seen.add(u); out.push(u); }
  };
  const fromSrcset = (s) => s && s.split(/,\s+/).forEach((p) => add(p.trim().split(/\s+/)[0]));
  const fromCss = (v) => {
    if (!v || v === 'none' || !v.includes('url(')) return;
    for (const m of v.matchAll(/url\((['"]?)(.*?)\1\)/g)) add(m[2]);
  };

  document.querySelectorAll('img').forEach((img) => {
    add(img.currentSrc || img.src);
    fromSrcset(img.srcset);
    ['src', 'lazySrc', 'original', 'lazy', 'url'].forEach((k) => add(img.dataset[k]));
    fromSrcset(img.dataset.srcset);
  });
  document.querySelectorAll('source[srcset]').forEach((s) => fromSrcset(s.srcset));
  document.querySelectorAll('video[poster]').forEach((v) => add(v.poster));
  document.querySelectorAll('input[type=image]').forEach((i) => add(i.src));
  document.querySelectorAll('image').forEach((i) =>
    add(i.getAttribute('href') || i.getAttribute('xlink:href')));
  document.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"]').forEach((l) => add(l.href));
  document.querySelectorAll('meta[property="og:image"], meta[name="twitter:image"]').forEach((m) => add(m.content));
  document.querySelectorAll('a[href]').forEach((a) => {
    if (/\.(jpe?g|png|gif|webp|svg|avif|bmp|ico)(\?|#|$)/i.test(a.href)) add(a.href);
  });

  // imagens de fundo via CSS (inclusive ::before e ::after)
  for (const el of document.querySelectorAll('*')) {
    const cs = getComputedStyle(el);
    fromCss(cs.backgroundImage);
    fromCss(cs.listStyleImage);
    fromCss(cs.borderImageSource);
    for (const p of ['::before', '::after']) {
      const ps = getComputedStyle(el, p);
      fromCss(ps.backgroundImage);
      fromCss(ps.content);
    }
  }

  // SVGs desenhados direto no HTML viram data URI
  document.querySelectorAll('svg').forEach((svg) => {
    if (svg.parentElement && svg.parentElement.closest('svg')) return;
    const r = svg.getBoundingClientRect();
    if (!r.width || !r.height) return;
    try {
      const clone = svg.cloneNode(true);
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      if (!clone.getAttribute('width')) clone.setAttribute('width', Math.round(r.width));
      if (!clone.getAttribute('height')) clone.setAttribute('height', Math.round(r.height));
      const xml = new XMLSerializer().serializeToString(clone);
      add('data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(xml))));
    } catch { /* ignora */ }
  });

  return out;
}

/* ---------- utilitários ---------- */
function guessType(url) {
  const m = url.match(/^data:image\/([a-z0-9.+-]+)/i);
  if (m) return TYPE_LABEL[m[1].toLowerCase()] || null;
  try {
    const ext = new URL(url).pathname.match(/\.([a-z0-9]+)$/i);
    if (ext) return TYPE_LABEL[ext[1].toLowerCase()] || null;
  } catch { /* ignora */ }
  return null;
}

function setTypeFromMime(img, mime) {
  const m = (mime || '').match(/^image\/([a-z0-9.+-]+)/i);
  if (m && TYPE_LABEL[m[1].toLowerCase()]) img.type = TYPE_LABEL[m[1].toLowerCase()];
}

function dataUriBytes(url) {
  if (!url.startsWith('data:')) return null;
  const i = url.indexOf(',');
  const body = url.slice(i + 1);
  if (/;base64/i.test(url.slice(0, i))) {
    const pad = body.endsWith('==') ? 2 : body.endsWith('=') ? 1 : 0;
    return Math.floor(body.length * 3 / 4) - pad;
  }
  try { return new Blob([decodeURIComponent(body)]).size; } catch { return body.length; }
}

function formatBytes(b) {
  if (b == null) return '-';
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${Math.round(b / 1024)} KB`;
  return `${(b / 1024 / 1024).toFixed(1)} MB`;
}

function sanitize(s) {
  return (s || '').replace(/[\\/:*?"<>|\x00-\x1f~]/g, '_').replace(/^[.\s]+|[.\s]+$/g, '');
}

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 2200);
}

let renderTimer;
function scheduleRender() {
  clearTimeout(renderTimer);
  renderTimer = setTimeout(render, 60);
}

/* ---------- cartões ---------- */
function makeImage(url, order) {
  const img = {
    url, order, type: guessType(url), w: 0, h: 0, bytes: dataUriBytes(url),
    loaded: false, broken: false, selected: false,
  };
  const el = document.createElement('div');
  el.className = 'card';
  el.innerHTML = `
    <div class="check">✓</div>
    <div class="badges"><span class="b-type"></span><span class="b-dim"></span><span class="b-size"></span></div>
    <div class="thumb"><img alt=""></div>
    <div class="url"></div>
    <div class="actions">
      <button data-act="open" title="Abrir em nova aba">↗</button>
      <button data-act="copy" title="Copiar URL">⧉</button>
      <button data-act="download" title="Baixar só esta">⤓</button>
    </div>`;
  const thumb = el.querySelector('img');
  thumb.addEventListener('load', () => {
    img.w = thumb.naturalWidth;
    img.h = thumb.naturalHeight;
    img.loaded = true;
    updateBadges(img);
    scheduleRender();
  });
  thumb.addEventListener('error', () => {
    img.broken = true;
    el.classList.add('broken');
    scheduleRender();
  });
  thumb.src = url;
  el.querySelector('.url').textContent = url.startsWith('data:') ? url.slice(0, 50) + '…' : url;
  el.title = url.startsWith('data:') ? 'Imagem embutida (data URI)' : url;
  el.addEventListener('click', (e) => onCardClick(e, img));
  img.el = el;
  updateBadges(img);
  return img;
}

function updateBadges(img) {
  const b = img.el;
  b.querySelector('.b-type').textContent = img.type || '?';
  const dim = b.querySelector('.b-dim');
  dim.textContent = img.loaded ? `${img.w}x${img.h}` : '…';
  b.querySelector('.b-size').textContent = formatBytes(img.bytes);
}

/* ---------- busca peso e tipo real do arquivo ---------- */
async function fetchMeta(img) {
  try {
    let res = await fetch(img.url, { method: 'HEAD', cache: 'force-cache' });
    const len = res.ok && res.headers.get('content-length');
    if (len) {
      img.bytes = Number(len);
      setTypeFromMime(img, res.headers.get('content-type'));
    } else {
      res = await fetch(img.url, { cache: 'force-cache' });
      if (res.ok) {
        const blob = await res.blob();
        img.bytes = blob.size;
        setTypeFromMime(img, blob.type || res.headers.get('content-type'));
      }
    }
  } catch { /* servidor bloqueou: fica "-" */ }
  updateBadges(img);
  scheduleRender();
}

async function loadMeta(images) {
  const queue = images.filter((i) => !i.url.startsWith('data:'));
  const worker = async () => { while (queue.length) await fetchMeta(queue.shift()); };
  await Promise.all(Array.from({ length: 6 }, worker));
}

/* ---------- filtros e renderização ---------- */
function passes(img) {
  const f = state.filters;
  if (img.broken && state.settings.hideBroken) return false;
  if ((f.minW || f.minH || f.maxW || f.maxH || f.layout !== 'all') && !img.loaded) return false;
  if (f.minW && img.w < f.minW) return false;
  if (f.minH && img.h < f.minH) return false;
  if (f.maxW && img.w > f.maxW) return false;
  if (f.maxH && img.h > f.maxH) return false;
  if (f.hiddenTypes.has(img.type || OTHER)) return false;
  if (f.layout !== 'all') {
    const r = img.w / img.h;
    if (f.layout === 'square' && Math.abs(r - 1) > 0.05) return false;
    if (f.layout === 'wide' && r <= 1.05) return false;
    if (f.layout === 'tall' && r >= 0.95) return false;
  }
  if (f.url) {
    if (f.regex) {
      try { if (!new RegExp(f.url, 'i').test(img.url)) return false; } catch { /* regex inválida: ignora */ }
    } else if (!img.url.toLowerCase().includes(f.url.toLowerCase())) return false;
  }
  return true;
}

function render() {
  const grid = $('#grid');
  const sorted = [...state.images].sort(SORTS[state.sort].fn);
  state.visible = [];
  for (const img of sorted) {
    const ok = passes(img);
    img.el.hidden = !ok;
    img.el.classList.toggle('selected', img.selected);
    if (ok) state.visible.push(img);
    grid.append(img.el);
  }

  const total = state.images.length;
  const vis = state.visible.length;
  $('#count').textContent = vis === total
    ? `${total} ${total === 1 ? 'imagem encontrada' : 'imagens encontradas'}`
    : `${vis} de ${total} imagens`;

  const sel = state.visible.filter((i) => i.selected).length;
  const dl = $('#download');
  dl.textContent = `Baixar (${sel})`;
  dl.disabled = !sel;
  $('#selectAll').textContent = sel && sel === vis ? 'Desmarcar tudo' : 'Selecionar tudo';
  $('#selectAll').disabled = !vis;

  const empty = $('#empty');
  if (!vis && total) {
    empty.textContent = 'Nenhuma imagem passa pelos filtros atuais.';
    empty.hidden = false;
  } else if (!total) {
    empty.hidden = false;
  } else {
    empty.hidden = true;
  }

  renderTypeList();
  updateFilterIndicators();
}

function renderTypeList() {
  const counts = new Map();
  for (const img of state.images) {
    const t = img.type || OTHER;
    counts.set(t, (counts.get(t) || 0) + 1);
  }
  const list = $('#typeList');
  const key = [...counts].map(([t, n]) => `${t}${n}`).join('|') + [...state.filters.hiddenTypes].join();
  if (list.dataset.key === key) return;
  list.dataset.key = key;
  list.replaceChildren();
  if (!counts.size) { list.textContent = 'Nenhum tipo ainda'; return; }
  [...counts.keys()].sort().forEach((t) => {
    const label = document.createElement('label');
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = !state.filters.hiddenTypes.has(t);
    cb.addEventListener('change', () => {
      if (cb.checked) state.filters.hiddenTypes.delete(t); else state.filters.hiddenTypes.add(t);
      saveFilters();
      render();
    });
    const n = document.createElement('span');
    n.className = 'count';
    n.textContent = counts.get(t);
    label.append(cb, ` ${t === OTHER ? 'Outro / desconhecido' : t}`, n);
    list.append(label);
  });
}

function updateFilterIndicators() {
  const f = state.filters;
  $('#ddSize .dd-btn').classList.toggle('active', !!(f.minW || f.minH || f.maxW || f.maxH));
  $('#ddType .dd-btn').classList.toggle('active', f.hiddenTypes.size > 0);
  $('#ddLayout .dd-btn').classList.toggle('active', f.layout !== 'all');
  $('#ddUrl .dd-btn').classList.toggle('active', !!f.url);
  $('#ddSort .dd-btn').classList.toggle('active', state.sort !== 0);
}

/* ---------- interação ---------- */
async function onCardClick(e, img) {
  const act = e.target.closest('[data-act]')?.dataset.act;
  if (act) {
    e.stopPropagation();
    if (act === 'open') {
      let url = img.url;
      if (url.startsWith('data:')) url = URL.createObjectURL(await (await fetch(url)).blob());
      chrome.tabs.create({ url, active: false });
      toast('Aberta em uma nova aba');
    } else if (act === 'copy') {
      await navigator.clipboard.writeText(img.url);
      toast('URL copiada');
    } else if (act === 'download') {
      downloadImages([img]);
    }
    return;
  }

  if (e.shiftKey && state.lastClicked) {
    const a = state.visible.indexOf(state.lastClicked);
    const b = state.visible.indexOf(img);
    if (a !== -1 && b !== -1) {
      const value = state.lastClicked.selected;
      const [from, to] = a < b ? [a, b] : [b, a];
      for (let i = from; i <= to; i++) state.visible[i].selected = value;
    } else {
      img.selected = !img.selected;
    }
  } else {
    img.selected = !img.selected;
  }
  state.lastClicked = img;
  render();
}

function fileNameFor(img, i) {
  let name = '';
  if (!img.url.startsWith('data:')) {
    try { name = decodeURIComponent(new URL(img.url).pathname.split('/').pop() || ''); } catch { /* ignora */ }
  }
  name = sanitize(name).slice(0, 120);
  if (!name) name = `imagem-${String(i + 1).padStart(3, '0')}`;
  if (!/\.[a-z0-9]{2,5}$/i.test(name)) name += '.' + (EXT[img.type] || 'jpg');
  return name;
}

async function downloadImages(list) {
  const folder = (state.settings.folder || '')
    .split(/[\\/]+/).map(sanitize).filter(Boolean).join('/');
  const used = new Set();
  let ok = 0;
  let fail = 0;
  for (const [i, img] of list.entries()) {
    let name = fileNameFor(img, i);
    const dot = name.lastIndexOf('.');
    const base = name.slice(0, dot);
    const ext = name.slice(dot);
    let n = 1;
    while (used.has(name.toLowerCase())) name = `${base} (${++n})${ext}`;
    used.add(name.toLowerCase());
    try {
      await chrome.downloads.download({
        url: img.url,
        filename: folder ? `${folder}/${name}` : name,
        conflictAction: 'uniquify',
        saveAs: list.length === 1 && state.settings.saveAs,
      });
      ok++;
    } catch {
      fail++;
    }
  }
  toast(fail ? `${ok} baixada(s), ${fail} falharam` : `${ok} ${ok === 1 ? 'imagem baixada' : 'imagens baixadas'}`);
}

/* ---------- armazenamento ---------- */
function saveFilters() {
  const f = state.filters;
  chrome.storage.local.set({
    filters: { ...f, hiddenTypes: [...f.hiddenTypes] },
    sort: state.sort,
  });
}

function saveSettings() {
  chrome.storage.sync.set({ settings: state.settings });
}

function applySettings() {
  const s = state.settings;
  document.documentElement.style.setProperty('--cols', s.columns);
  document.body.classList.toggle('no-url', !s.showUrl);
  $('#setFolder').value = s.folder;
  $('#setSaveAs').checked = s.saveAs;
  $('#setColumns').value = String(s.columns);
  $('#setShowUrl').checked = s.showUrl;
  $('#setHideBroken').checked = s.hideBroken;
}

function applyFiltersToUi() {
  const f = state.filters;
  $('#minW').value = f.minW || '';
  $('#minH').value = f.minH || '';
  $('#maxW').value = f.maxW || '';
  $('#maxH').value = f.maxH || '';
  $('#urlFilter').value = f.url;
  $('#urlRegex').checked = f.regex;
  document.querySelector(`input[name=layout][value=${f.layout}]`).checked = true;
}

function buildSortList() {
  const list = $('#sortList');
  list.replaceChildren();
  SORTS.forEach((s, i) => {
    const label = document.createElement('label');
    const r = document.createElement('input');
    r.type = 'radio';
    r.name = 'sort';
    r.checked = i === state.sort;
    r.addEventListener('change', () => { state.sort = i; saveFilters(); render(); });
    label.append(r, ` ${s.label}`);
    list.append(label);
  });
}

/* ---------- varredura ---------- */
async function scan() {
  $('#count').textContent = 'Procurando…';
  $('#grid').replaceChildren();
  state.images = [];
  state.lastClicked = null;

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  let results;
  try {
    results = await chrome.scripting.executeScript({
      target: { tabId: tab.id, allFrames: true },
      func: collectImages,
    });
  } catch {
    $('#empty').textContent = 'Não dá para ler esta página. O Chrome bloqueia extensões em páginas internas (chrome://) e na Chrome Web Store.';
    render();
    return;
  }

  const urls = [...new Set(results.flatMap((r) => r.result || []))];
  $('#empty').textContent = 'Nenhuma imagem encontrada nesta página.';
  state.images = urls.map((u, i) => makeImage(u, i));
  render();
  loadMeta(state.images);
}

/* ---------- eventos ---------- */
function bindUi() {
  // dropdowns
  document.querySelectorAll('.dd > .dd-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const dd = btn.parentElement;
      const willOpen = !dd.classList.contains('open');
      document.querySelectorAll('.dd.open').forEach((d) => d.classList.remove('open'));
      dd.classList.toggle('open', willOpen);
      if (willOpen) dd.querySelector('input[type=text], input[type=number]')?.focus();
    });
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.dd')) document.querySelectorAll('.dd.open').forEach((d) => d.classList.remove('open'));
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') document.querySelectorAll('.dd.open').forEach((d) => d.classList.remove('open'));
  });

  // tamanho
  for (const id of ['minW', 'minH', 'maxW', 'maxH']) {
    $('#' + id).addEventListener('input', (e) => {
      state.filters[id] = Math.max(0, parseInt(e.target.value, 10) || 0);
      saveFilters();
      scheduleRender();
    });
  }
  $('#clearSize').addEventListener('click', () => {
    Object.assign(state.filters, { minW: 0, minH: 0, maxW: 0, maxH: 0 });
    applyFiltersToUi();
    saveFilters();
    render();
  });

  // formato
  document.querySelectorAll('input[name=layout]').forEach((r) =>
    r.addEventListener('change', () => { state.filters.layout = r.value; saveFilters(); render(); }));

  // URL
  $('#urlFilter').addEventListener('input', (e) => { state.filters.url = e.target.value.trim(); saveFilters(); scheduleRender(); });
  $('#urlRegex').addEventListener('change', (e) => { state.filters.regex = e.target.checked; saveFilters(); render(); });

  // cabeçalho
  $('#refresh').addEventListener('click', scan);
  $('#selectAll').addEventListener('click', () => {
    const all = state.visible.length && state.visible.every((i) => i.selected);
    state.visible.forEach((i) => { i.selected = !all; });
    render();
  });
  $('#download').addEventListener('click', () => downloadImages(state.visible.filter((i) => i.selected)));
  $('#copyUrls').addEventListener('click', async () => {
    const sel = state.visible.filter((i) => i.selected);
    const list = sel.length ? sel : state.visible;
    await navigator.clipboard.writeText(list.map((i) => i.url).join('\n'));
    toast(`${list.length} URL(s) copiada(s)${sel.length ? '' : ' (todas visíveis)'}`);
  });
  $('#settingsBtn').addEventListener('click', () => { $('#settings').hidden = !$('#settings').hidden; });

  // configurações
  $('#setFolder').addEventListener('input', (e) => { state.settings.folder = e.target.value; saveSettings(); });
  $('#setSaveAs').addEventListener('change', (e) => { state.settings.saveAs = e.target.checked; saveSettings(); });
  $('#setColumns').addEventListener('change', (e) => { state.settings.columns = Number(e.target.value); saveSettings(); applySettings(); });
  $('#setShowUrl').addEventListener('change', (e) => { state.settings.showUrl = e.target.checked; saveSettings(); applySettings(); });
  $('#setHideBroken').addEventListener('change', (e) => { state.settings.hideBroken = e.target.checked; saveSettings(); render(); });
}

async function init() {
  const [{ settings }, { filters, sort }] = await Promise.all([
    chrome.storage.sync.get('settings'),
    chrome.storage.local.get(['filters', 'sort']),
  ]);
  state.settings = { ...DEFAULTS, ...(settings || {}) };
  if (filters) {
    Object.assign(state.filters, filters, { hiddenTypes: new Set(filters.hiddenTypes || []) });
  }
  if (Number.isInteger(sort) && SORTS[sort]) state.sort = sort;

  applySettings();
  applyFiltersToUi();
  buildSortList();
  bindUi();
  scan();
}

init();
