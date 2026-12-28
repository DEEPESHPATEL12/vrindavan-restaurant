import { DatabaseSync } from 'node:sqlite';
import { slug, startingMenu } from '../public/shop.js';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL UNIQUE,
  password TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer','admin')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')));
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS dishes (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, price INTEGER NOT NULL CHECK (price > 0),
  text TEXT NOT NULL DEFAULT '', cat TEXT NOT NULL, available INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id),
  name TEXT NOT NULL, phone TEXT NOT NULL, address TEXT NOT NULL, pin TEXT NOT NULL, note TEXT NOT NULL DEFAULT '',
  subtotal INTEGER NOT NULL, discount INTEGER NOT NULL, gst INTEGER NOT NULL, delivery INTEGER NOT NULL, total INTEGER NOT NULL,
  coupon TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'placed',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')));
CREATE INDEX IF NOT EXISTS orders_by_user ON orders(user_id);
CREATE TABLE IF NOT EXISTS order_items (
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  dish_id TEXT NOT NULL, name TEXT NOT NULL, price INTEGER NOT NULL, qty INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS items_by_order ON order_items(order_id);
CREATE TABLE IF NOT EXISTS reviews (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5), text TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')));`;

export function openStore(file) {
  const db = new DatabaseSync(file);
  db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 3000;');
  const fresh = !db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'dishes'").get();
  db.exec(SCHEMA);
  const q = (sql) => db.prepare(sql);
  const together = (work) => {
    db.exec('BEGIN IMMEDIATE');
    try { const out = work(); db.exec('COMMIT'); return out; } catch (e) { db.exec('ROLLBACK'); throw e; }
  };
  const addDish = q('INSERT INTO dishes (id, name, price, text, cat) VALUES (?, ?, ?, ?, ?)');
  if (fresh) together(() => startingMenu.forEach((d) => addDish.run(d.id, d.name, d.price, d.text, d.cat)));

  const asDish = (d) => d && { ...d, available: Boolean(d.available) };
  const lines = q('SELECT dish_id AS id, name, price, qty FROM order_items WHERE order_id = ? ORDER BY rowid');
  const asOrder = (o) => o && { ...o, orderNo: `VR-${1000 + o.id}`, items: lines.all(o.id) };

  return {
    close: () => db.close(),

    dishes: () => q('SELECT * FROM dishes ORDER BY rowid').all().map(asDish),
    dish: (id) => asDish(q('SELECT * FROM dishes WHERE id = ?').get(id)),
    addDish(d) {
      const base = slug(d.name) || 'dish';
      let id = base;
      for (let i = 2; this.dish(id); i++) id = `${base}-${i}`;
      addDish.run(id, d.name, d.price, d.text, d.cat);
      return this.dish(id);
    },
    saveDish(d) {
      q('UPDATE dishes SET name = ?, price = ?, text = ?, cat = ?, available = ? WHERE id = ?').run(d.name, d.price, d.text, d.cat, d.available ? 1 : 0, d.id);
      return this.dish(d.id);
    },
    deleteDish: (id) => q('DELETE FROM dishes WHERE id = ?').run(id).changes > 0,

    userByPhone: (phone) => q('SELECT * FROM users WHERE phone = ?').get(phone),
    hasAdmin: () => Boolean(q("SELECT 1 FROM users WHERE role = 'admin'").get()),
    addUser: (name, phone, password, role = 'customer') => Number(q('INSERT INTO users (name, phone, password, role) VALUES (?, ?, ?, ?)').run(name, phone, password, role).lastInsertRowid),

    addSession(hash, userId, expires) {
      q('DELETE FROM sessions WHERE expires_at < ?').run(Date.now());
      q('INSERT INTO sessions VALUES (?, ?, ?)').run(hash, userId, expires);
    },
    sessionUser: (hash) => q('SELECT u.id, u.name, u.phone, u.role FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?').get(hash, Date.now()),
    endSession: (hash) => q('DELETE FROM sessions WHERE token_hash = ?').run(hash),

    addOrder(userId, c, bill) {
      return together(() => {
        const id = Number(q('INSERT INTO orders (user_id, name, phone, address, pin, note, subtotal, discount, gst, delivery, total, coupon) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)')
          .run(userId, c.name, c.phone, c.address, c.pin, c.note, bill.subtotal, bill.discount, bill.gst, bill.delivery, bill.total, bill.coupon).lastInsertRowid);
        const add = q('INSERT INTO order_items VALUES (?, ?, ?, ?, ?)');
        bill.lines.forEach((l) => add.run(id, l.id, l.name, l.price, l.qty));
        return this.order(id);
      });
    },
    order: (id) => asOrder(q('SELECT * FROM orders WHERE id = ?').get(id)),
    ordersOf: (userId) => q('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 50').all(userId).map(asOrder),
    allOrders: () => q("SELECT * FROM orders ORDER BY status IN ('delivered','cancelled'), id DESC LIMIT 200").all().map(asOrder),
    // Changes the status only if it is still what the caller saw.
    moveOrder: (id, from, to) => q('UPDATE orders SET status = ? WHERE id = ? AND status = ?').run(to, id, from).changes > 0,
    // "Today" is the day in India
    today: () => q("SELECT count(*) AS orders, coalesce(sum(total), 0) AS sales FROM orders WHERE status <> 'cancelled' AND date(created_at, '+330 minutes') = date('now', '+330 minutes')").get(),

    reviews: () => q('SELECT u.name, r.rating, r.text, r.created_at FROM reviews r JOIN users u ON u.id = r.user_id ORDER BY r.created_at DESC LIMIT 12').all().map((r) => ({ ...r, name: r.name.split(/\s+/)[0] })),
    canReview: (userId) => Boolean(q("SELECT 1 FROM orders WHERE user_id = ? AND status = 'delivered'").get(userId)),
    saveReview: (userId, rating, text) => q("INSERT INTO reviews (user_id, rating, text) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET rating = excluded.rating, text = excluded.text, created_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')").run(userId, rating, text),
  };
}
