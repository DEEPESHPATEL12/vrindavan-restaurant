// Small helpers shared by every screen.
export const $ = (id) => document.getElementById(id);
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export async function api(method, path, body) {
  if (window.mockApi) return window.mockApi(method, path, body); // only in the online preview
  let res;
  try {
    res = await fetch(path, { method, headers: body && { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(20000) });
  } catch {
    throw new Error('We could not reach the restaurant. Check your connection and try again.');
  }
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(out.error ?? 'Something went wrong. Please try again.'), { status: res.status, fields: out.fields });
  return out;
}

let timer;
export function toast(text) {
  $('toast').textContent = text;
  $('toast').classList.add('on');
  clearTimeout(timer);
  timer = setTimeout(() => $('toast').classList.remove('on'), 3500);
}

// Shows a summary at the top of a form and a message under each field.
export function showErrors(form, prefix, errors, message = '') {
  for (const el of form.elements) {
    const slot = el.name && $(`${prefix}-${el.name}-error`);
    if (!slot) continue;
    slot.textContent = errors[el.name] ?? '';
    if (errors[el.name]) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid');
  }
  const box = form.querySelector('.problem');
  const list = Object.entries(errors);
  box.hidden = !message;
  box.innerHTML = `<b>${esc(message)}</b>` + (list.length ? `<ul>${list.map(([k, m]) => `<li><a href="#" data-focus="${form.elements[k].id}">${esc(m)}</a></li>`).join('')}</ul>` : '');
  if (message) box.focus();
}

export const when = (iso) => new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }).format(new Date(iso));

// Calls load() now and every few seconds while open. draw() runs only when the data changed.
export function poller(load, draw, fail, every) {
  let id;
  let last = '';
  let run = 0;
  async function tick() {
    const mine = run;
    try {
      const data = await load();
      const text = JSON.stringify(data);
      if (mine === run && text !== last) { last = text; draw(data); }
    } catch (e) { if (mine === run) fail(e); }
  }
  const stop = () => { run++; clearInterval(id); last = ''; };
  return { start() { stop(); id = setInterval(() => { if (!document.hidden) tick(); }, every); return tick(); }, stop, now: tick };
}
