// Restaurant details, the starting menu, and the rules shared by the browser and the server.
// The live menu is in the database: this list only fills it on the first start.

export const shop = {
  name: 'Vrindavan Restaurant',
  phone: '+91 00000 00000',
  address: 'Aashima, Bhopal',
  opens: 11, // 24-hour clock, India time
  closes: 23,
  minOrder: 100,
  gstPercent: 5,
  // fee is the delivery charge for that area
  areas: [
    { pin: '462026', name: 'Hoshangabad Road', mins: 15, fee: 30 },
    { pin: '462016', name: 'Arera Colony', mins: 15, fee: 50 },
    { pin: '462011', name: 'MP Nagar', mins: 15, fee: 70 },
    { pin: '462003', name: 'TT Nagar', mins: 15, fee: 100 },
  ],
};

// Each dish is [name, price] or [name, price, description].
export const sections = [
  { name: 'Special feast', img: 'thali', dishes: [
    ["Vrindavan's thali", 150, 'Dal, sabji, paneer, raita, rice, 4 chapatis and a sweet dish (limited)'],
    ['Dal baati', 150, 'Dal, 4 baati, kadhi, bharta, jeera rice and laddu'],
    ['Pao bhaji', 80],
  ] },
  { name: 'Starters', img: 'paneer-tikka', dishes: [
    ['French fries', 80], ['Roasted papad', 10], ['Fried papad', 15], ['Masala papad', 25], ['Paneer tikka', 150], ['Paneer malai tikka', 150], ['Veg pakoda', 80],
    ['Paneer pakoda', 90], ['Pyaz ke bhajiya', 70], ['Veg cutlet', 80], ['Cheese fingers', 100], ['Hara bhara kabab', 100], ['Chana roast', 90],
  ] },
  { name: 'Soups', img: 'soup', dishes: [['Cream of tomato', 50], ['Hot n sour soup', 50], ['Manchow soup', 50], ['Sweet corn soup', 50]] },
  { name: 'Paneer se paneer tak', img: 'paneer-butter', dishes: [
    ['Paneer methi malai', 150], ['Mutter paneer', 130], ['Shahi paneer', 140], ['Palak paneer', 130], ['Paneer butter masala', 140], ['Paneer handi', 150],
    ['Paneer tikka masala', 160], ['Paneer do pyaza', 140], ['Paneer lazeez', 150], ['Paneer korma', 140], ['Paneer jalfrezi', 100], ['Chholey paneer', 130],
    ['Paneer bhurji', 160], ['Paneer bhurji masala', 160], ['Kadhai paneer', 140], ['Paneer Punjabi masala', 140], ['Paneer pasanda', 160],
    ['Paneer Hyderabadi', 160], ['Paneer tawa masala', 150], ['Paneer kaju masala', 160],
  ] },
  { name: 'Sabji kuch hatke', img: 'kofta', dishes: [
    ['Methi mutter malai', 140], ['Kaju malai mutter', 150], ['Kaju malai korma', 150], ['Rani palak', 150], ['Kaju curry', 150], ['Kadhai veg', 120],
    ['Vegetable makkhanwala', 130], ['Chana masala', 110], ['Dum aaloo', 130], ['Malai kofta', 130], ['Veg kofta', 130], ['Stuffed capsicum', 130],
    ['Stuffed tomato', 130], ['Tawa veg', 130], ['Chana do pyaza', 120], ['Mutter masala', 110], ['Veg handi', 120], ['Veg Kolhapuri', 110],
    ['Veg jalfrezi', 130], ['Mushroom mutter', 130], ['Mushroom masala', 140], ['Mushroom kadhai', 140], ['Tamatar mirchi ka salan', 120],
    ['Aaloo dahiwala', 120], ['Kadhai aaloo', 120],
  ] },
  { name: 'Mandi se', img: 'saag', dishes: [
    ['Bhindi fry', 100], ['Bhindi masala', 100], ['Palak masala', 100], ['Aaloo palak', 100], ['Baingan bharta', 100], ['Baingan masala', 100],
    ['Gobhi aaloo', 100], ['Gobhi mutter', 100], ['Gobhi masala', 100], ['Kadhi pakoda', 100], ['Aaloo jeera', 100], ['Aaloo do pyaza', 100],
    ['Aaloo mutter', 100], ['Aaloo chhole', 100], ['Mix veg', 100], ['Tomato chutney', 100], ['Mutter tomato', 100], ['Sarson da saag', 100],
    ['Sev tomato', 100], ['Sev bhaji', 110],
  ] },
  { name: 'Dal', img: 'dal-makhani', dishes: [
    ['Dal fried', 80], ['Dal with butter', 90], ['Dal makhani', 90], ['Dal Jaini', 90], ['Dal green chilli', 90], ['Dal double tadka', 90], ['Dal green chilli tadka', 100],
  ] },
  { name: 'Chawal shawal', img: 'veg-biryani', dishes: [
    ['Plain rice', 60], ['Jeera rice', 70], ['Onion jeera fried rice', 80], ['Veg pulao', 90], ['Cheese pulao', 110], ['Masala rice', 80], ['Butter khichdi', 90],
    ['Veg biryani', 90], ['Curd rice', 90], ['Dal bhat', 80], ['Kali dal ki khichdi', 90],
  ] },
  { name: 'Tandoor se', img: 'butter-naan', dishes: [
    ['Tawa roti', 8], ['Tandoori roti', 8], ['Butter roti', 10, 'Tell us tandoori or tawa in the order note'], ['Plain naan', 20], ['Butter naan', 25], ['Makke ki roti', 15],
    ['Missi roti', 15], ['Laccha paratha', 25], ['Garlic paratha', 40], ['Green chilli paratha', 40], ['Aaloo paratha', 40], ['Stuffed veg paratha', 40],
    ['Onion paratha', 40], ['Onion kulcha', 40], ['Stuffed kulcha', 40], ['Garlic naan', 50], ['Stuffed naan', 50], ['Aaloo pyaaz paratha', 50],
  ] },
  { name: 'China se', img: 'noodles', dishes: [
    ['Veg noodles', 90], ['Veg fried rice', 90], ['Veg Manchurian', 120], ['Gobhi Manchurian', 120], ['Veg kothey', 120], ['Chilli paneer', 140],
    ['Chana chilli', 120], ['Mushroom chilli', 140], ['Schezwan noodles', 100], ['Schezwan rice', 100], ['Schezwan paneer', 140],
  ] },
  { name: 'Continental', img: 'sizzler', dishes: [['Veg sizzler', 180], ['Boiled veg', 100]] },
  { name: 'Raita', img: 'raita', dishes: [['Fruit raita', 100], ['Veg raita', 60], ['Boondi raita', 60], ['Tadka raita', 65], ['Plain curd', 50]] },
  { name: 'Salad', img: 'salad', dishes: [['Green salad', 30], ['Kachumber salad', 30]] },
  { name: 'Drinks', img: 'lassi', dishes: [
    ['Sweet lassi', 35], ['Fresh lime water', 15], ['Fresh lime soda', 30, 'Tell us sweet or salted in the order note'], ['Buttermilk (chhaachh)', 25],
  ] },
  { name: 'Kuch meetha', img: 'gulab-jamun', dishes: [['Rasgulla', 40], ['Kheer', 40], ['Gulab jamun', 40]] },
];

export const slug = (name) => name.toLowerCase().replace(/'/g, '').replace(/[^a-z0-9]+/g, '-').replace(/-$/, '');
export const categories = sections.map((s) => s.name);
export const startingMenu = sections.flatMap((s) => s.dishes.map(([name, price, text = '']) => ({ id: slug(name), name, price, text, cat: s.name })));

// The dish shown large beside the offers, and the four cards near the top (dish id, picture).
export const featured = { id: 'vrindavans-thali', img: 'thali' };
export const popular = [
  { id: 'vrindavans-thali', img: 'thali' },
  { id: 'dal-baati', img: 'dal-baati' },
  { id: 'paneer-butter-masala', img: 'paneer-butter' },
  { id: 'dal-makhani', img: 'dal-makhani' },
];

export const coupons = [
  { code: 'VRINDAVAN150', flat: 150, min: 500, title: '₹150 off', text: 'On orders of ₹500 or more' },
];

export const MAX_QTY = 50;
const fees = shop.areas.map((a) => a.fee);
export const feeRange = { min: Math.min(...fees), max: Math.max(...fees) };
export const rupees = (n) => '₹' + n.toLocaleString('en-IN');

export const STATUSES = { placed: 'Order placed', preparing: 'Being prepared', on_the_way: 'On the way', delivered: 'Delivered', cancelled: 'Cancelled' };
export const NEXT = { placed: 'preparing', preparing: 'on_the_way', on_the_way: 'delivered' };

// items is a Map of dish id to dish. cart is { dishId: quantity }. All amounts are whole rupees.
// delivery is null, and left out of the total, until the PIN code is one we serve.
export function priceOrder(items, cart, code = '', pin = '') {
  const lines = [];
  for (const [id, qty] of Object.entries(cart ?? {})) {
    const item = items.get(id);
    if (!item) throw new Error('A dish in your cart is no longer on the menu. Please remove it and try again.');
    if (!item.available) throw new Error(`${item.name} is sold out. Please remove it and try again.`);
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) throw new Error('Your cart has an item we could not read. Please add it again.');
    lines.push({ id, name: item.name, qty, price: item.price, amount: item.price * qty });
  }
  const subtotal = lines.reduce((sum, l) => sum + l.amount, 0);
  const wanted = String(code ?? '').trim().toUpperCase();
  const coupon = coupons.find((c) => c.code === wanted);
  let discount = 0;
  let couponError = '';
  if (wanted && !coupon) couponError = `${wanted} is not a valid code. Check the spelling and try again.`;
  else if (coupon && subtotal < coupon.min) couponError = `Add ${rupees(coupon.min - subtotal)} more to use ${coupon.code}.`;
  else if (coupon) discount = coupon.flat ?? Math.min(coupon.max, Math.round((subtotal * coupon.percent) / 100));
  const gst = Math.round(((subtotal - discount) * shop.gstPercent) / 100);
  const delivery = shop.areas.find((a) => a.pin === String(pin).trim())?.fee ?? null;
  return {
    lines, subtotal, discount, gst, delivery, couponError,
    coupon: discount ? coupon.code : '',
    total: subtotal - discount + gst + (delivery ?? 0),
    short: Math.max(0, shop.minOrder - subtotal),
  };
}

// Returns { fieldName: message } for anything that needs fixing.
export function checkDetails(d) {
  const text = (k) => String(d?.[k] ?? '').trim();
  const errors = {};
  if (text('name').length < 2) errors.name = 'Enter your name';
  if (!/^[6-9]\d{9}$/.test(cleanPhone(text('phone')))) errors.phone = 'Enter a 10-digit Indian mobile number';
  if (text('address').length < 8) errors.address = 'Enter your flat or house number, building and street';
  if (!/^\d{6}$/.test(text('pin'))) errors.pin = 'Enter a 6-digit PIN code';
  else if (!shop.areas.some((a) => a.pin === text('pin'))) errors.pin = `We don't deliver to ${text('pin')} yet. We cover ${shop.areas.map((a) => a.pin).join(', ')}`;
  return errors;
}

export function checkAccount(d, signup) {
  const errors = {};
  if (signup && String(d?.name ?? '').trim().length < 2) errors.name = 'Enter your name';
  if (!/^[6-9]\d{9}$/.test(cleanPhone(d?.phone ?? ''))) errors.phone = 'Enter a 10-digit Indian mobile number';
  const length = String(d?.password ?? '').length;
  if (!length) errors.password = 'Enter your password';
  else if (signup && (length < 8 || length > 100)) errors.password = 'Use 8 to 100 characters';
  return errors;
}

export function checkDish(d) {
  const errors = {};
  if (typeof d?.name !== 'string' || d.name.trim().length < 2 || d.name.length > 60) errors.name = 'Enter a name of 2 to 60 characters';
  if (!Number.isInteger(d?.price) || d.price < 1 || d.price > 10000) errors.price = 'Enter a whole price from 1 to 10000';
  if (!categories.includes(d?.cat)) errors.cat = 'Choose a section';
  if (String(d?.text ?? '').length > 160) errors.text = 'Keep the description under 160 characters';
  return errors;
}

export const cleanPhone = (p) => String(p).replace(/[\s-]/g, '').replace(/^(\+91|91(?=\d{10}$)|0)/, '');
