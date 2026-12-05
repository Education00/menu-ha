import {adminAccess} from './admin-auth.js';
const servicesURL = 'https://taphoaid.net/api/v1/services';
const configObject = 'private/shop-api-v1';
const encoder = new TextEncoder();

async function encryptionKey(env) {
  const bytes = Uint8Array.from(atob(env.SHOP_CONFIG_SECRET), char => char.charCodeAt(0));
  return crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

function base64(bytes) {
  return btoa(String.fromCharCode(...new Uint8Array(bytes)));
}

async function saveKey(env, token) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({name:'AES-GCM', iv}, await encryptionKey(env), encoder.encode(token));
  await env.BUCKET.put(configObject, JSON.stringify({iv:base64(iv), token:base64(encrypted)}));
}

export async function shopConfig(env) {
  const entry = await env.BUCKET.get(configObject);
  if (!entry) return null;
  const stored = await entry.json();
  const decode = value => Uint8Array.from(atob(value), char => char.charCodeAt(0));
  const plain = await crypto.subtle.decrypt({name:'AES-GCM', iv:decode(stored.iv)}, await encryptionKey(env), decode(stored.token));
  return {key:new TextDecoder().decode(plain), version:entry.etag};
}

export async function readServices(key) {
  const response = await fetch(servicesURL, {
    method:'POST', headers:{Accept:'application/json', Authorization:'Bearer ' + key},
    redirect:'error', signal:AbortSignal.timeout(9000)
  });
  if (!response.ok) throw new Error('Shop request failed');
  const body = await response.json();
  if (body.status !== true || !Array.isArray(body.services)) throw new Error('Invalid shop response');
  return body.services.map(service => {
    const url = new URL(service.url);
    const slug = url.pathname.match(/^\/product\/([a-z0-9-]+)\/?$/)?.[1];
    const price = typeof service.price === 'string' && /^\d+$/.test(service.price) ? Number(service.price) : service.price;
    if (url.origin !== 'https://taphoaid.net' || !slug || !Number.isSafeInteger(price) || price < 0 ||
        typeof service.name !== 'string' || !service.name.trim()) throw new Error('Invalid product');
    return {slug, name:service.name, price};
  });
}

const privateJSON = (data, status = 200, headers = {}) => Response.json(data, {
  status, headers:{'Cache-Control':'private, no-store', ...headers}
});

export async function shopAdmin(request, env) {
  const {pathname, origin} = new URL(request.url);
  const access = await adminAccess(request, env);
  if (access === 401) return privateJSON({error:'Vui lòng đăng nhập bằng tài khoản quản trị.'}, 401);
  if (access === 403) return privateJSON({error:'Tài khoản này chưa có quyền quản trị.'}, 403);
  const productsRoute = pathname === '/api/admin/products';
  const allow = productsRoute ? 'GET' : 'GET, PUT';
  if (request.method === 'GET') {
    try {
      const config = await shopConfig(env);
      if (!productsRoute) return privateJSON({connected:Boolean(config)});
      if (!config) return privateJSON({error:'Hãy kết nối web mẹ trước.'}, 409);
      return privateJSON({products:await readServices(config.key)});
    } catch {
      return privateJSON({error:'Chưa đọc được cấu hình hoặc sản phẩm. Vui lòng thử lại.'}, 503);
    }
  }
  if (productsRoute || request.method !== 'PUT') return privateJSON({}, 405, {Allow:allow});
  if (request.headers.get('Origin') !== origin) return privateJSON({}, 403);
  if (request.headers.get('Content-Type')?.split(';')[0] !== 'application/json') return privateJSON({}, 415);
  let key;
  try { key = (await request.json()).key; } catch { return privateJSON({}, 400); }
  if (typeof key !== 'string' || !/^[!-~]{1,2048}$/.test(key)) return privateJSON({error:'API key không hợp lệ.'}, 400);
  let products;
  try { products = await readServices(key); }
  catch { return privateJSON({error:'Chưa xác thực được API key với Tạp Hóa ID. Kiểm tra key và thử lại.'}, 502); }
  try { await saveKey(env, key); }
  catch { return privateJSON({error:'Chưa lưu được cấu hình. Vui lòng thử lại.'}, 503); }
  return privateJSON({connected:true, products});
}
