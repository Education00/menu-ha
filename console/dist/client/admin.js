const byId = id => document.getElementById(id);
const statusLine = byId('status');
const form = byId('config');
const products = byId('products');
const price = new Intl.NumberFormat('vi-VN', {style:'currency', currency:'VND'});

async function request(path, options) {
  const response = await fetch('/api/admin/' + path, {cache:'no-store', ...options});
  const data = await response.json();
  if (response.ok) return data;
  if (response.status === 401 || response.status === 403) {
    form.hidden = products.hidden = true;
    byId('key').value = '';
    byId('list').replaceChildren();
    byId('login').hidden = response.status !== 401;
    byId('logout').hidden = response.status === 401;
  }
  throw new Error(data.error || 'Không thể kết nối. Vui lòng thử lại.');
}

function showProducts(items) {
  const rows = items.map(item => {
    const row = document.createElement('li');
    const amount = document.createElement('span');
    amount.textContent = price.format(item.price);
    row.append(document.createTextNode(item.name), amount);
    return row;
  });
  byId('list').replaceChildren(...rows);
  products.hidden = false;
  statusLine.textContent = 'Đã đọc ' + items.length + ' sản phẩm từ Tạp Hóa ID.';
}

async function run(button, action) {
  button.disabled = true;
  try { await action(); }
  catch (error) { statusLine.textContent = error.message; }
  finally { button.disabled = false; }
}

async function init() {
  byId('retry').hidden = true;
  try {
    const {connected} = await request('shop');
    byId('logout').hidden = form.hidden = false;
    products.hidden = !connected;
    statusLine.textContent = connected ? 'Đã lưu kết nối với web mẹ.' : 'Nhập API key để đồng bộ giá sản phẩm.';
  } catch (error) {
    statusLine.textContent = error.message;
    byId('retry').hidden = !byId('login').hidden || !byId('logout').hidden;
  }
}

form.addEventListener('submit', event => {
  event.preventDefault();
  run(form.querySelector('button'), async () => {
    statusLine.textContent = 'Đang kiểm tra kết nối…';
    const result = await request('shop', {method:'PUT', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({key:byId('key').value.trim()})});
    byId('key').value = '';
    showProducts(result.products);
  });
});
byId('refresh').onclick = () => run(byId('refresh'), async () => showProducts((await request('products')).products));
byId('retry').onclick = init;
init();
