const gmailContact = document.getElementById('gmail-contact');
const isAppleMobile = /iPhone|iPad|iPod/i.test(navigator.userAgent)
  || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
if (gmailContact && !isAppleMobile) {
  const recipient = new URL(gmailContact.href).searchParams.get('to');
  gmailContact.href = 'https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(recipient);
}

const nav = document.querySelector('.site-nav');
const mobileMenu = document.querySelector('#mobile-menu');
const desktopLinks = document.querySelector('.desktop-links');
mobileMenu.replaceChildren(...Array.from(desktopLinks.children, link => link.cloneNode(true)));
const mobileSearch = document.createElement('button');
mobileSearch.textContent = 'Tìm trò chơi';
mobileSearch.dataset.panel = 'search-menu';
mobileMenu.append(mobileSearch, document.querySelector('.launcher').cloneNode(true));

Array.from(mobileMenu.children).forEach((item, index) => item.style.setProperty('--item-index', index));

const panels = [...nav.querySelectorAll('.nav-panel')];
const panelButtons = [...nav.querySelectorAll('[data-panel]')];
const burger = nav.querySelector('.nav-burger');
const menuMotion = matchMedia('(prefers-reduced-motion: reduce)');
panelButtons.forEach(button => button.setAttribute('aria-controls', button.dataset.panel));
let currentPanel = null;
let opener = null;
let menuTimer;
let keyboardNavigation = false;
document.addEventListener('keydown', event => {
  if (event.key === 'Tab' || event.key.startsWith('Arrow')) {
    keyboardNavigation = true;
    if (document.body.classList.contains('pointer-navigation')) document.body.classList.remove('pointer-navigation');
  }
}, true);
document.addEventListener('pointerdown', () => {
  keyboardNavigation = false;
  if (!document.body.classList.contains('pointer-navigation')) document.body.classList.add('pointer-navigation');
}, true);

function focusDestination(element) {
  if (!keyboardNavigation) document.body.classList.add('pointer-navigation');
  element.focus({preventScroll:true});
}

function showPanel(id, trigger) {
  if (currentPanel === null && id === null) return;
  if (currentPanel === id) id = null;
  const closingMobile = currentPanel === 'mobile-menu' && !id &&
    !menuMotion.matches;
  clearTimeout(menuTimer);
  mobileMenu.classList.toggle('closing', closingMobile);
  currentPanel = id;
  panels.forEach(panel => {
    const inactive = panel.id !== id;
    const hidden = inactive && !(closingMobile && panel === mobileMenu);
    if (panel.inert !== inactive) panel.inert = inactive;
    if (panel.hidden !== hidden) panel.hidden = hidden;
  });
  if (closingMobile) menuTimer = setTimeout(() => {
    mobileMenu.hidden = true;
    mobileMenu.classList.remove('closing');
  }, 160);
  panelButtons.forEach(button => {
    const expanded = String(button.dataset.panel === id);
    if (button.getAttribute('aria-expanded') !== expanded) button.setAttribute('aria-expanded', expanded);
  });
  nav.classList.toggle('opened', !!id);
  burger.setAttribute('aria-label', id === 'mobile-menu' ? 'Đóng menu' : 'Mở menu');
  if (id) {
    nav.classList.remove('is-hidden');
    opener = trigger;
    if (id === 'search-menu') document.querySelector('.search-box input').focus();
    else if (trigger?.closest('.nav-panel')) document.getElementById(id).querySelector('a,button')?.focus();
  }
}
document.addEventListener('click', event => {
  const trigger = event.target.closest('[data-panel]');
  if (trigger) showPanel(trigger.dataset.panel, trigger);
  else if (currentPanel && (!nav.contains(event.target) || event.target.closest('a'))) showPanel(null);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && currentPanel) {
    showPanel(null);
    if (opener?.getClientRects().length) opener.focus();
    else burger.focus();
  }
});
let previousY = window.scrollY;
window.addEventListener('scroll', () => {
  const y = window.scrollY;
  nav.classList.toggle('scrolled', y > 4);
  nav.classList.toggle('is-hidden', !currentPanel && y > 140 && y > previousY);
  previousY = y;
}, {passive:true});
window.matchMedia('(min-width:1024px)').addEventListener('change', () => showPanel(null));

const catalog = document.getElementById('catalog');
const cards = [...catalog.querySelectorAll('.catalog-card')];
const filter = catalog.querySelector('.catalog-filter');
const search = document.querySelector('.search-form');
const searchInput = search.querySelector('input');
let query = '';
let openBundle = '';
const homeTitle = document.title;
const suggestions = document.getElementById('search-results');
const emptySearch = search.querySelector('.search-empty');
const bundleOrigins = new Map([
  ['#serie-papas', 'Quay lại series Papa’s'],
  ['#combo-papas', 'Quay lại các gói Papa’s'],
  ['#catalog', 'Quay lại thư viện game']
]);

function openCatalogForHash(event) {
  if (location.hash === '#taphoaid') history.replaceState(history.state, '', '#catalog');
  const hash = location.hash.slice(1);
  const offerSlug = hash.startsWith('offer-') ? hash.slice(6) : '';
  const oldGame = hash.startsWith('game-') ? libraryGames.get(hash.slice(5)) : gameSections.get(hash);
  const papa = oldGame && isPapaGame(oldGame) ? oldGame : null;
  const bundle = papa
    ? papaBundles.filter(pack => papa.shop.includes(pack.slug)).sort((a, b) => a.size - b.size)[0]
    : shopBundles.get(offerSlug);
  if (papa && bundle) history.replaceState(null, '', '#offer-' + bundle.slug);
  const family = hash === 'combo-papas';
  const lastBundle = openBundle;
  const page = family ? 'combo-papas' : bundle?.slug || '';
  if (openBundle !== page) document.querySelector('.demo-dialog[open]')?.close();
  openBundle = page;
  bundlePage.hidden = !page;
  document.body.classList.toggle('viewing-bundle', Boolean(page));
  document.title = page ? (family ? 'Combo Papa’s To Go!' : bundle.title) + ' · ha' : homeTitle;
  if (page) {
    catalog.hidden = true;
    if (family) renderPapaCollection();
    else renderBundle(bundle);
    const previousHash = event?.oldURL && new URL(event.oldURL).hash;
    let origin = history.state?.bundleOrigin;
    if (origin === '#taphoaid') origin = '#catalog';
    if (!origin) {
      if (family) origin = previousHash === '#catalog' ? '#catalog' : '#serie-papas';
      else origin = bundleOrigins.has(previousHash) ? previousHash : (papaBundles.includes(bundle) ? '#combo-papas' : '#catalog');
    }
    history.replaceState({...history.state, bundleOrigin:origin}, '');
    const back = bundlePage.querySelector('.bundle-toolbar a');
    back.href = origin;
    back.setAttribute('aria-label', bundleOrigins.get(origin));
    const member = papa && bundleContent.querySelector('[data-member="' + papa.id + '"]');
    const previousRow = family && bundleContent.querySelector('a[data-bundle="' + lastBundle + '"]');
    const destination = member || previousRow || document.getElementById('bundle-title');
    focusDestination(destination);
    (member || previousRow || bundlePage).scrollIntoView({block:member || previousRow ? 'center' : 'start'});
    return;
  }
  const game = (hash.startsWith('game-') && oldGame) || (offerSlug && gameCatalog.games.find(game => game.shop.includes(offerSlug)));
  if (game) {
    history.replaceState(null, '', '#' + game.section);
    catalog.hidden = true;
    requestAnimationFrame(() => document.getElementById(game.section).scrollIntoView());
    return;
  }
  const show = hash === 'catalog';
  catalog.hidden = !show;
  if (!show) {
    if (hash === papaHome.id) {
      requestAnimationFrame(() => {
        if (lastBundle) focusDestination(papaHome.querySelector('a'));
        papaHome.scrollIntoView({block:'start'});
      });
    }
    if (gameSections.has(hash)) requestAnimationFrame(() => document.getElementById(hash).scrollIntoView());
    return;
  }
  const results = query ? new Map(findGames(query).map((entry, index) => [entry.key, index])) : null;
  let count = 0;
  let bundleMatches = 0;
  for (const row of bundleRows.querySelectorAll('[data-bundle]')) {
    const slug = row.dataset.bundle;
    row.hidden = Boolean(results && !results.has(slug));
    row.style.order = results?.get(slug) ?? '';
    if (!row.hidden) bundleMatches++;
  }
  document.getElementById('shop-bundles').hidden = bundleMatches === 0;
  for (const card of cards) {
    const id = card.dataset.game;
    card.hidden = Boolean(results && !results.has(id));
    card.style.order = results?.get(id) ?? '';
    if (!card.hidden) count++;
  }
  document.getElementById('shop-games-title').hidden = count === 0;
  filter.hidden = !query;
  filter.querySelector('p').textContent = (count + bundleMatches) + ' kết quả cho “' + query + '”';
  requestAnimationFrame(() => {
    const previousRow = lastBundle && bundleRows.querySelector('a[href="#offer-' + lastBundle + '"]');
    if (previousRow && !previousRow.hidden) {
      focusDestination(previousRow);
      previousRow.scrollIntoView({block:'center'});
    } else catalog.scrollIntoView();
  });
}
window.addEventListener('hashchange', openCatalogForHash);

function updateSuggestions() {
  const entries = findGames(searchInput.value).slice(0, 7);
  suggestions.replaceChildren();
  suggestions.hidden = !entries.length;
  emptySearch.hidden = !searchInput.value.trim() || entries.length > 0;
  for (const entry of entries) {
    const li = document.createElement('li');
    const link = document.createElement('a');
    link.href = entry.href;
    const icon = document.createElement('img');
    icon.src = entry.icon;
    icon.alt = '';
    icon.width = icon.height = 42;
    link.append(icon, document.createTextNode(entry.title));
    li.append(link);
    suggestions.append(li);
  }
}
searchInput.addEventListener('input', updateSuggestions);
search.addEventListener('keydown', event => {
  if (!['ArrowUp','ArrowDown'].includes(event.key)) return;
  const links = [...suggestions.querySelectorAll('a')];
  if (!links.length) return;
  event.preventDefault();
  const next = links.indexOf(document.activeElement) + (event.key === 'ArrowDown' ? 1 : -1);
  if (next < 0) searchInput.focus();
  else links[Math.min(next, links.length - 1)].focus();
});
search.addEventListener('submit', event => {
  event.preventDefault();
  query = searchInput.value.trim();
  showPanel(null);
  if (location.hash === '#catalog') openCatalogForHash();
  else location.hash = 'catalog';
});

function resetSearch() {
  query = searchInput.value = '';
  updateSuggestions();
}
filter.querySelector('button').addEventListener('click', () => {
  resetSearch();
  openCatalogForHash();
});
document.addEventListener('click', event => {
  const link = event.target.closest('a[href="#catalog"]');
  if (!link) return;
  resetSearch();
  if (location.hash === link.hash) {
    event.preventDefault();
    openCatalogForHash();
  }
});

const photo = document.querySelector('.photo-dialog');
const largeImage = photo.querySelector('img');
const caption = photo.querySelector('p');
document.querySelectorAll('[data-photo]').forEach(link => {
  link.addEventListener('click', event => {
    if (typeof photo.showModal !== 'function' || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    largeImage.src = link.href;
    largeImage.alt = link.querySelector('img').alt;
    caption.textContent = largeImage.alt;
    photo.showModal();
  });
});
photo.addEventListener('click', event => {
  if (event.target === photo) photo.close();
});

openCatalogForHash();
