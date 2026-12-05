const shopBundles = new Map();
for (const [slug, offer] of Object.entries(gameCatalog.offers)) {
  if (offer.size < 2) continue;
  const games = gameCatalog.games.filter(game => game.shop.includes(slug));
  shopBundles.set(slug, {...offer, slug, games});
}

const bundlePage = document.getElementById('bundle-page');
const bundleContent = document.getElementById('bundle-content');
const shareResult = bundlePage.querySelector('.bundle-share-result');

function bundleCover(bundle) {
  const images = bundle.games.slice(0, 4).map(game =>
    '<img width="80" height="80" src="' + escapeText(game.icon || game.art) + '" alt="" decoding="async">');
  return '<span class="bundle-cover" aria-hidden="true">' + images.join('') + '</span>';
}

const papaBundles = [...shopBundles.values()].filter(pack => pack.games.every(isPapaGame));
const papaGames = gameCatalog.games.filter(isPapaGame);
papaHome.innerHTML = '<div class="papa-feature"><a class="papa-bundle-entry" href="#combo-papas">' +
  bundleCover({games:papaGames}) + '<div class="papa-bundle-copy"><h2 id="papa-series-title">Combo Papa’s To Go!</h2>' +
  '<p>Flipline Studios</p><p>Trọn bộ ' + papaGames.length + ' trò chơi</p>' +
  '<span class="papa-details">Xem chi tiết</span></div></a></div>';
papaHome.addEventListener('click', event => {
  if (event.target.closest('a') && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
    history.replaceState(history.state, '', '#' + papaHome.id);
  }
});

const bundleRows = document.querySelector('.shop-bundle-list');
function bundleRow(bundle) {
  return '<a class="bundle-row" data-bundle="' + escapeText(bundle.slug) + '" href="#offer-' + escapeText(bundle.slug) + '">' + bundleCover(bundle) +
    '<span class="bundle-row-copy"><strong>' + escapeText(bundle.title) + '</strong><small>' +
    bundle.games.length + ' game · <span data-bundle-price="' + escapeText(bundle.slug) +
    '"></span></small></span><span class="bundle-pill">Xem</span></a>';
}

function renderPapaCollection() {
  bundleContent.innerHTML = '<header class="bundle-head">' + bundleCover({games:papaGames}) +
    '<div><h1 id="bundle-title" tabindex="-1">Combo Papa’s To Go!</h1><p>Flipline Studios</p></div></header>' +
    '<section class="bundle-members"><h2>Gói</h2><ul>' +
    papaBundles.map(bundle => '<li>' + bundleRow(bundle) + '</li>').join('') + '</ul></section>';
  updateBundlePrices(bundleContent);
  shareResult.replaceChildren();
}

bundleRows.innerHTML = [...shopBundles.values()].sort((a, b) =>
  Number(a.developer === 'Nhiều studio') - Number(b.developer === 'Nhiều studio') ||
  a.developer.localeCompare(b.developer, 'vi') ||
  a.title.localeCompare(b.title, 'vi', {numeric:true})).map(bundleRow).join('');
updateBundlePrices(bundleRows);

function renderBundle(bundle) {
  const memberRows = bundle.games.map(game => {
    const papa = isPapaGame(game);
    const wrapper = papa ? '<div class="bundle-row" tabindex="-1"' : '<a class="bundle-row" href="#' + escapeText(game.section) + '"';
    return '<li>' + wrapper + ' data-member="' + escapeText(game.id) + '">' +
      '<img class="member-icon" width="58" height="58" loading="lazy" decoding="async" src="' +
      escapeText(game.icon || game.art) + '" alt=""><span class="bundle-row-copy"><strong>' +
      escapeText(game.title) + '</strong><small>iPhone · iPad</small></span>' +
      (papa ? '</div>' : '<span class="bundle-pill">Xem</span></a>') + '</li>';
  });
  const previewCards = bundle.games.map(game =>
    '<li><a class="bundle-preview" data-demo="' + escapeText(game.id) + '" href="' + escapeText(game.demo.url) +
    '"><img width="672" height="378" loading="lazy" decoding="async" src="' + escapeText(game.art) +
    '" alt=""><span><strong>' + escapeText(game.title) + '</strong><small>' +
    (game.demo.type === 'web' ? 'Chơi bản web ↗' : 'Xem demo ▸') + '</small></span></a></li>');
  bundleContent.innerHTML =
    '<header class="bundle-head">' + bundleCover(bundle) + '<div><h1 id="bundle-title" tabindex="-1">' +
    escapeText(bundle.title) + '</h1><p>' + escapeText(bundle.category) + '</p><a class="bundle-buy" href="' +
    escapeText(sourceURL(bundle.slug)) + '" data-bundle-price="' + escapeText(bundle.slug) +
    '"></a></div></header>' +
    '<dl class="bundle-facts"><div><dt>Nền tảng</dt><dd>iOS</dd></div><div><dt>Danh mục</dt><dd>' +
    escapeText(bundle.category) + '</dd></div><div><dt>Nhà phát triển</dt><dd>' + escapeText(bundle.developer) + '</dd></div></dl>' +
    '<section class="bundle-members"><h2>' + bundle.games.length + ' trò chơi trong gói này</h2><ul>' +
    memberRows.join('') + '</ul></section><section class="bundle-previews"><h2>Xem trước</h2>' +
    '<ul class="preview-rail" aria-label="Demo các game trong gói">' + previewCards.join('') + '</ul></section>';
  updateBundlePrices(bundleContent);
  shareResult.replaceChildren();
}

bundlePage.querySelector('#share-bundle').addEventListener('click', async () => {
  const title = document.getElementById('bundle-title').textContent;
  const url = location.href;
  try {
    if (navigator.share) {
      await navigator.share({title, url});
      return;
    }
    await navigator.clipboard.writeText(url);
    shareResult.textContent = 'Đã sao chép liên kết gói.';
  } catch (error) {
    if (error.name === 'AbortError') return;
    const input = document.createElement('input');
    input.readOnly = true;
    input.value = url;
    input.setAttribute('aria-label','Liên kết gói');
    shareResult.replaceChildren(input);
    input.select();
  }
});
