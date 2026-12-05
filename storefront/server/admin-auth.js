const accountKey = 'private/admin/account';
const cookie = '__Host-ha_admin';
const encoder = new TextEncoder();
const hex = bytes => Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2,'0')).join('');
const random = size => hex(crypto.getRandomValues(new Uint8Array(size)));
const digest = async value => hex(await crypto.subtle.digest('SHA-256',encoder.encode(value)));
const back = '/?admin';
const headers = {'Cache-Control':'private, no-store','Content-Type':'text/html; charset=utf-8','X-Robots-Tag':'noindex'};
const cookieFlags = '; Path=/; Secure; HttpOnly; SameSite=Lax';

async function verifier(password,salt) {
  const key = await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveBits']);
  return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:encoder.encode(salt),iterations:100000,hash:'SHA-256'},key,256));
}

async function sessionPath(request) {
  const token = request.headers.get('Cookie')?.match(/(?:^|;\s*)__Host-ha_admin=([0-9a-f]{64})(?:;|$)/)?.[1];
  return token && 'private/admin/sessions/' + await digest(token);
}

export async function adminAccess(request,env) {
  const path = await sessionPath(request);
  const session = path && await env.BUCKET.get(path);
  return session && Number(await session.text()) > Date.now() ? 200 : 401;
}

function owner(request,env) {
  const email = request.headers.get('oai-authenticated-user-email');
  return request.headers.has('oai-authenticated-user-id') && email && email.toLowerCase() === env.SHOP_ADMIN_EMAIL?.toLowerCase();
}

export function credentialsPage(setup=false,message='') {
  const title = setup ? 'Tạo tài khoản quản trị' : 'Đăng nhập quản trị';
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><link rel="stylesheet" href="/admin.css">${setup?'':'<script src="/admin-location.js"></script>'}</head>
<body><main><h1>${title}</h1><p role="status">${message}</p>
<form method="post" action="/api/admin/${setup?'setup':'login'}">
<label>Tài khoản<input name="username" value="admin" readonly autocomplete="username"></label>
<label>Mật khẩu<input name="password" type="password" required maxlength="256" ${setup?'minlength="6" autocomplete="new-password"':'autocomplete="current-password"'}></label>
${setup?'<p>Dùng mật khẩu dài ít nhất 6 ký tự.</p>':''}<button>${title}</button></form></main></body></html>`;
}

function redirect(location, extra={}) {
  return new Response(null,{status:303,headers:{...headers,Location:location,...extra}});
}

// Reserve the attempt before checking the password so parallel requests share the limit.
async function allowAttempt(request,env) {
  const path='private/admin/attempts/'+await digest(request.headers.get('CF-Connecting-IP') || 'shared');
  const entry=await env.BUCKET.get(path);
  let window=entry && await entry.json();
  if (!window || window.until<=Date.now()) window={count:0,until:Date.now()+600000};
  if (window.count>=10) return false;
  window.count++;
  const onlyIf=entry?{etagMatches:entry.etag}:{etagDoesNotMatch:'*'};
  return Boolean(await env.BUCKET.put(path,JSON.stringify(window),{onlyIf}));
}

export async function authAction(request,env,action) {
  const setup=action==='setup';
  if (request.method!=='POST' && !(setup && request.method==='GET')) return new Response(null,{status:405});
  if (request.method==='POST' && request.headers.get('Origin')!==new URL(request.url).origin) return new Response(null,{status:403});
  if (action==='logout') {
    const path=await sessionPath(request);
    if(path) await env.BUCKET.delete(path);
    return redirect(back,{'Set-Cookie':cookie+'=; Max-Age=0'+cookieFlags});
  }
  if(setup && !owner(request,env)) {
    if (!request.headers.has('oai-authenticated-user-id') && request.method==='GET') return redirect('/signin-with-chatgpt?return_to=%2Fapi%2Fadmin%2Fsetup');
    return new Response('Chỉ chủ trang được tạo tài khoản.',{status:403,headers});
  }
  const account=await env.BUCKET.get(accountKey);
  if(setup && account) return redirect(back);
  if(request.method==='GET') return new Response(credentialsPage(true),{headers});
  const fail=(message,status)=>new Response(credentialsPage(setup,message),{status,headers});
  if(!setup && !await allowAttempt(request,env)) return fail('Vui lòng thử lại sau 10 phút.',429);
  const fields=await request.formData().catch(()=>null);
  const password=fields?.get('password');
  if(fields?.get('username')!=='admin' || typeof password!=='string' || password.length>256) return fail('Thông tin đăng nhập không hợp lệ.',400);
  if(setup) {
    if(password.length<6) return fail('Mật khẩu cần ít nhất 6 ký tự.',400);
    const salt=random(16);
    const created=await env.BUCKET.put(accountKey,JSON.stringify({salt,hash:await verifier(password,salt)}),{onlyIf:{etagDoesNotMatch:'*'}});
    if(!created) return redirect(back);
  } else {
    const record=account && await account.json();
    if(!record || !crypto.subtle.timingSafeEqual(encoder.encode(await verifier(password,record.salt)),encoder.encode(record.hash))) return fail('Sai tài khoản hoặc mật khẩu.',401);
  }
  const token=random(32);
  await env.BUCKET.put('private/admin/sessions/'+await digest(token),String(Date.now()+4*3600000));
  return redirect(back,{'Set-Cookie':cookie+'='+token+'; Max-Age=14400'+cookieFlags});
}
