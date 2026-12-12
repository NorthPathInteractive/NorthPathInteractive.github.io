import { detectPanels } from './panel-detection.js?v=0.1.1';

const byId = id => document.getElementById(id);
const canvas = byId('art');
const ctx = canvas.getContext('2d');
const navigation = byId('reader');
let issue;
let saved;
let image;
let view = 'panel';
let boxes = null;
let gesture;
let busy = false;
let storageFailed = false;
const limits = { pages: 100, bytes: 25_000_000 };
const imageTypes = /^image\/(jpeg|png|webp|gif|avif)$/i;
const database = new Promise((resolve, reject) => {
  const request = indexedDB.open('north-path-panel-reader', 1);
  request.onupgradeneeded = () => request.result.createObjectStore('issues');
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
  request.onblocked = () => reject(new Error('Offline storage is busy.'));
});

async function storage(mode, action) {
  const db = await database;
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('issues', mode);
    const request = action(transaction.objectStore('issues'));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error);
  });
}

function announce(message = '') {
  byId('message').textContent = message;
  byId('message').hidden = !message;
}

function setBusy(value) {
  busy = value;
  for (const control of byId('start').querySelectorAll('button, input, textarea')) {
    control.disabled = value;
  }
}

function save() {
  if (!issue || issue.demo) return;
  saved = issue;
  byId('resume').hidden = false;
  const snapshot = structuredClone(issue);
  storage('readwrite', store => store.put(snapshot, 'latest')).catch(() => {
    storageFailed = true;
    announce('Offline storage is unavailable. You can keep reading in this tab.');
  });
}

function decode(blob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const art = new Image();
    art.onload = () => { URL.revokeObjectURL(url); resolve(art); };
    art.onerror = () => { URL.revokeObjectURL(url); reject(new Error('This page image could not be opened.')); };
    art.src = url;
  });
}

const whole = { x: 0, y: 0, w: 1, h: 1 };

// Compare against v0.1.0 before replacing a saved layout that may have been drawn by hand.
function detectLegacy(art) {
  const grid = document.createElement('canvas');
  const scale = Math.min(1, 480 / Math.max(art.naturalWidth, art.naturalHeight));
  const width = grid.width = Math.max(1, Math.round(art.naturalWidth * scale));
  const height = grid.height = Math.max(1, Math.round(art.naturalHeight * scale));
  const scan = grid.getContext('2d', { willReadFrequently: true });
  scan.fillStyle = '#fff';
  scan.fillRect(0, 0, width, height);
  scan.drawImage(art, 0, 0, width, height);
  const pixels = scan.getImageData(0, 0, width, height).data;

  function sections(x, y, w, h, vertical) {
    const length = vertical ? w : h;
    const across = vertical ? h : w;
    const gutters = [];
    let start = -1;
    for (let line = 0; line <= length; line++) {
      let bright = 0;
      if (line < length) {
        for (let cell = 0; cell < across; cell++) {
          const px = vertical ? x + line : x + cell;
          const py = vertical ? y + cell : y + line;
          const at = (py * width + px) * 4;
          if (Math.min(pixels[at], pixels[at + 1], pixels[at + 2]) >= 244) bright++;
        }
      }
      if (bright >= across * .985) {
        if (start < 0) start = line;
      } else if (start >= 0) {
        if (line - start >= 2 && start >= length * .09 && length - line >= length * .09) {
          gutters.push([start, line]);
        }
        start = -1;
      }
    }
    const spans = [];
    let from = 0;
    for (const [left, right] of gutters) {
      if (left - from < length * .09) continue;
      spans.push([from, left - from]);
      from = right;
    }
    spans.push([from, length - from]);
    return spans;
  }

  function divide(x, y, w, h, depth) {
    if (depth < 4 && w > 22 && h > 22) {
      const rows = sections(x, y, w, h, false);
      if (rows.length > 1) return rows.flatMap(([top, size]) => divide(x, y + top, w, size, depth + 1));
      const cols = sections(x, y, w, h, true);
      if (cols.length > 1) return cols.flatMap(([left, size]) => divide(x + left, y, size, h, depth + 1));
    }
    return [{ x: x / width, y: y / height, w: w / width, h: h / height }];
  }

  const panels = divide(0, 0, width, height, 0);
  return panels.length <= 20 ? panels : [whole];
}

function upgradePage(page, art) {
  if (page.detectionVersion) return false;
  page.detectionVersion = 2;
  if (JSON.stringify(page.panels) !== JSON.stringify(detectLegacy(art))) return false;
  page.panels = detectPanels(art);
  return true;
}

function showStart() {
  navigation.hidden = true;
  byId('start').hidden = false;
  byId('notes').hidden = false;
  announce(storageFailed ? 'Offline storage is unavailable in this browser.' : '');
}

function draw() {
  const page = issue.pages[issue.page];
  const full = view !== 'panel';
  const crop = full ? whole : page.panels[issue.panel];
  const width = image.naturalWidth;
  const height = image.naturalHeight;
  const scale = Math.min(1, 1600 / Math.max(crop.w * width, crop.h * height));
  canvas.width = Math.max(1, Math.round(crop.w * width * scale));
  canvas.height = Math.max(1, Math.round(crop.h * height * scale));
  ctx.drawImage(image, crop.x * width, crop.y * height, crop.w * width, crop.h * height,
    0, 0, canvas.width, canvas.height);
  const editing = view === 'edit';
  if (editing) {
    const panels = boxes ?? page.panels;
    panels.forEach((panel, index) => outline(panel, index + 1));
    if (gesture?.current) outline(rectangle(gesture.start, gesture.current), panels.length + 1);
  }
}

function outline(panel, number) {
  const { width, height } = canvas;
  const x = panel.x * width;
  const y = panel.y * height;
  const font = Math.max(14, Math.round(width * .035));
  ctx.lineWidth = Math.max(2, Math.round(width * .005));
  ctx.strokeStyle = '#f6ce64';
  ctx.strokeRect(x, y, panel.w * width, panel.h * height);
  ctx.fillStyle = '#f6ce64';
  ctx.fillRect(x, y, font * 1.7, font * 1.5);
  ctx.fillStyle = '#161511';
  ctx.font = 'bold ' + font + 'px sans-serif';
  ctx.fillText(number, x + font * .2, y + font * 1.12);
}

function render() {
  const page = issue.pages[issue.page];
  const editing = view === 'edit';
  const full = view !== 'panel';
  byId('start').hidden = true;
  byId('notes').hidden = true;
  navigation.hidden = false;
  byId('editor').hidden = !editing;
  byId('mode').hidden = editing;
  byId('edit').hidden = editing;
  byId('mode').textContent = full ? 'Panel view' : 'Full page';
  byId('stage').className = editing ? 'editing' : full ? '' : 'panel';
  byId('undo').disabled = !boxes?.length;
  byId('previous').disabled = editing || (issue.page === 0 && (full || issue.panel === 0));
  byId('next').disabled = editing || (issue.page === issue.pages.length - 1 && (full || issue.panel === page.panels.length - 1));
  const position = 'Page ' + (issue.page + 1) + ' / ' + issue.pages.length;
  byId('progress').textContent = full ? position : position + ' · Panel ' + (issue.panel + 1) + ' / ' + page.panels.length;
  draw();
}

let changingPage = false;
async function move(direction) {
  if (!issue || navigation.hidden || view === 'edit' || changingPage) return;
  if (byId(direction < 0 ? 'previous' : 'next').disabled) return;
  const nextPanel = issue.panel + direction;
  if (view === 'panel' && issue.pages[issue.page].panels[nextPanel]) {
    issue.panel = nextPanel;
  } else {
    changingPage = true;
    const currentIssue = issue;
    const nextPage = issue.page + direction;
    try {
      const nextImage = await decode(issue.pages[nextPage].blob);
      if (navigation.hidden || currentIssue !== issue) return;
      image = nextImage;
      issue.page = nextPage;
      upgradePage(issue.pages[nextPage], image);
      issue.panel = direction < 0 && view === 'panel' ? issue.pages[nextPage].panels.length - 1 : 0;
      window.scrollTo(0, 0);
    } catch (error) {
      announce(error.message);
      return;
    } finally {
      changingPage = false;
    }
  }
  render();
  save();
}

function safeURL(input, base) {
  const url = new URL(input, base);
  const allowed = url.protocol === 'https:' || (url.protocol === 'http:' && url.origin === location.origin);
  if (!allowed || url.username || url.password) {
    throw new Error('Enter an HTTPS comic or image link.');
  }
  return url.href;
}

async function fetchPage(url) {
  let response;
  try {
    response = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(12000) });
  } catch {
    throw new Error('This host did not let the reader load the link. Try a direct page image link or choose images from Files.');
  }
  if (!response.ok) throw new Error('The source could not be opened (HTTP ' + response.status + ').');
  if (Number(response.headers.get('content-length')) > limits.bytes) throw new Error('A source exceeds the 25 MB file limit.');
  return response;
}

function imageLinks(html, base) {
  const template = document.createElement('template');
  template.innerHTML = html;
  const scope = template.content.querySelector('main, [role="main"]') ?? template.content;
  const links = new Set();
  for (const element of scope.querySelectorAll('img')) {
    if (element.closest('header, nav, footer, aside') || element.closest('template')) continue;
    const width = Number(element.getAttribute('width'));
    const height = Number(element.getAttribute('height'));
    if ((width > 0 && width < 280) || (height > 0 && height < 280)) continue;
    const src = element.dataset.src || element.dataset.original || element.getAttribute('src');
    if (!src) continue;
    try { links.add(safeURL(src, base)); } catch { continue; }
  }
  return [...links];
}

async function fromLinks(input) {
  const entries = input.trim().split(/\s+/).map(link => safeURL(link));
  if (entries.length > limits.pages) throw new Error('Open up to 100 pages at a time.');
  const first = await fetchPage(entries[0]);
  const type = first.headers.get('content-type')?.split(';')[0];
  if (imageTypes.test(type)) {
    const pages = [await first.blob()];
    for (const link of entries.slice(1)) pages.push(await (await fetchPage(link)).blob());
    return { blobs: pages, skipped: 0 };
  }
  if (entries.length !== 1 || type !== 'text/html') {
    throw new Error('Choose a supported issue link or direct JPEG, PNG, WebP, GIF or AVIF image links.');
  }
  const html = await first.text();
  const links = imageLinks(html, first.url);
  if (!links.length) throw new Error('The link did not expose page images. Try direct image links or choose images from Files.');
  if (links.length > limits.pages) throw new Error('The issue contains more than 100 image links. Open smaller batches of direct links.');
  const pages = [];
  for (const link of links) {
    try {
      const response = await fetchPage(link);
      const blob = await response.blob();
      if (imageTypes.test(blob.type) && blob.size <= limits.bytes) {
        const art = await decode(blob);
        if (art.naturalWidth >= 280 && art.naturalHeight >= 280) pages.push(blob);
      }
    } catch {
      // A web page can include inaccessible images among its readable pages.
    }
  }
  if (!pages.length) throw new Error('The issue page opened, but none of its large images were readable. Try importing images from Files.');
  return { blobs: pages, skipped: links.length - pages.length };
}

async function open(getSource, demo = false) {
  if (busy) return;
  setBusy(true);
  announce('Opening comic…');
  try {
    const { blobs, skipped = 0 } = await getSource();
    if (!blobs.length || blobs.length > limits.pages) throw new Error('Choose between 1 and 100 page images.');
    const pages = [];
    let firstImage;
    const totalBytes = blobs.reduce((sum, blob) => sum + blob.size, 0);
    if (totalBytes > 200_000_000) throw new Error('Open smaller batches of images up to 200 MB total.');
    for (const blob of blobs) {
      if (!imageTypes.test(blob.type) || blob.size > limits.bytes) {
        throw new Error('Use JPEG, PNG, WebP, GIF or AVIF images up to 25 MB each.');
      }
      const art = await decode(blob);
      firstImage ??= art;
      pages.push({ blob, panels: detectPanels(art), detectionVersion: 2 });
    }
    issue = { pages, page: 0, panel: 0, demo };
    image = firstImage;
    view = 'panel';
    render();
    save();
    const skippedMessage = skipped ? skipped + ' images from the webpage could not be used. Check that the issue is complete.' : '';
    announce(skippedMessage);
    window.scrollTo(0, 0);
  } catch (error) {
    announce(error.message || 'The comic could not be opened.');
  } finally {
    setBusy(false);
  }
}

function point(event) {
  const rect = canvas.getBoundingClientRect();
  const clamp = value => Math.max(0, Math.min(1, value));
  return { x: clamp((event.clientX - rect.left) / rect.width), y: clamp((event.clientY - rect.top) / rect.height) };
}

function rectangle(a, b) {
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) };
}

canvas.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0 || view === 'page') return;
  gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, start: point(event) };
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove', event => {
  if (view !== 'edit' || gesture?.id !== event.pointerId) return;
  gesture.current = point(event);
  draw();
});
canvas.addEventListener('pointercancel', () => {
  gesture = undefined;
  if (view === 'edit') draw();
});
canvas.addEventListener('pointerup', event => {
  if (gesture?.id !== event.pointerId) return;
  const start = gesture;
  gesture = undefined;
  if (view === 'edit') {
    const box = rectangle(start.start, point(event));
    if (box.w > .02 && box.h > .02) {
      boxes ??= [];
      boxes.push(box);
    }
    render();
  } else {
    const distance = event.clientX - start.x;
    if (Math.abs(distance) > 35 && Math.abs(distance) > Math.abs(event.clientY - start.y)) move(distance < 0 ? 1 : -1);
  }
});

byId('link-form').addEventListener('submit', event => {
  event.preventDefault();
  open(() => fromLinks(byId('links').value));
});
byId('files').addEventListener('change', event => {
  const input = event.currentTarget;
  const blobs = [...input.files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  input.value = '';
  if (blobs.length) open(() => ({ blobs }));
});
byId('resume').addEventListener('click', async () => {
  if (busy || !saved) return;
  setBusy(true);
  try {
    image = await decode(saved.pages[saved.page].blob);
    issue = saved;
    const page = issue.pages[issue.page];
    const needsUpgrade = !page.detectionVersion;
    if (upgradePage(page, image)) issue.panel = 0;
    if (needsUpgrade) save();
    view = 'panel';
    announce('');
    render();
  } catch (error) {
    announce(error.message);
  } finally {
    setBusy(false);
  }
});
byId('back').addEventListener('click', () => {
  gesture = undefined;
  boxes = null;
  showStart();
});
byId('mode').addEventListener('click', () => {
  view = view === 'panel' ? 'page' : 'panel';
  render();
});
byId('edit').addEventListener('click', () => {
  if (changingPage) return;
  view = 'edit';
  boxes = null;
  render();
});
byId('undo').addEventListener('click', () => {
  boxes.pop();
  if (!boxes.length) boxes = null;
  render();
});
byId('detect').addEventListener('click', () => {
  boxes = detectPanels(image);
  render();
});
byId('done').addEventListener('click', () => {
  if (boxes?.length) {
    issue.pages[issue.page].panels = boxes;
    issue.pages[issue.page].detectionVersion = 2;
    issue.panel = 0;
  }
  boxes = null;
  view = 'panel';
  render();
  save();
  window.scrollTo(0, 0);
});
byId('previous').addEventListener('click', () => move(-1));
byId('next').addEventListener('click', () => move(1));
document.addEventListener('keydown', event => {
  if (navigation.hidden || view === 'edit' || event.altKey || event.ctrlKey || event.metaKey) return;
  const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
  if (direction) {
    event.preventDefault();
    move(direction);
  }
});

function samplePage(second) {
  const paper = document.createElement('canvas');
  paper.width = 720;
  paper.height = 940;
  const ink = paper.getContext('2d');
  ink.fillStyle = '#fff';
  ink.fillRect(0, 0, paper.width, paper.height);
  for (const [x, y, w, h, color, caption] of [
    [20, 20, 680, 420, '#1b4348', second ? 'The light returned.' : 'The last signal.'],
    [20, 465, 316, 455, '#a94a38', second ? 'One more step.' : 'A flicker in the dark.'],
    [360, 465, 340, 455, '#352952', second ? 'Home at last.' : 'Then, an answer.'],
  ]) {
    ink.save();
    ink.beginPath();
    ink.rect(x, y, w, h);
    ink.clip();
    ink.fillStyle = color;
    ink.fillRect(x, y, w, h);
    ink.fillStyle = '#f6ce64';
    ink.beginPath();
    ink.arc(x + w * .68, y + h * .39, Math.min(w, h) * .23, 0, Math.PI * 2);
    ink.fill();
    ink.fillStyle = '#12151c';
    ink.beginPath();
    ink.moveTo(x, y + h);
    ink.lineTo(x, y + h * .77);
    ink.lineTo(x + w * .29, y + h * .52);
    ink.lineTo(x + w * .48, y + h * .77);
    ink.lineTo(x + w * .67, y + h * .61);
    ink.lineTo(x + w, y + h * .85);
    ink.lineTo(x + w, y + h);
    ink.fill();
    ink.fillStyle = '#f7e8bb';
    ink.font = 'bold 21px Georgia';
    ink.fillRect(x + 13, y + h - 51, ink.measureText(caption).width + 24, 36);
    ink.fillStyle = '#17140c';
    ink.fillText(caption, x + 25, y + h - 27);
    ink.strokeStyle = '#111';
    ink.lineWidth = 8;
    ink.strokeRect(x, y, w, h);
    ink.restore();
  }
  return new Promise(resolve => paper.toBlob(resolve, 'image/png'));
}

byId('demo').addEventListener('click', () => open(async () => ({ blobs: await Promise.all([samplePage(false), samplePage(true)]) }), true));

setBusy(true);
storage('readonly', store => store.get('latest')).then(latest => {
  saved = latest;
  byId('resume').hidden = !saved;
}).catch(() => {
  storageFailed = true;
  announce('Offline storage is unavailable in this browser.');
}).finally(() => setBusy(false));

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {
    storageFailed = true;
    if (!busy) announce('The reader couldn’t set up offline access in this browser.');
  });
}
