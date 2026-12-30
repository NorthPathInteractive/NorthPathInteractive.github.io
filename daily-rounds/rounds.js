'use strict';

const trackedSites = [
  {
    id: 'retro-room-snes',
    name: 'The Retro Room · SNES',
    category: 'stores',
    url: 'https://www.theretroroom.ca/collections/super-nintendo?filter.v.price.gte=&filter.v.price.lte=&sort_by=created-descending',
    note: 'Carleton Place · Super Nintendo games, newest additions first.',
    linkLabel: 'Open newest listings',
  },
  {
    id: 'retro-room-n64',
    name: 'The Retro Room · Nintendo 64',
    category: 'stores',
    url: 'https://www.theretroroom.ca/collections/nintendo-64?filter.v.price.gte=&filter.v.price.lte=&sort_by=created-descending',
    note: 'Carleton Place · Nintendo 64 games, newest additions first.',
    linkLabel: 'Open newest listings',
  },
  {
    id: 'retro-room-nes',
    name: 'The Retro Room · NES',
    category: 'stores',
    url: 'https://www.theretroroom.ca/collections/nintendo-entertainment-system?filter.v.price.gte=&filter.v.price.lte=&sort_by=created-descending',
    note: 'Carleton Place · Nintendo Entertainment System games, newest additions first.',
    linkLabel: 'Open newest listings',
  },
  {
    id: 'retro-room-game-boy',
    name: 'The Retro Room · Game Boy',
    category: 'stores',
    url: 'https://www.theretroroom.ca/collections/gameboy?filter.v.price.gte=&filter.v.price.lte=&sort_by=created-descending',
    note: 'Carleton Place · Game Boy games, newest additions first.',
    linkLabel: 'Open newest listings',
  },
  {
    id: 'retro-room-gba',
    name: 'The Retro Room · Game Boy Advance',
    category: 'stores',
    url: 'https://www.theretroroom.ca/collections/gameboy-advance?filter.v.price.gte=&filter.v.price.lte=&sort_by=created-descending',
    note: 'Carleton Place · Game Boy Advance games, newest additions first.',
    linkLabel: 'Open newest listings',
  },
  {
    id: 'gt-games-snes',
    name: 'GT Games · SNES',
    category: 'stores',
    url: 'https://gtgames.ca/collections/snes',
  },
  {
    id: 'gt-games-nes',
    name: 'GT Games · NES',
    category: 'stores',
    url: 'https://gtgames.ca/collections/nes',
  },
  {
    id: 'gt-games-genesis',
    name: 'GT Games · Genesis',
    category: 'stores',
    url: 'https://gtgames.ca/collections/genesis',
  },
  {
    id: 'gt-games-gbc',
    name: 'GT Games · Game Boy Color',
    category: 'stores',
    url: 'https://gtgames.ca/collections/gameboy-color',
  },
  {
    id: 'gt-games-gba',
    name: 'GT Games · Game Boy Advance',
    category: 'stores',
    url: 'https://gtgames.ca/collections/gameboy-advanced',
  },
  {
    id: 'gt-games-n64',
    name: 'GT Games · Nintendo 64',
    category: 'stores',
    url: 'https://gtgames.ca/collections/n64',
  },
  {
    id: 'frawst-fever-games',
    name: 'Frawst Fever Games',
    category: 'stores',
    url: 'https://www.frawstfevergames.ca/shop?sort=newest',
    note: 'Retro game shop, newest listings first.',
    linkLabel: 'Open newest listings',
  },
  {
    id: 'bleeding-cool-comics',
    name: 'Bleeding Cool · Comics',
    category: 'news',
    url: 'https://bleedingcool.com/comics/',
    note: 'Comic book news, new releases, solicitations and industry updates.',
    linkLabel: 'Open comics news',
  },
];

const legacyStorageKey = 'north-path.daily-rounds.v1';
const checkStoragePrefix = 'north-path.daily-rounds.check.';
const dateLabel = new Intl.DateTimeFormat(undefined, { dateStyle: 'full' });
const checkLabel = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const categories = { stores: 'Stores', news: 'News' };
const get = (id) => document.getElementById(id);
const status = get('status');
const storageError = get('storage-error');
const filters = Array.from(document.querySelectorAll('[data-category]'));

let checks = loadChecks();
let activeCategory = 'all';
let renderedDay;

function validTimestamp(value) {
  return typeof value === 'string' && Number.isFinite(Date.parse(value)) ? value : null;
}

function loadChecks() {
  const result = new Map();
  try {
    const legacy = JSON.parse(localStorage.getItem(legacyStorageKey));
    for (const site of trackedSites) {
      const saved = localStorage.getItem(checkStoragePrefix + site.id);
      const entry = saved === null
        ? (Array.isArray(legacy) ? legacy.find((item) => item?.id === site.id) : null)
        : JSON.parse(saved);
      result.set(site.id, {
        checkedAt: validTimestamp(entry?.checkedAt),
        previousCheck: validTimestamp(entry?.previousCheck),
      });
    }
  } catch {
    storageError.hidden = false;
  }
  return result;
}

function localDay(value) {
  return new Date(value).toDateString();
}

function checkedToday(checkedAt, today) {
  return Boolean(checkedAt && localDay(checkedAt) === today);
}

function siteCard(site, checkedAt, isChecked) {
  const card = get('site-card').content.firstElementChild.cloneNode(true);
  const link = card.querySelector('.site-link');
  const note = card.querySelector('.site-note');
  const check = card.querySelector('.site-check');
  card.dataset.site = site.id;
  card.querySelector('h3').textContent = site.name;
  card.querySelector('.site-category').textContent = categories[site.category];
  card.querySelector('.site-host').textContent = new URL(site.url).hostname.replace(/^www\./, '');
  note.textContent = site.note;
  note.hidden = !site.note;
  card.querySelector('.last-checked').textContent = checkedAt
    ? `Last checked ${checkLabel.format(new Date(checkedAt))}`
    : 'Never checked';
  link.href = site.url;
  link.textContent = site.linkLabel ?? 'Open site';
  link.setAttribute('aria-label', `${link.textContent} for ${site.name} (new tab)`);
  check.textContent = isChecked ? 'Undo check' : 'Mark checked';
  check.setAttribute('aria-label', `${check.textContent} for ${site.name}`);
  check.addEventListener('click', () => toggleCheck(site));
  return card;
}

function render() {
  const now = new Date();
  renderedDay = localDay(now);
  get('today').textContent = dateLabel.format(now);
  const pending = [];
  const checked = [];
  let checkedCount = 0;

  for (const site of trackedSites) {
    const checkedAt = checks.get(site.id)?.checkedAt;
    const isChecked = checkedToday(checkedAt, renderedDay);
    if (isChecked) checkedCount += 1;
    if (activeCategory !== 'all' && site.category !== activeCategory) continue;
    (isChecked ? checked : pending).push(siteCard(site, checkedAt, isChecked));
  }

  get('pending').replaceChildren(...pending);
  get('checked').replaceChildren(...checked);
  get('pending-count').textContent = pending.length;
  get('checked-count').textContent = checked.length;
  get('pending-empty').textContent = checked.length ? 'You’re caught up for today.' : 'No sites in this category yet.';
  get('pending-empty').hidden = pending.length > 0;
  get('checked-empty').hidden = checked.length > 0;
  get('progress-text').textContent = `${checkedCount} of ${trackedSites.length} checked`;
  get('progress').max = Math.max(trackedSites.length, 1);
  get('progress').value = checkedCount;
  for (const filter of filters) filter.setAttribute('aria-pressed', String(filter.dataset.category === activeCategory));
}

function toggleCheck(site) {
  const now = new Date();
  const { checkedAt = null, previousCheck = null } = checks.get(site.id) ?? {};
  const undo = checkedToday(checkedAt, localDay(now));
  const next = undo
    ? { checkedAt: previousCheck, previousCheck: null }
    : { checkedAt: now.toISOString(), previousCheck: checkedAt };
  checks.set(site.id, next);
  try {
    localStorage.setItem(checkStoragePrefix + site.id, JSON.stringify(next));
    storageError.hidden = true;
  } catch {
    storageError.hidden = false;
  }
  render();
  const card = Array.from(document.querySelectorAll('.site-card')).find((item) => item.dataset.site === site.id);
  card?.querySelector('.site-check').focus();
  status.textContent = undo ? `${site.name} moved to To check.` : `${site.name} checked for today.`;
}

for (const filter of filters) filter.addEventListener('click', () => {
  activeCategory = filter.dataset.category;
  render();
});
const refreshDay = () => {
  if (renderedDay !== localDay(new Date())) render();
};
window.addEventListener('focus', refreshDay);
window.addEventListener('storage', (event) => {
  if (event.key === null || event.key?.startsWith(checkStoragePrefix)) {
    checks = loadChecks();
    render();
  }
});
setInterval(refreshDay, 15_000);
render();
get('checklist').hidden = false;
