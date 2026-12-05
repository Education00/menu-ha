import {authAction} from './admin-auth.js';
import {adminPage} from './admin-page.js';
import {shopAdmin, shopConfig, readServices} from './shop.js';

const pricePage = 'https://taphoaid.net/featured';
const refreshAfter = 15 * 60 * 1000;
let priceCache = {};

export function readPrices(html) {
  // Match each price to its own product card, including cards with a sale badge.
  const cards = html.split(/(?=<a\b[^>]*class="[^"]*\bproduct-title-clamp\b[^"]*")/i).slice(1);
  const prices = Object.create(null);
  for (const card of cards) {
    const opening = card.slice(0, card.indexOf('>') + 1);
    const slug = opening.match(/\bhref="https:\/\/taphoaid\.net\/product\/([a-z0-9-]+)"/)?.[1];
    const amount = card.match(/<span\b[^>]*class="[^"]*\bprice-text\b[^"]*"[^>]*>\s*(\d+(?:[,.]\d{3})*)\s*[₫đ]\s*<\/span>/i)?.[1];
    if (!slug || !amount) throw new Error('Incomplete price entry');
    const value = Number(amount.replace(/[.,]/g,''));
    if (!Number.isSafeInteger(value)) throw new Error('Invalid price');
    prices[slug] = value;
  }
  if (!Object.keys(prices).length) throw new Error('No prices found');
  return prices;
}

async function fetchList(config) {
  if (config) {
    const services = await readServices(config.key);
    const products = services.filter(p => Object.hasOwn(__PUBLISHED_PRICES__.prices, p.slug));
    return {checkedAt:new Date().toISOString(), prices:Object.fromEntries(products.map(p => [p.slug, p.price]))};
  }
  const response = await fetch(pricePage, {
    headers:{Accept:'text/html'},
    signal:AbortSignal.timeout(9000)
  });
  if (!response.ok) throw new Error('Shop unavailable');
  const prices = readPrices(await response.text());
  return {checkedAt:new Date().toISOString(), prices};
}

function json(value, maxAge) {
  return Response.json(value,{headers:{'Cache-Control':'public, max-age=' + maxAge}});
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const {pathname} = url;
    if (pathname.startsWith('/api/site-service/')) {
      if (!env.CONSOLE_BRIDGE_KEY || request.headers.get('X-Service-Key') !== env.CONSOLE_BRIDGE_KEY) return new Response(null,{status:404});
      const action = pathname.slice('/api/site-service/'.length);
      const headers = new Headers(request.headers);
      headers.delete('oai-authenticated-user-id');
      headers.delete('oai-authenticated-user-email');
      if (headers.get('X-Service-Owner') === '1') {
        headers.set('oai-authenticated-user-id','console-owner');
        headers.set('oai-authenticated-user-email',env.SHOP_ADMIN_EMAIL);
      }
      const internal = new Request(new URL('/api/admin/' + action,url), {method:request.method,headers,body:request.body});
      if (['login','logout','setup'].includes(action)) return authAction(internal,env,action);
      if (action === 'page') return adminPage(internal,env);
      if (action === 'shop' || action === 'products') return shopAdmin(internal,env);
      return new Response(null,{status:404});
    }
    if (['/admin','/admin.html','/admin.js','/admin.css','/admin-location.js'].includes(pathname)) return new Response(null,{status:404});
    if (pathname.startsWith('/api/') && pathname !== '/api/prices') return new Response(null,{status:404});
    if (pathname !== '/api/prices') return env.ASSETS.fetch(request);
    if (request.method !== 'GET') return new Response(null,{status:405,headers:{Allow:'GET'}});
    let cache = priceCache;
    let stage = 'configuration';
    try {
      const config = await shopConfig(env);
      stage = config ? 'services' : 'featured';
      const version = config?.version ?? 'public-page';
      if (priceCache.version !== version) priceCache = {version};
      cache = priceCache;
      if (!cache.lastList || Date.now() - Date.parse(cache.lastList.checkedAt) >= refreshAfter) {
        cache.pending ??= fetchList(config).then(list => { cache.lastList = list; }).finally(() => { cache.pending = null; });
        await cache.pending;
      }
      return json(cache.lastList, 300);
    } catch {
      console.warn('Price refresh unavailable', stage, 'storage bound:', Boolean(env.BUCKET));
      if (cache.lastList) return json(cache.lastList, 60);
      return json(__PUBLISHED_PRICES__, 60);
    }
  }
};
