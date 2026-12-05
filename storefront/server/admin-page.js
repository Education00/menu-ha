import dashboard from './admin.html?raw';
import {adminAccess, credentialsPage} from './admin-auth.js';

export async function adminPage(request, env) {
  const headers = {
    'Content-Type':'text/html; charset=utf-8',
    'Cache-Control':'private, no-store',
    'X-Robots-Tag':'noindex',
    'X-Content-Type-Options':'nosniff'
  };
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response(null, {status:405, headers:{...headers, Allow:'GET, HEAD'}});
  }
  const status = await adminAccess(request, env);
  const body = status === 200 ? dashboard : credentialsPage();
  return new Response(request.method === 'HEAD' ? null : body, {status, headers});
}
