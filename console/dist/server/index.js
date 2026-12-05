const service = 'https://rockstar-home-replica-nv.hacteeeee.chatgpt.site/api/site-service/';
const allowed = new Set(['login','setup','logout','page','shop','products']);
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const action = url.pathname === '/' ? 'page' : url.pathname.match(/^\/api\/admin\/([a-z]+)$/)?.[1];
    if (!allowed.has(action)) return env.ASSETS.fetch(request);
    if (!env.CONSOLE_BRIDGE_KEY) return new Response(null,{status:503});
    if (!['GET','HEAD'].includes(request.method) && request.headers.get('Origin') !== url.origin) return new Response(null,{status:403});
    const headers = new Headers({'X-Service-Key':env.CONSOLE_BRIDGE_KEY});
    const session = request.headers.get('Cookie')?.match(/(?:^|;\s*)(__Host-ha_admin=[0-9a-f]{64})(?:;|$)/)?.[1];
    if(session) headers.set('Cookie',session);
    const type = request.headers.get('Content-Type');
    if(type) headers.set('Content-Type',type);
    if (request.headers.get('oai-authenticated-user-id') && env.CONSOLE_OWNER && request.headers.get('oai-authenticated-user-email')?.toLowerCase() === env.CONSOLE_OWNER.toLowerCase()) headers.set('X-Service-Owner','1');
    headers.set('Origin',new URL(service).origin);
    const upstream = await fetch(service+action,{method:request.method,headers,body:request.body,redirect:'manual'});
    const out = new Headers({'Cache-Control':'private, no-store','X-Robots-Tag':'noindex','Referrer-Policy':'no-referrer','Content-Type':upstream.headers.get('Content-Type') || 'text/plain'});
    const redirect = upstream.headers.get('Location');
    if (redirect) {
      const target = new URL(redirect,service);
      if(target.origin !== new URL(service).origin) return new Response(null,{status:502});
      out.set('Location',target.pathname+target.search);
    }
    for(const cookie of upstream.headers.getSetCookie()) if(cookie.startsWith('__Host-ha_admin=')) out.append('Set-Cookie',cookie);
    return new Response(upstream.body,{status:upstream.status,headers:out});
  }
};
