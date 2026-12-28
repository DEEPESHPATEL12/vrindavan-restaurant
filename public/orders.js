import { rupees, STATUSES } from './shop.js';
import { api, esc, poller, toast, when } from './ui.js';

const stars = (n) => `<span class="stars" role="img" aria-label="${n} out of 5 stars">${'★'.repeat(n)}${'☆'.repeat(5 - n)}</span>`;
export const reviewCards = (list) => list.map((r) => `<blockquote>${stars(r.rating)}<br>${esc(r.text)}<footer>${esc(r.name)}</footer></blockquote>`).join('');

const STEPS = ['placed', 'preparing', 'on_the_way', 'delivered'];
function track(status) {
  if (status === 'cancelled') return '<p><span class="tag cancelled">Cancelled</span></p>';
  const at = STEPS.indexOf(status);
  return `<ol class="track" aria-label="Order progress">${STEPS.map((s, i) => `<li class="${i < at || status === 'delivered' ? 'past' : i === at ? 'now' : ''}" ${i === at ? 'aria-current="step"' : ''}>${STATUSES[s]}</li>`).join('')}</ol>`;
}
export const lines = (o) => `<ul>${o.items.map((i) => `<li>${i.qty} × ${esc(i.name)}</li>`).join('')}</ul>`;

export function ordersView(root, { onReview, onSignOut }) {
  let user;
  const list = () => root.querySelector('#orderList');
  const poll = poller(() => api('GET', '/api/orders'), draw, (e) => { if (!list().children.length || e.status === 401) list().innerHTML = `<p class="err">${esc(e.message)}</p>`; }, 8000);

  function draw({ orders, canReview }) {
    root.querySelector('form').hidden = !canReview;
    list().innerHTML = orders.map((o) => `<article class="order"><header><h3>${esc(o.orderNo)}</h3><span class="when">${when(o.created_at)}</span></header>
      ${track(o.status)}${lines(o)}<p class="total">${rupees(o.total)}</p><p class="when">Includes ${rupees(o.gst)} GST and ${rupees(o.delivery)} delivery${o.discount ? `, after ${rupees(o.discount)} off` : ''}. To ${esc(o.address)}, ${esc(o.pin)}.</p>
      ${o.status === 'placed' ? `<button type="button" class="plain" data-cancel="${o.id}">Cancel order</button>` : ''}</article>`).join('')
      || '<div class="none"><h3>No orders yet</h3><p><a href="#menu">Choose something from the menu</a></p></div>';
  }

  root.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.act === 'out') return onSignOut();
    if (!b.dataset.cancel) return;
    if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Yes, cancel this order'; return; }
    try { await api('POST', `/api/orders/${b.dataset.cancel}/cancel`); toast('Order cancelled'); } catch (err) { toast(err.message); }
    poll.now();
  });
  root.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    try {
      onReview((await api('POST', '/api/reviews', { rating: Number(f.get('rating')), text: f.get('text') })).reviews);
      e.target.reset();
      toast('Thank you, your review is on the home page');
    } catch (err) { toast(Object.values(err.fields ?? {})[0] ?? err.message); }
  });

  return {
    open(who) {
      user = who;
      root.innerHTML = `<div class="top"><div><h2>My orders</h2><p>Signed in as ${esc(user.name)}</p></div><button type="button" class="plain" data-act="out">Sign out</button></div>
        <form class="review" hidden><h3>How was the food?</h3><fieldset class="rate"><legend>Your rating</legend>${[5, 4, 3, 2, 1].map((n) => `<label><input type="radio" name="rating" value="${n}">${n} ${n === 1 ? 'star' : 'stars'}</label>`).join('')}</fieldset>
        <div class="field"><label for="reviewText">Your review</label><textarea id="reviewText" name="text" rows="2" maxlength="300"></textarea></div><button class="btn">Post review</button></form><div id="orderList" aria-live="polite"></div>`;
      poll.start();
    },
    close: poll.stop,
  };
}
