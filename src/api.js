import { checkAccount, checkDetails, checkDish, cleanPhone, NEXT, priceOrder, rupees, shop } from '../public/shop.js';
import { createLimiter, hashPassword, hashToken, newToken, passwordMatches, WEEK } from './auth.js';

export class HttpError extends Error {
  constructor(status, message, fields) { super(message); this.status = status; this.fields = fields; }
}
const stopIf = (fields, message) => { if (Object.keys(fields).length) throw new HttpError(422, message, fields); };
const clip = (v, max) => String(v ?? '').trim().slice(0, max);

export function createApi(store) {
  const limiter = createLimiter();

  const signIn = (ctx, id) => {
    const token = newToken();
    store.addSession(hashToken(token), id, Date.now() + WEEK);
    ctx.setSession(token, WEEK / 1000);
    return { user: store.sessionUser(hashToken(token)) };
  };
  const dishFrom = (body, old = {}) => {
    const d = { text: '', available: true, ...old };
    for (const k of ['name', 'price', 'text', 'cat', 'available']) if (body[k] !== undefined) d[k] = body[k];
    stopIf(checkDish(d), 'Please check the dish.');
    return { ...d, name: d.name.trim(), text: clip(d.text, 160), available: d.available !== false };
  };
  const move = (order, to) => {
    if (!store.moveOrder(order.id, order.status, to)) throw new HttpError(409, 'This order has just changed. Please look again.');
    return store.order(order.id);
  };

  // [method, path, who may call it, handler]
  const routes = [
    ['GET', '/api/menu', 'any', () => ({ dishes: store.dishes() })],
    ['GET', '/api/reviews', 'any', () => ({ reviews: store.reviews() })],
    ['GET', '/api/me', 'any', ({ user }) => ({ user: user ?? null })],

    ['POST', '/api/signup', 'any', async (ctx) => {
      const { body } = ctx;
      stopIf(checkAccount(body, true), 'Please check your details.');
      const phone = cleanPhone(body.phone);
      const password = await hashPassword(body.password);
      if (store.userByPhone(phone)) throw new HttpError(409, 'This number already has an account. Sign in instead.', { phone: 'Already registered' });
      return signIn(ctx, store.addUser(clip(body.name, 80), phone, password));
    }],
    ['POST', '/api/login', 'any', async (ctx) => {
      stopIf(checkAccount(ctx.body, false), 'Please check your details.');
      const phone = cleanPhone(ctx.body.phone);
      const key = `${ctx.ip} ${phone}`;
      if (limiter.blocked(key)) throw new HttpError(429, 'Too many tries. Please wait 15 minutes and try again.');
      const found = store.userByPhone(phone);
      if (!(await passwordMatches(String(ctx.body.password).slice(0, 100), found?.password))) {
        limiter.fail(key);
        throw new HttpError(401, 'That mobile number and password do not match.');
      }
      limiter.clear(key);
      return signIn(ctx, found.id);
    }],
    ['POST', '/api/logout', 'any', (ctx) => {
      if (ctx.token) store.endSession(hashToken(ctx.token));
      ctx.setSession('', 0);
      return { ok: true };
    }],

    ['GET', '/api/orders', 'user', ({ user }) => ({ orders: store.ordersOf(user.id), canReview: store.canReview(user.id) })],
    ['POST', '/api/orders', 'user', ({ user, body }) => {
      stopIf(checkDetails(body.details), 'Please check your delivery details.');
      const items = new Map(store.dishes().map((d) => [d.id, d]));
      let bill;
      try { bill = priceOrder(items, body.cart, body.coupon, body.details.pin); } catch (e) { throw new HttpError(422, e.message); }
      if (!bill.lines.length) throw new HttpError(422, 'Your cart is empty.');
      if (bill.short) throw new HttpError(422, `The minimum order is ${rupees(shop.minOrder)}.`);
      const d = body.details;
      const customer = { name: clip(d.name, 80), phone: cleanPhone(d.phone), address: clip(d.address, 240), pin: clip(d.pin, 6), note: clip(d.note, 200) };
      return { order: store.addOrder(user.id, customer, bill) };
    }],
    ['POST', '/api/orders/:id/cancel', 'user', ({ user, id }) => {
      const order = store.order(Number(id));
      if (!order || order.user_id !== user.id) throw new HttpError(404, 'Order not found.');
      if (order.status !== 'placed') throw new HttpError(409, 'The kitchen has already started, so this order can no longer be cancelled here.');
      return { order: move(order, 'cancelled') };
    }],
    ['POST', '/api/reviews', 'user', ({ user, body }) => {
      const fields = {};
      if (!Number.isInteger(body.rating) || body.rating < 1 || body.rating > 5) fields.rating = 'Choose 1 to 5 stars';
      if (clip(body.text, 301).length < 5 || clip(body.text, 301).length > 300) fields.text = 'Write 5 to 300 characters';
      stopIf(fields, 'Please check your review.');
      if (!store.canReview(user.id)) throw new HttpError(403, 'You can write a review after your first delivered order.');
      store.saveReview(user.id, body.rating, clip(body.text, 300));
      return { reviews: store.reviews() };
    }],

    ['GET', '/api/admin/orders', 'admin', () => ({ orders: store.allOrders(), today: store.today() })],
    ['PATCH', '/api/admin/orders/:id', 'admin', ({ id, body }) => {
      const order = store.order(Number(id));
      if (!order) throw new HttpError(404, 'Order not found.');
      const allowed = NEXT[order.status] === body.status || (body.status === 'cancelled' && NEXT[order.status]);
      if (!allowed) throw new HttpError(409, 'This order has already moved on. Please look again.');
      return { order: move(order, body.status) };
    }],
    ['POST', '/api/admin/dishes', 'admin', ({ body }) => ({ dish: store.addDish(dishFrom(body)) })],
    ['PATCH', '/api/admin/dishes/:id', 'admin', ({ id, body }) => {
      const old = store.dish(id);
      if (!old) throw new HttpError(404, 'Dish not found.');
      return { dish: store.saveDish({ ...dishFrom(body, old), id }) };
    }],
    ['DELETE', '/api/admin/dishes/:id', 'admin', ({ id }) => {
      if (!store.deleteDish(id)) throw new HttpError(404, 'Dish not found.');
      return { ok: true };
    }],
  ].map(([method, path, who, run]) => ({ method, who, run, match: new RegExp(`^${path.replace(':id', '([a-z0-9-]+)')}$`) }));

  return async function handle(ctx) {
    const here = routes.filter((r) => r.match.test(ctx.path));
    const route = here.find((r) => r.method === ctx.method);
    if (!route) throw here.length ? new HttpError(405, 'Method not allowed') : new HttpError(404, 'Not found');
    ctx.user = ctx.token ? store.sessionUser(hashToken(ctx.token)) : undefined;
    if (route.who !== 'any' && !ctx.user) throw new HttpError(401, 'Please sign in first.');
    if (route.who === 'admin' && ctx.user.role !== 'admin') throw new HttpError(403, 'Only the kitchen can do this.');
    [, ctx.id] = ctx.path.match(route.match);
    return route.run(ctx);
  };
}
