const libraryGames = new Map(gameCatalog.games.map(game => [game.id, game]));
const gameSections = new Map(gameCatalog.games.map(game => [game.section, game]));
const isPapaGame = game => game.id.startsWith('papas-');
const offerPrices = new Map(Object.entries(gameCatalog.offers).map(([slug, offer]) => [slug, offer.amount]));
const currencyVN = new Intl.NumberFormat('vi-VN');
const sourceURL = slug => 'https://taphoaid.net/product/' + slug;
const escapeText = text => String(text).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

function preferredOffer(game) {
  const available = game.shop.filter(slug => offerPrices.has(slug)).map(slug => ({
    slug, size:gameCatalog.offers[slug].size, amount:offerPrices.get(slug)
  }));
  available.sort((a, b) => Number(a.size > 1) - Number(b.size > 1) || a.amount - b.amount || a.size - b.size);
  if (available.length) {
    const {slug, size, amount} = available[0];
    return {
      label:currencyVN.format(amount) + ' ₫',
      context:size > 1 ? 'Giá cả gói ' + size + ' game' : 'Giá dịch vụ',
      url:size > 1 ? '#offer-' + slug : sourceURL(slug)
    };
  }
  if (game.apple) {
    const {price, currency, url, model} = game.apple;
    return {label:currencyVN.format(price) + (currency === 'VND' ? ' ₫' : ' ' + currency), context:model, url};
  }
  return {label:'Xem giá', context:'Kiểm tra giá tại shop', url:sourceURL(game.shop[0])};
}

function newGameSection(game) {
  const section = document.createElement('section');
  section.className = 'lc-feature game-feature';
  section.id = game.section;
  section.setAttribute('aria-label', game.title);
  const local = game.demo.type === 'mp4';
  const video = local ? '<video muted playsinline loop preload="none" data-wide="' +
    escapeText(game.demo.src) + '" data-square="' + escapeText(game.demo.src) + '" aria-label="' + escapeText(game.title) + '"></video>' : '';
  const control = game.demo.type === 'web'
    ? '<a href="' + escapeText(game.demo.url) + '" class="lc-toggle web-play" aria-label="Chơi bản web">▶</a>'
    : '<button type="button" class="lc-toggle lc-clip-toggle" aria-label="Phát video nền"><span aria-hidden="true"></span></button>';
  section.innerHTML = '<div class="lc-feature-stage"><div class="lc-feature-track"><div class="lc-feature-media">' +
    '<div class="lc-feature-footage"><picture><img loading="lazy" decoding="async" alt="" src="' + escapeText(game.art) +
    '"></picture>' + video + '</div>' + control + '</div></div></div>' +
    '<div class="lc-inner lc-feature-info"><div><div class="lc-crumbs"><a href="#catalog">Thư viện game iOS</a></div>' +
    '<h2>' + escapeText(game.title) + '</h2><p>' + escapeText(game.description) + '</p>' +
    '<div class="lc-actions game-actions"></div></div></div>';
  return section;
}

const catalogGrid = document.getElementById('games-grid');
const librarySection = document.getElementById('library');
const extraSections = document.createDocumentFragment();
const cardList = document.createDocumentFragment();
const papaHome = document.createElement('section');
papaHome.id = 'serie-papas';
papaHome.className = 'lc-inner papa-home';
papaHome.setAttribute('aria-labelledby', 'papa-series-title');
for (const game of gameCatalog.games) {
  if (isPapaGame(game)) continue;
  let section = document.getElementById(game.section);
  if (!section) {
    section = newGameSection(game);
    extraSections.append(section);
  }
  section.dataset.game = game.id;
  const icon = document.createElement('img');
  icon.className = 'feature-app-icon';
  icon.src = game.icon;
  icon.width = icon.height = 64;
  icon.alt = '';
  icon.loading = 'lazy';
  icon.decoding = 'async';
  section.querySelector('.lc-feature-media').append(icon);
  const actions = section.querySelector('.game-actions');
  actions.innerHTML = '<a class="lc-btn lc-primary" data-price-for="' + escapeText(game.id) + '"></a>';
  if (!game.shop.some(slug => gameCatalog.offers[slug].size === 1)) continue;
  const card = document.createElement('article');
  card.className = 'catalog-card offer-card';
  card.dataset.game = game.id;
  const anchor = '#' + escapeText(game.section);
  card.innerHTML = '<a class="offer-art" href="' + anchor + '" aria-label="' + escapeText(game.title) +
    '"><img src="' + escapeText(game.icon) + '" alt="" width="58" height="58" loading="lazy" decoding="async"></a>' +
    '<div class="offer-copy"><h3><a href="' + anchor + '">' + escapeText(game.title) + '</a></h3>' +
    '<a class="offer-price" data-price-for="' + escapeText(game.id) + '"></a>' +
    '<a class="offer-demo" href="' + anchor + '">Xem game</a></div>';
  cardList.append(card);
}
librarySection.before(extraSections, papaHome);
catalogGrid.append(cardList);
for (const story of document.querySelectorAll('.lc-story')) {
  const game = gameSections.get(story.hash.slice(1));
  if (game) story.querySelector('.story-price').dataset.priceFor = game.id;
}
for (const slide of document.querySelectorAll('.rg-slide-links')) {
  const [demo, purchase] = slide.querySelectorAll('a');
  const game = gameSections.get(demo.hash.slice(1));
  if (game) purchase.dataset.priceFor = game.id;
}

function updateBundlePrices(root) {
  for (const target of root.querySelectorAll('[data-bundle-price]')) {
    const price = offerPrices.get(target.dataset.bundlePrice);
    target.textContent = price === undefined ? 'Xem giá tại shop' : currencyVN.format(price) + ' ₫';
  }
}

function paintPrices() {
  updateBundlePrices(document);
  const offers = new Map(gameCatalog.games.map(game => [game.id, preferredOffer(game)]));
  for (const target of document.querySelectorAll('[data-price-for]')) {
    const game = libraryGames.get(target.dataset.priceFor);
    const offer = offers.get(game.id);
    target.textContent = offer.label;
    if (target.matches('a')) {
      target.href = offer.url;
      target.setAttribute('aria-label', game.title + ' · ' + offer.context + ' · ' + offer.label);
    }
  }
}
paintPrices();
let lastPriceCheck = 0;
async function refreshPrices() {
  if (Date.now() - lastPriceCheck < 15 * 60 * 1000 || document.hidden) return;
  lastPriceCheck = Date.now();
  try {
    const response = await fetch('/api/prices', {headers:{Accept:'application/json'}});
    if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) return;
    const {prices, checkedAt} = await response.json();
    if (!prices || !Number.isFinite(Date.parse(checkedAt)) || Date.parse(checkedAt) < Date.parse(gameCatalog.checkedAt)) return;
    let changed = false;
    for (const slug of Object.keys(gameCatalog.offers)) {
      const amount = prices[slug];
      if (Number.isSafeInteger(amount) && amount >= 0) {
        if (offerPrices.get(slug) === amount) continue;
        offerPrices.set(slug, amount);
      } else if (!offerPrices.delete(slug)) continue;
      changed = true;
    }
    if (changed) paintPrices();
  } catch { /* The last published price list remains available offline. */ }
}
refreshPrices();
document.addEventListener('visibilitychange', refreshPrices);
window.setInterval(refreshPrices, 15 * 60 * 1000);
