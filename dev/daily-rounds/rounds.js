'use strict';

const storageKey = 'north-path.daily-rounds.v1';
const retroRoomUrl = 'https://www.theretroroom.ca/collections/super-nintendo?filter.v.price.gte=&filter.v.price.lte=&sort_by=created-descending';
const starter = {
  id: 'retro-room-snes',
  name: 'The Retro Room · SNES',
  category: 'stores',
  url: retroRoomUrl,
  note: 'Carleton Place · Super Nintendo games, newest additions first.',
  checkedAt: null,
  previousCheck: null,
};
const dateLabel = new Intl.DateTimeFormat(undefined, { dateStyle: 'full' });
const checkLabel = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const categories = { stores: 'Stores', news: 'News' };
const get = (id) => document.getElementById(id);
const status = get('status');
const storageError = get('storage-error');
const editor = get('site-editor');
const form = get('site-form');
const nameInput = get('site-name');
const urlInput = get('site-url');
const categoryInput = get('site-category');
const noteInput = get('site-note');
const filters = Array.from(document.querySelectorAll('[data-category]'));

let sites = loadSites();
let activeCategory = 'all';
let editingId = null;
let renderedDay;

function webUrl(value) {
  try {
    const url = new URL(value);
    if (['http:', 'https:'].includes(url.protocol) && !url.username && !url.password) return url;
  } catch {
    return null;
  }
  return null;
}

function loadSites() {
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved !== null) {
      const items = JSON.parse(saved);
      if (Array.isArray(items) && items.every((site) => site && webUrl(site.url) && Object.hasOwn(categories, site.category))) return items;
    }
  } catch {
    storageError.hidden = false;
  }
  return [{ ...starter }];
}

function saveSites() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(sites));
    storageError.hidden = true;
  } catch {
    storageError.hidden = false;
  }
}

function localDay(value) {
  return new Date(value).toDateString();
}

function checkedToday(site, today) {
  return Boolean(site.checkedAt && localDay(site.checkedAt) === today);
}

function siteCard(site, isChecked) {
  const card = get('site-card').content.firstElementChild.cloneNode(true);
  const link = card.querySelector('.site-link');
  const note = card.querySelector('.site-note');
  const check = card.querySelector('.site-check');
  const edit = card.querySelector('.site-edit');
  card.dataset.site = site.id;
  card.querySelector('h3').textContent = site.name;
  card.querySelector('.site-category').textContent = categories[site.category];
  card.querySelector('.site-host').textContent = new URL(site.url).hostname.replace(/^www\./, '');
  note.textContent = site.note;
  note.hidden = !site.note;
  card.querySelector('.last-checked').textContent = site.checkedAt
    ? `Last checked ${checkLabel.format(new Date(site.checkedAt))}`
    : 'Never checked';
  link.href = site.url;
  link.textContent = site.url === retroRoomUrl ? 'Open newest listings' : 'Open site';
  link.setAttribute('aria-label', `${link.textContent} for ${site.name} (new tab)`);
  check.textContent = isChecked ? 'Undo check' : 'Mark checked';
  check.setAttribute('aria-label', `${check.textContent} for ${site.name}`);
  check.addEventListener('click', () => toggleCheck(site));
  edit.setAttribute('aria-label', `Edit ${site.name}`);
  edit.addEventListener('click', () => openEditor(site));
  return card;
}

function render() {
  const now = new Date();
  renderedDay = localDay(now);
  get('today').textContent = dateLabel.format(now);
  const pending = [];
  const checked = [];
  let checkedCount = 0;

  for (const site of sites) {
    const isChecked = checkedToday(site, renderedDay);
    if (isChecked) checkedCount += 1;
    if (activeCategory !== 'all' && site.category !== activeCategory) continue;
    (isChecked ? checked : pending).push(siteCard(site, isChecked));
  }

  get('pending').replaceChildren(...pending);
  get('checked').replaceChildren(...checked);
  get('pending-count').textContent = pending.length;
  get('checked-count').textContent = checked.length;
  get('pending-empty').textContent = checked.length ? 'You’re caught up for today.' : 'No sites here yet. Add a site to get started.';
  get('pending-empty').hidden = pending.length > 0;
  get('checked-empty').hidden = checked.length > 0;
  get('progress-text').textContent = `${checkedCount} of ${sites.length} checked`;
  get('progress').max = Math.max(sites.length, 1);
  get('progress').value = checkedCount;
  for (const filter of filters) filter.setAttribute('aria-pressed', String(filter.dataset.category === activeCategory));
}

function focusCardAction(id, selector) {
  const card = Array.from(document.querySelectorAll('.site-card')).find((item) => item.dataset.site === id);
  card?.querySelector(selector).focus();
}

function toggleCheck(site) {
  const now = new Date();
  const undo = checkedToday(site, localDay(now));
  if (undo) {
    site.checkedAt = site.previousCheck;
    site.previousCheck = null;
  } else {
    site.previousCheck = site.checkedAt;
    site.checkedAt = now.toISOString();
  }
  saveSites();
  render();
  focusCardAction(site.id, '.site-check');
  status.textContent = undo ? `${site.name} moved to To check.` : `${site.name} checked for today.`;
}

function openEditor(site) {
  editingId = site?.id ?? null;
  form.reset();
  nameInput.setCustomValidity('');
  urlInput.setCustomValidity('');
  get('editor-title').textContent = site ? 'Edit site' : 'Add site';
  nameInput.value = site?.name ?? '';
  urlInput.value = site?.url ?? '';
  categoryInput.value = site?.category ?? (activeCategory === 'news' ? 'news' : 'stores');
  noteInput.value = site?.note ?? '';
  editor.showModal();
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const name = nameInput.value.trim();
  const url = webUrl(urlInput.value.trim());
  if (!name) {
    nameInput.setCustomValidity('Enter a site name.');
    nameInput.reportValidity();
    return;
  }
  if (!url) {
    urlInput.setCustomValidity('Enter a public page URL starting with https:// or http://.');
    urlInput.reportValidity();
    return;
  }

  const existing = sites.find((site) => site.id === editingId);
  const values = { name, url: url.href, category: categoryInput.value, note: noteInput.value.trim() };
  const site = existing ?? { id: crypto.randomUUID(), checkedAt: null, previousCheck: null };
  Object.assign(site, values);
  if (!existing) sites.push(site);
  if (activeCategory !== 'all' && activeCategory !== site.category) activeCategory = site.category;
  saveSites();
  editor.close();
  render();
  focusCardAction(site.id, '.site-edit');
  status.textContent = `${name} ${existing ? 'updated' : 'added'}.`;
});

for (const input of [nameInput, urlInput]) input.addEventListener('input', () => input.setCustomValidity(''));
for (const filter of filters) filter.addEventListener('click', () => {
  activeCategory = filter.dataset.category;
  render();
});
get('add-site').addEventListener('click', () => openEditor());
get('cancel-site').addEventListener('click', () => editor.close());
const refreshDay = () => {
  if (renderedDay !== localDay(new Date())) render();
};
window.addEventListener('focus', refreshDay);
window.addEventListener('storage', (event) => {
  if (event.key === storageKey || event.key === null) {
    sites = loadSites();
    render();
  }
});
setInterval(refreshDay, 15_000);
render();
get('checklist').hidden = false;
