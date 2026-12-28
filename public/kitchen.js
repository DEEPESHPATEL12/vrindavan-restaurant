import { categories, checkDish, NEXT, rupees, STATUSES } from './shop.js';
import { api, esc, poller, toast, when } from './ui.js';
import { lines } from './orders.js';

const DO = { preparing: 'Start preparing', on_the_way: 'Send out', delivered: 'Mark delivered' };

export function kitchenView(root, { onMenuChange }) {
  let tab = 'orders';
  let dishes = [];
  const body = () => root.querySelector('#kitchenBody');
  const poll = poller(() => api('GET', '/api/admin/orders'), drawOrders, (e) => { if (!body().children.length || e.status === 401) body().innerHTML = `<p class="err">${esc(e.message)}</p>`; }, 6000);

  function drawOrders({ orders, today }) {
    const waiting = orders.filter((o) => o.status === 'placed').length;
    body().innerHTML = `<div class="stats"><p><b>${waiting}</b>waiting to start</p><p><b>${today.orders}</b>orders today</p><p><b>${rupees(today.sales)}</b>sales today</p></div>
      <div class="board">${orders.map((o) => `<article class="order"><header><h3>${esc(o.orderNo)}</h3><span class="tag ${o.status}">${STATUSES[o.status]}</span></header>
      <p class="when">${when(o.created_at)}</p>${lines(o)}<p class="total">${rupees(o.total)}</p>
      <p>${esc(o.name)}, ${esc(o.phone)}<br>${esc(o.address)}, ${esc(o.pin)}</p>${o.note ? `<p><b>Note:</b> ${esc(o.note)}</p>` : ''}
      ${NEXT[o.status] ? `<div class="acts"><button type="button" class="btn" data-id="${o.id}" data-to="${NEXT[o.status]}">${DO[NEXT[o.status]]}</button><button type="button" class="plain" data-id="${o.id}" data-to="cancelled">Cancel</button></div>` : ''}</article>`).join('')}</div>`
      + (orders.length ? '' : '<div class="none"><h3>No orders yet</h3><p>New orders appear here by themselves.</p></div>');
  }

  async function drawDishes() {
    try { dishes = (await api('GET', '/api/menu')).dishes; } catch (e) { body().innerHTML = `<p class="err">${esc(e.message)}</p>`; return; }
    if (tab !== 'menu') return;
    body().innerHTML = `<form class="newdish" id="newDish" novalidate><div class="field"><label for="n-name">New dish</label><input id="n-name" name="name" maxlength="60"></div>
      <div class="field"><label for="n-price">Price (₹)</label><input id="n-price" name="price" type="number" min="1" max="10000"></div>
      <div class="field"><label for="n-cat">Section</label><select id="n-cat" name="cat">${categories.map((c) => `<option>${esc(c)}</option>`).join('')}</select></div>
      <div class="field"><label for="n-text">Description (optional)</label><input id="n-text" name="text" maxlength="160"></div><button class="btn">Add dish</button></form>
      <div class="field"><label for="k-search">Find a dish</label><input id="k-search" type="search" autocomplete="off"></div><div id="dishRows"></div>`;
    drawRows();
  }
  function drawRows() {
    const word = root.querySelector('#k-search').value.trim().toLowerCase();
    root.querySelector('#dishRows').innerHTML = categories.map((c) => {
      const rows = dishes.filter((d) => d.cat === c && d.name.toLowerCase().includes(word));
      return rows.length ? `<h3 style="margin-top:32px">${esc(c)}</h3>` + rows.map((d) => `<div class="edit" data-dish="${d.id}"><b>${esc(d.name)}</b><input type="number" name="price" min="1" max="10000" value="${d.price}" aria-label="Price of ${esc(d.name)} in rupees"><label><input type="checkbox" name="available" ${d.available ? 'checked' : ''}>Available</label><button type="button" class="plain" data-delete aria-label="Delete ${esc(d.name)}">Delete</button></div>`).join('') : '';
    }).join('') || '<p class="none">No dish has that name.</p>';
  }

  root.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.tab) { tab = b.dataset.tab; return draw(); }
    const risky = b.dataset.to === 'cancelled' || 'delete' in b.dataset;
    if (risky && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = b.dataset.to ? 'Yes, cancel it' : 'Yes, delete'; b.removeAttribute('aria-label'); return; }
    if (b.dataset.to) {
      b.disabled = true;
      try { await api('PATCH', `/api/admin/orders/${b.dataset.id}`, { status: b.dataset.to }); } catch (err) { toast(err.message); b.disabled = false; }
      poll.now();
    }
    if ('delete' in b.dataset) {
      const { dish } = b.closest('.edit').dataset;
      try { await api('DELETE', `/api/admin/dishes/${dish}`); dishes = dishes.filter((d) => d.id !== dish); drawRows(); toast('Dish deleted'); onMenuChange(); } catch (err) { toast(err.message); }
    }
  });
  root.addEventListener('input', (e) => { if (e.target.id === 'k-search') drawRows(); });
  root.addEventListener('change', async (e) => {
    const id = e.target.closest('.edit')?.dataset.dish;
    if (!id) return;
    const dish = dishes.find((d) => d.id === id);
    const change = e.target.name === 'price' ? { price: Number(e.target.value) } : { available: e.target.checked };
    const problem = Object.values(checkDish({ ...dish, ...change }))[0];
    try {
      if (problem) throw new Error(problem);
      Object.assign(dish, (await api('PATCH', `/api/admin/dishes/${id}`, change)).dish);
      toast(`${dish.name} saved`);
      onMenuChange();
    } catch (err) {
      toast(err.message);
      if (e.target.name === 'price') e.target.value = dish.price; else e.target.checked = dish.available;
    }
  });
  root.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    d.price = Number(d.price);
    try {
      const problem = Object.values(checkDish(d))[0];
      if (problem) throw new Error(problem);
      const { dish } = await api('POST', '/api/admin/dishes', d);
      dishes.push(dish);
      e.target.reset();
      drawRows();
      toast(`${dish.name} added to ${dish.cat}`);
      onMenuChange();
    } catch (err) { toast(Object.values(err.fields ?? {})[0] ?? err.message); }
  });

  function draw() {
    poll.stop();
    root.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tab === tab)));
    body().innerHTML = '';
    if (tab === 'orders') poll.start(); else drawDishes();
  }
  return {
    open() {
      root.innerHTML = '<div class="top"><h2>Kitchen</h2><div class="chips" role="group" aria-label="Kitchen screens"><button type="button" data-tab="orders">Orders</button><button type="button" data-tab="menu">Edit menu</button></div></div><div id="kitchenBody"></div>';
      draw();
    },
    close: poll.stop,
  };
}
