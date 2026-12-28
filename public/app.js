import { shop, sections, featured, popular, coupons, categories, MAX_QTY, rupees, feeRange, priceOrder, checkDetails, checkAccount } from './shop.js';
import { $, esc, api, toast, showErrors } from './ui.js';
import { ordersView, reviewCards } from './orders.js';
import { kitchenView } from './kitchen.js';

const drawer = $('drawer');

// ---------- cart ----------
let cart = {};
let coupon = '';
let category = 'All';
let busy = false; // true while an order is being sent
let user = null;
let items = new Map(); // dish id to dish, from the server
let menu = [];
let afterSignIn = 'details'; // where to go once signed in

try {
  const saved = JSON.parse(localStorage.getItem('cart') ?? '{}');
  for (const [id, q] of Object.entries(saved.cart ?? {})) if (Number.isInteger(q) && q > 0 && q <= MAX_QTY) cart[id] = q;
  if (coupons.some((c) => c.code === saved.coupon)) coupon = saved.coupon;
} catch { /* storage unavailable: start empty */ }

const save = () => { try { localStorage.setItem('cart', JSON.stringify({ cart, coupon })); } catch { /* ignore */ } };
const countItems = () => Object.values(cart).reduce((a, b) => a + b, 0);
const plural = (n) => `${n} ${n === 1 ? 'item' : 'items'}`;

function setQty(id, qty) {
  if (qty > MAX_QTY) return toast(`${MAX_QTY} is the most you can order of one dish online`);
  if (qty < 1) delete cart[id]; else cart[id] = qty;
  save();
  sync();
  if (!drawer.open) toast(qty ? `${items.get(id).name}: ${qty} in your cart` : `${items.get(id).name} removed`);
}

// ---------- page content ----------
const pic = (img) => `<img src="img/${img}.svg" alt="" width="400" height="400" loading="lazy">`;
const control = (id) => !items.get(id)?.available ? '<span class="sold">Sold out</span>' : cart[id]
  ? `<span class="qty" role="group" aria-label="${esc(items.get(id).name)} quantity"><button type="button" data-act="less" aria-label="One less">&minus;</button><output>${cart[id]}</output><button type="button" data-act="more" aria-label="One more">+</button></span>`
  : `<button type="button" class="add" data-act="more" aria-label="Add ${esc(items.get(id).name)} to cart">Add</button>`;
const slot = (id) => `<span data-item="${id}">${control(id)}</span>`;

function drawMenu() {
  const words = $('search').value.trim().toLowerCase().split(/\s+/);
  const hits = menu.filter((d) => (category === 'All' || d.cat === category) && words.every((w) => `${d.name} ${d.text} ${d.cat}`.toLowerCase().includes(w)));
  $('chips').innerHTML = ['All', ...categories].map((c) => `<button type="button" aria-pressed="${c === category}">${esc(c)}</button>`).join('');
  $('menuList').innerHTML = sections.map((c) => {
    const rows = hits.filter((d) => d.cat === c.name);
    return rows.length ? `<section class="cat">${pic(c.img)}<div><h3>${esc(c.name)}</h3><div class="rows">${rows.map((d) => `<article class="row"><div><h4>${esc(d.name)}</h4>${d.text ? `<p class="desc">${esc(d.text)}</p>` : ''}</div><p class="price">${rupees(d.price)}</p>${slot(d.id)}</article>`).join('')}</div></div></section>` : '';
  }).join('') || '<div class="none"><h3>No dishes match</h3><p>Try another word, or <button type="button" id="reset">show the full menu</button></p></div>';
  $('found').textContent = `${hits.length} ${hits.length === 1 ? 'dish' : 'dishes'} shown`;
}

const feeText = () => (feeRange.min === feeRange.max ? rupees(feeRange.min) : `${rupees(feeRange.min)} to ${rupees(feeRange.max)}`);

function drawPage() {
  document.querySelectorAll('[data-shop]').forEach((el) => { el.textContent = shop[el.dataset.shop]; });
  const clock = (h) => `${h % 12 || 12} ${h < 12 ? 'am' : 'pm'}`;
  const hours = `${clock(shop.opens)} to ${clock(shop.closes)}, every day`;
  $('hours').textContent = hours;
  $('hours2').textContent = `Open ${hours}`;
  $('speed').textContent = `Delivery in about ${Math.max(...shop.areas.map((a) => a.mins))} minutes`;
  $('fee').textContent = `${feeText()} by area. Minimum order ${rupees(shop.minOrder)}`;
  $('phone').textContent = shop.phone;
  $('phone').href = 'tel:' + shop.phone.replace(/\s/g, '');
  $('map').href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(`${shop.name}, ${shop.address}`);
  $('pin-hint').textContent = `We deliver to ${shop.areas.map((a) => a.pin).join(', ')}`;
  $('areas').innerHTML = shop.areas.map((a) => `<li><b>${esc(a.name)}</b><span>${a.pin}</span><span>about ${a.mins} min</span><span>${rupees(a.fee)}</span></li>`).join('');
  $('tiles').innerHTML = sections.map((c) => `<button type="button" data-cat="${esc(c.name)}">${pic(c.img)}${esc(c.name)}</button>`).join('');
  $('popularList').innerHTML = popular.filter((p) => items.has(p.id)).map(({ id, img }) => { const d = items.get(id); return `<article class="card"><div class="shot">${pic(img)}</div><h3>${esc(d.name)}</h3><p class="desc">${esc(d.text)}</p><div class="buy"><p class="price">${rupees(d.price)}</p>${slot(id)}</div></article>`; }).join('');
  const f = items.get(featured.id);
  $('featured').hidden = !f;
  if (f) {
    $('featured').innerHTML = `${pic(featured.img)}<h3>${esc(f.name)}</h3><p>${esc(f.text)}</p><p class="price">${rupees(f.price)}</p>${slot(f.id)}`;
    $('heroPrice').textContent = rupees(f.price);
  }
  $('dishCount').textContent = menu.length;
  $('coupons').innerHTML = coupons.map((c) => `<div class="ticket"><div><h3>${esc(c.title)}</h3><p>${esc(c.text)}</p></div><div class="side"><code>${esc(c.code)}</code><button type="button" data-code="${esc(c.code)}">Use code</button></div></div>`).join('');
  drawMenu();
}

// ---------- drawer ----------
function drawCart() {
  const bill = currentBill();
  const step = $('stepCart');
  if (!bill.lines.length) {
    step.innerHTML = '<div class="emptycart"><img src="img/thali.svg" alt="" width="400" height="400"><h3>Your cart is empty</h3><p>Add a dish and it will show up here.</p><button type="button" class="btn" id="browse">Browse the menu</button></div>';
    return;
  }
  const row = (label, value) => `<div><dt>${label}</dt><dd>${value}</dd></div>`;
  step.innerHTML = `<div class="scrolls">
    ${bill.lines.map((l) => `<div class="line"><b>${esc(l.name)}</b><span class="amount">${rupees(l.amount)}</span><span class="hint">${rupees(l.price)} each</span>${slot(l.id)}</div>`).join('')}
    <form class="code" id="codeForm"><label for="code">Offer code</label><div class="join"><input id="code" value="${esc(coupon)}" autocomplete="off" autocapitalize="characters" maxlength="20" aria-describedby="codeMsg"><button>Apply</button></div>
    <p id="codeMsg" role="status" class="${bill.couponError ? 'err' : 'good'}">${bill.couponError ? esc(bill.couponError) : bill.coupon ? `${esc(bill.coupon)} applied. You save ${rupees(bill.discount)}.` : ''}</p></form>
    <dl class="bill">${row('Dishes', rupees(bill.subtotal))}${bill.discount ? row('Discount', '&minus;' + rupees(bill.discount)) : ''}${row(`GST (${shop.gstPercent}%)`, rupees(bill.gst))}${row('Delivery', bill.delivery === null ? `${feeText()}, by area` : rupees(bill.delivery))}<div class="total"><dt>${bill.delivery === null ? 'Total before delivery' : 'Total'}</dt><dd>${rupees(bill.total)}</dd></div></dl></div>
    <div class="foot">${bill.short ? `<p class="err">Add ${rupees(bill.short)} more to reach the ${rupees(shop.minOrder)} minimum.</p>` : ''}<button type="button" class="btn wide" data-step="checkout" ${bill.short ? 'disabled' : ''}>Enter delivery details</button></div>`;
}

const STEPS = { cart: ['stepCart', 'Your cart'], details: ['stepDetails', 'Delivery details'], account: ['stepAccount', 'Sign in'], done: ['stepDone', 'Order placed'] };
function show(step) {
  if (step === 'checkout') { afterSignIn = 'details'; step = user ? 'details' : 'account'; }
  for (const [name, [id]] of Object.entries(STEPS)) $(id).hidden = name !== step;
  $('drawerTitle').textContent = STEPS[step][1];
  if (step === 'cart') drawCart();
  if (step === 'details') {
    if (user) for (const k of ['name', 'phone']) form.elements[k].value ||= user[k];
    drawPay();
  }
  if (step === 'account') drawAccount();
  if (!drawer.open) drawer.showModal();
  $('drawerTitle').focus();
}

// Redraws every place that shows the cart, keeping keyboard focus where it was.
function sync() {
  const active = document.activeElement;
  const host = active?.closest?.('[data-item]');
  const act = active?.dataset?.act;
  const inDrawer = host && drawer.contains(host);
  const scroll = $('stepCart').querySelector('.scrolls')?.scrollTop ?? 0;
  if (drawer.open && !$('stepCart').hidden) drawCart();
  const next = $('stepCart').querySelector('.scrolls');
  if (next) next.scrollTop = scroll;
  document.querySelectorAll('#shopView [data-item]').forEach((el) => { el.innerHTML = control(el.dataset.item); });
  if (host) {
    const home = inDrawer ? drawer.querySelector(`[data-item="${host.dataset.item}"]`) : host;
    (home?.querySelector(`[data-act="${act}"]`) ?? home?.querySelector('button') ?? $('drawerTitle')).focus({ preventScroll: true });
  }
  const n = countItems();
  $('count').hidden = !n;
  $('count').textContent = n;
  $('bar').hidden = !n;
  document.body.classList.toggle('has-cart', n > 0);
  if (n) $('bar').textContent = `View cart: ${plural(n)}, ${rupees(priceOrder(items, cart).subtotal)}`;
}

// ---------- account ----------
const account = $('stepAccount');
let signup = false;

function drawAccount() {
  $('drawerTitle').textContent = signup ? 'Create account' : 'Sign in';
  $('accountIntro').textContent = afterSignIn === 'details' ? 'Sign in so you can follow your order.' : 'Sign in to see your orders.';
  $('accountName').hidden = !signup;
  $('a-password-hint').hidden = !signup;
  account.elements.password.autocomplete = signup ? 'new-password' : 'current-password';
  $('accountGo').textContent = signup ? 'Create account' : 'Sign in';
  $('accountSwap').textContent = signup ? 'I already have an account' : 'New here? Create an account';
}
$('accountSwap').addEventListener('click', () => { signup = !signup; showErrors(account, 'a', {}); drawAccount(); });
account.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (busy) return;
  const d = Object.fromEntries(new FormData(account));
  const errors = checkAccount(d, signup);
  showErrors(account, 'a', errors, Object.keys(errors).length ? 'Please fix these' : '');
  if (Object.keys(errors).length) return;
  busy = true;
  $('accountGo').disabled = true;
  try {
    setUser((await api('POST', signup ? '/api/signup' : '/api/login', d)).user);
    account.reset();
    if (user.role === 'admin') { drawer.close(); location.hash = '#kitchen'; }
    else if (afterSignIn === 'details') show('details');
    else { drawer.close(); location.hash = '#my-orders'; }
    route();
  } catch (err) {
    showErrors(account, 'a', err.fields ?? {}, err.message);
  }
  busy = false;
  $('accountGo').disabled = false;
});

function setUser(next) {
  user = next;
  $('accountLink').textContent = user ? 'My orders' : 'Sign in';
  $('kitchenLink').hidden = user?.role !== 'admin';
}

// ---------- checkout ----------
const form = $('stepDetails');
const currentBill = () => priceOrder(items, cart, coupon, form.elements.pin.value);
function drawPay() {
  const bill = currentBill();
  $('pay').textContent = bill.delivery === null ? 'Place order' : `Place order: ${rupees(bill.total)}`;
  $('payNote').textContent = bill.delivery === null ? 'Enter your PIN code to see the delivery charge.' : `Includes ${rupees(bill.delivery)} delivery. Pay when it arrives.`;
}
form.elements.pin.addEventListener('input', drawPay);
const details = () => Object.fromEntries(new FormData(form));

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (busy) return;
  const d = details();
  const errors = checkDetails(d);
  showErrors(form, 'd', errors, Object.keys(errors).length ? 'Please fix these before ordering' : '');
  if (Object.keys(errors).length) return;
  busy = true;
  $('pay').disabled = true;
  $('pay').textContent = 'Placing your order';
  try {
    const { order } = await api('POST', '/api/orders', { cart, coupon, details: d });
    $('stepDone').innerHTML = `<div class="emptycart"><img src="img/thali.svg" alt="" width="400" height="400"><h3>Thank you, ${esc(order.name)}</h3><p>The kitchen has your order.</p><p>Order number <b>${esc(order.orderNo)}</b><br>Pay <b>${rupees(order.total)}</b> on delivery</p><a class="btn" href="#my-orders" id="track">Follow my order</a></div>`;
    cart = {};
    coupon = '';
    save();
    sync();
    show('done');
  } catch (err) {
    if (err.status === 401) { setUser(null); show('checkout'); }
    else {
      await loadMenu().catch(() => {}); // a price or dish may have changed
      showErrors(form, 'd', err.fields ?? {}, err.message);
    }
  }
  busy = false;
  $('pay').disabled = false;
  drawPay();
});
form.addEventListener('focusout', (e) => {
  const k = e.target.name;
  const slotEl = $(`d-${k}-error`);
  if (!k || !e.target.value || !slotEl) return;
  const message = checkDetails(details())[k];
  slotEl.textContent = message ?? '';
  if (message) e.target.setAttribute('aria-invalid', 'true'); else e.target.removeAttribute('aria-invalid');
});

// ---------- clicks ----------
document.addEventListener('click', (e) => {
  const t = e.target.closest('button, a');
  if (!t) return;
  const host = t.closest('[data-item]');
  if (host && t.dataset.act) return setQty(host.dataset.item, (cart[host.dataset.item] ?? 0) + (t.dataset.act === 'more' ? 1 : -1));
  if (t.hasAttribute('data-open-cart')) return show('cart');
  if (t.dataset.step && !busy) return show(t.dataset.step);
  if (t.dataset.code) { coupon = t.dataset.code; save(); return show('cart'); }
  if (t.dataset.focus) { e.preventDefault(); return $(t.dataset.focus).focus(); }
  if (t.id === 'accountLink' && !user) { e.preventDefault(); afterSignIn = 'orders'; show('account'); }
  if (t.id === 'track') drawer.close();
  if (t.id === 'browse') { drawer.close(); if (location.hash === '#menu') $('menu').scrollIntoView(); else location.hash = '#menu'; }
  if (t.id === 'reset') { category = 'All'; $('search').value = ''; drawMenu(); $('search').focus(); }
  if (t.closest('#nav')) toggleNav(false);
});
$('chips').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  category = b.textContent;
  drawMenu();
  $('chips').querySelector('[aria-pressed=true]').focus();
});
$('search').addEventListener('input', drawMenu);
const jump = () => $('menu').scrollIntoView();
$('tiles').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  category = b.dataset.cat;
  $('search').value = '';
  drawMenu();
  jump();
  $('chips').querySelector('[aria-pressed=true]').focus({ preventScroll: true });
});
$('heroSearch').addEventListener('submit', (e) => {
  e.preventDefault();
  category = 'All';
  $('search').value = $('heroWord').value;
  drawMenu();
  jump();
  $('search').focus({ preventScroll: true });
});
$('close').addEventListener('click', () => { if (!busy) drawer.close(); });
drawer.addEventListener('cancel', (e) => { if (busy) e.preventDefault(); });
drawer.addEventListener('click', (e) => { if (e.target === drawer && !busy) drawer.close(); });
drawer.addEventListener('submit', (e) => {
  if (e.target.id !== 'codeForm') return;
  e.preventDefault();
  coupon = $('code').value.trim().toUpperCase();
  save();
  drawCart();
  $('code').focus();
});
$('pinForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const pin = $('pinCheck').value.trim();
  const area = shop.areas.find((a) => a.pin === pin);
  $('pinResult').className = area ? 'good' : 'err';
  $('pinResult').textContent = area ? `Yes, we deliver to ${area.name} in about ${area.mins} minutes for ${rupees(area.fee)}.`
    : /^\d{6}$/.test(pin) ? `Sorry, we don't deliver to ${pin} yet.` : 'Enter a 6-digit PIN code.';
});
function toggleNav(on) { $('nav').classList.toggle('on', on); $('burger').setAttribute('aria-expanded', String(on)); }
$('burger').addEventListener('click', () => toggleNav(!$('nav').classList.contains('on')));

// ---------- views ----------
const views = {
  '#my-orders': ordersView($('ordersView'), { onReview: drawReviews, onSignOut: signOut }),
  '#kitchen': kitchenView($('kitchenView'), { onMenuChange: loadMenu }),
};
let current = null;

async function signOut() {
  await api('POST', '/api/logout').catch(() => {});
  setUser(null);
  form.reset();
  location.hash = '#top';
}
function drawReviews(list) {
  $('reviews').innerHTML = list.length ? reviewCards(list) : '<p class="empty">No reviews yet. Order something and be the first.</p>';
}
function route() {
  const hash = location.hash;
  let next = views[hash] ?? null;
  if (next && !user) { next = null; if (!drawer.open) { afterSignIn = 'orders'; show('account'); } }
  if (hash === '#kitchen' && user?.role !== 'admin') next = null;
  if (next !== current || next) {
    current?.close();
    current = next;
    $('shopView').hidden = Boolean(next);
    $('ordersView').hidden = next !== views['#my-orders'];
    $('kitchenView').hidden = next !== views['#kitchen'];
    if (next) { next.open(user); scrollTo(0, 0); $('main').focus({ preventScroll: true }); }
    else document.getElementById(hash.slice(1))?.scrollIntoView();
  }
  for (const a of document.querySelectorAll('#nav a')) a.toggleAttribute('aria-current', Boolean(next) && a.hash === hash);
}
addEventListener('hashchange', route);

async function loadMenu() {
  menu = (await api('GET', '/api/menu')).dishes;
  items = new Map(menu.map((d) => [d.id, d]));
  const gone = Object.keys(cart).filter((id) => !items.get(id)?.available);
  gone.forEach((id) => delete cart[id]);
  if (gone.length) { save(); toast('A dish in your cart is no longer available, so we removed it'); }
  drawPage();
  sync();
}

try {
  const [, me, r] = await Promise.all([loadMenu(), api('GET', '/api/me'), api('GET', '/api/reviews')]);
  setUser(me.user);
  drawReviews(r.reviews);
  route();
} catch (err) {
  $('menuList').innerHTML = `<div class="none"><h3>The menu did not load</h3><p>${esc(err.message)} <button type="button" onclick="location.reload()">Try again</button></p></div>`;
}
