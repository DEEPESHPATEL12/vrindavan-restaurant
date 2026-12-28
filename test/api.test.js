import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server.js';
import { openStore } from '../src/db.js';
import { hashPassword } from '../src/auth.js';
import { startingMenu } from '../public/shop.js';

const details = { name: 'Test Person', phone: '9876543210', address: '12 Sample Street', pin: '462026' };
const order = { cart: { 'vrindavans-thali': 4 }, coupon: 'VRINDAVAN150', details };

async function start(t) {
  const store = openStore(':memory:');
  store.addUser('Kitchen', '9000000000', await hashPassword('kitchen-pass'), 'admin');
  const app = createApp(store);
  await new Promise((r) => app.listen(0, r));
  t.after(() => { app.close(); app.closeAllConnections(); store.close(); });
  const base = `http://localhost:${app.address().port}`;
  const client = () => {
    let cookie = '';
    return async (method, path, body, headers = {}) => {
      const res = await fetch(base + path, { method, headers: { ...(cookie && { cookie }), ...headers }, body: body && JSON.stringify(body) });
      const set = res.headers.get('set-cookie');
      if (set) cookie = set.split(';')[0];
      return { status: res.status, set, ...(await res.json()) };
    };
  };
  return { base, client };
}
async function people(t) {
  const s = await start(t);
  const guest = s.client(), asha = s.client(), admin = s.client();
  await asha('POST', '/api/signup', { name: 'Asha Test', phone: '+91 98765 43210', password: 'long-enough' });
  await admin('POST', '/api/login', { phone: '9000000000', password: 'kitchen-pass' });
  return { ...s, guest, asha, admin };
}

test('accounts: sign up, duplicate, wrong password, sign out', async (t) => {
  const { client, asha } = await people(t);
  const me = await asha('GET', '/api/me');
  assert.equal(me.user.role, 'customer');
  assert.equal(me.user.password, undefined);
  const b = client();
  assert.equal((await b('POST', '/api/signup', { name: 'B B', phone: '9876543210', password: 'long-enough', role: 'admin' })).status, 409);
  const made = await b('POST', '/api/signup', { name: 'B B', phone: '9876543211', password: 'long-enough', role: 'admin' });
  assert.equal(made.user.role, 'customer'); // role cannot be chosen
  assert.match(made.set, /HttpOnly; SameSite=Lax/);
  assert.equal((await b('POST', '/api/signup', { name: '', phone: '1', password: 'x' })).status, 422);
  assert.equal((await b('POST', '/api/login', { phone: '9876543210', password: 'wrong' })).status, 401);
  await asha('POST', '/api/logout');
  assert.equal((await asha('GET', '/api/orders')).status, 401);
});
test('repeated wrong passwords are blocked', async (t) => {
  const c = (await start(t)).client();
  for (let i = 0; i < 8; i++) assert.equal((await c('POST', '/api/login', { phone: '9000000000', password: 'no' })).status, 401);
  assert.equal((await c('POST', '/api/login', { phone: '9000000000', password: 'kitchen-pass' })).status, 429);
});
test('ordering: server prices it, only the owner and kitchen see it', async (t) => {
  const { client, guest, asha, admin } = await people(t);
  assert.equal((await guest('POST', '/api/orders', order)).status, 401);
  const made = await asha('POST', '/api/orders', { ...order, total: 1 });
  assert.deepEqual([made.order.orderNo, made.order.total, made.order.status, made.order.items[0].qty], ['VR-1001', 600 - 150 + 23 + 30, 'placed', 4]);
  const other = client();
  await other('POST', '/api/signup', { name: 'Other', phone: '9876543212', password: 'long-enough' });
  assert.equal((await other('GET', '/api/orders')).orders.length, 0);
  assert.equal((await other('POST', '/api/orders/1/cancel')).status, 404);
  const all = await admin('GET', '/api/admin/orders');
  assert.deepEqual([all.orders.length, all.today.orders, all.today.sales], [1, 1, 503]);
});
test('bad orders are refused', async (t) => {
  const { asha } = await people(t);
  for (const bad of [{ cart: {} }, { cart: { nope: 1 } }, { cart: { kheer: -1 } }, { cart: { kheer: 1.5 } }, { cart: { kheer: 51 } }, { cart: { kheer: 1 } }, { details: { ...details, pin: '110001' } }, { details: null }])
    assert.equal((await asha('POST', '/api/orders', { ...order, ...bad })).status, 422, JSON.stringify(bad));
  assert.equal((await asha('GET', '/api/orders')).orders.length, 0);
});
test('order moves step by step; cancel and review rules', async (t) => {
  const { asha, admin } = await people(t);
  await asha('POST', '/api/orders', order);
  await asha('POST', '/api/orders', order);
  assert.equal((await asha('POST', '/api/orders/2/cancel')).order.status, 'cancelled');
  assert.equal((await admin('PATCH', '/api/admin/orders/1', { status: 'delivered' })).status, 409);
  assert.equal((await asha('POST', '/api/reviews', { rating: 5, text: 'Too early' })).status, 403);
  for (const status of ['preparing', 'on_the_way', 'delivered']) assert.equal((await admin('PATCH', '/api/admin/orders/1', { status })).order.status, status);
  assert.equal((await asha('POST', '/api/orders/1/cancel')).status, 409);
  assert.equal((await admin('PATCH', '/api/admin/orders/1', { status: 'cancelled' })).status, 409);
  assert.equal((await asha('POST', '/api/reviews', { rating: 9, text: 'Lovely' })).status, 422);
  await asha('POST', '/api/reviews', { rating: 4, text: 'Good food' });
  const { reviews } = await asha('POST', '/api/reviews', { rating: 5, text: 'Great food' });
  assert.deepEqual([reviews.length, reviews[0].name, reviews[0].rating], [1, 'Asha', 5]);
});
test('menu: 148 dishes, only the kitchen can change it', async (t) => {
  const { guest, asha, admin } = await people(t);
  assert.equal((await guest('GET', '/api/menu')).dishes.length, 148);
  assert.equal(startingMenu.length, 148);
  assert.equal((await guest('POST', '/api/admin/dishes', {})).status, 401);
  assert.equal((await asha('PATCH', '/api/admin/dishes/kheer', { price: 1 })).status, 403);
  assert.equal((await admin('PATCH', '/api/admin/dishes/kheer', { price: 0 })).status, 422);
  assert.equal((await admin('PATCH', '/api/admin/dishes/kheer', { price: 45 })).dish.price, 45);
  assert.equal((await admin('POST', '/api/admin/dishes', { name: 'Kheer', price: 60, cat: 'Kuch meetha' })).dish.id, 'kheer-2');
  await admin('PATCH', '/api/admin/dishes/vrindavans-thali', { available: false });
  assert.match((await asha('POST', '/api/orders', order)).error, /sold out/);
  assert.equal((await admin('DELETE', '/api/admin/dishes/kheer-2')).status, 200);
  assert.equal((await admin('DELETE', '/api/admin/dishes/kheer-2')).status, 404);
});
test('other websites, bad requests and private files are blocked', async (t) => {
  const { base, guest, asha } = await people(t);
  assert.equal((await asha('POST', '/api/orders', order, { origin: 'https://evil.example' })).status, 403);
  assert.equal((await fetch(base + '/api/login', { method: 'POST', body: '[1' })).status, 400);
  assert.equal((await guest('DELETE', '/api/menu')).status, 405);
  assert.equal((await fetch(base + '/')).status, 200);
  for (const p of ['/..%2fserver.js', '/..%2fdata%2frestaurant.db', '/nope']) assert.equal((await fetch(base + p)).status, 404);
});
