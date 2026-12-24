/**
 * NOVA Storefront — optional local server with Stripe OR Paystack Checkout
 *
 * Zero npm dependencies. Requires Node.js 18+.
 *
 *   STRIPE_SECRET_KEY=sk_test_...    node server.js   (Stripe-supported countries)
 *   PAYSTACK_SECRET_KEY=sk_test_...  node server.js   (Ghana, Nigeria, Kenya, South Africa)
 *   # or copy .env.example -> .env, paste your test key, then: node server.js
 *
 * Ghana note: Stripe's global availability page lists Ghana as "Extended network"
 * and directs merchants to Paystack (a Stripe company). This server supports both,
 * so the same storefront works in Ghana with Paystack and elsewhere with Stripe.
 *
 *   GET  /api/config                 -> payment provider, mode and currency
 *   POST /api/create-checkout-session -> creates hosted checkout with server-side prices
 *   GET  /api/order?session_id=...    -> verifies Stripe payment
 *   GET  /api/order?reference=...     -> verifies Paystack payment
 *   POST /api/webhook                 -> signed Stripe or Paystack webhook
 *
 * Card details are entered on the provider's hosted page; this server never sees card numbers.
 */
'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 8080;
const ORDERS_FILE = path.join(ROOT, 'orders.json');

loadDotEnv();
const STRIPE_KEY = (process.env.STRIPE_SECRET_KEY || '').trim();
const PAYSTACK_KEY = (process.env.PAYSTACK_SECRET_KEY || '').trim();
const STRIPE_WEBHOOK_SECRET = (process.env.STRIPE_WEBHOOK_SECRET || '').trim();
const PAYSTACK_WEBHOOK_SECRET = (process.env.PAYSTACK_WEBHOOK_SECRET || '').trim();
const GHS_RATE = Number(process.env.GHS_RATE) || 12.04; // GHS per 1 USD (BoG 24 Dec 2026 selling rate)
const STRIPE_API = 'https://api.stripe.com/v1';
const PAYSTACK_API = 'https://api.paystack.co';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.glb': 'model/gltf-binary',
  '.mp4': 'video/mp4',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8'
};

/* ---------- tiny .env reader (no dependencies) ---------- */
function loadDotEnv() {
  const file = path.join(ROOT, '.env');
  if (!fs.existsSync(file)) return;
  for (const raw of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq < 1) continue;
    const key = line.slice(0, eq).trim();
    const val = line.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
    if (!(key in process.env)) process.env[key] = val;
  }
}

/* ---------- catalogue loaded from products.js (single source of truth) ---------- */
function loadCatalogue() {
  const code = fs.readFileSync(path.join(ROOT, 'products.js'), 'utf8');
  const sandbox = { window: {}, document: {} };
  vm.runInNewContext(code, sandbox, { filename: 'products.js' });
  return (sandbox.window.NOVA_DATA && sandbox.window.NOVA_DATA.products) || [];
}
const CATALOGUE = loadCatalogue();
const PRODUCT_BY_ID = new Map(CATALOGUE.map((p) => [p.id, p]));

const FREE_SHIPPING = 75;
const FLAT_SHIPPING = 8;

function activeProvider() {
  if (STRIPE_KEY) return 'stripe';
  if (PAYSTACK_KEY) return 'paystack';
  return null;
}
function activeMode() {
  const key = activeProvider() === 'stripe' ? STRIPE_KEY : PAYSTACK_KEY;
  return key && key.startsWith('sk_live_') ? 'live' : 'test';
}

function readJsonBody(req, maxBytes = 128 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('Request too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {});
      } catch (e) {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function json(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function originOf(req) {
  const proto = (req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim();
  const host = (req.headers['x-forwarded-host'] || req.headers.host || `localhost:${PORT}`).split(',')[0].trim();
  return `${proto}://${host}`;
}

function orderNumber() {
  const stamp = Date.now().toString(36).toUpperCase().slice(-5);
  const rand = crypto.randomBytes(1).toString('hex').toUpperCase().slice(0, 2);
  return 'NV-' + stamp + rand;
}

function loadOrders() {
  try { return JSON.parse(fs.readFileSync(ORDERS_FILE, 'utf8')); } catch { return {}; }
}
function saveOrders(orders) {
  try { fs.writeFileSync(ORDERS_FILE, JSON.stringify(orders, null, 2), 'utf8'); } catch (e) {
    console.warn('Could not save orders.json:', e.message);
  }
}

/* ---------- provider API helpers (Node built-in fetch) ---------- */
async function stripe(method, endpoint, params) {
  const qs = params ? new URLSearchParams(params).toString() : '';
  const url = STRIPE_API + endpoint + (method === 'GET' && qs ? '?' + qs : '');
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${STRIPE_KEY}`,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: method === 'GET' ? undefined : qs
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data.error && data.error.message) || `Stripe error ${res.status}`);
  return data;
}

async function paystack(method, endpoint, body) {
  const res = await fetch(PAYSTACK_API + endpoint, {
    method,
    headers: {
      Authorization: `Bearer ${PAYSTACK_KEY}`,
      'Content-Type': 'application/json'
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.status === false) {
    throw new Error(data.message || `Paystack error ${res.status}`);
  }
  return data;
}

/* ---------- server-side pricing ---------- */
function buildOrder(body) {
  const items = body.items;
  if (!Array.isArray(items) || !items.length) throw new Error('Cart is empty');
  if (items.length > 40) throw new Error('Too many items');
  const lineItems = [];
  let subtotal = 0;
  const normalized = [];

  for (const item of items) {
    const product = PRODUCT_BY_ID.get(String(item && item.id || ''));
    if (!product) throw new Error(`Unknown product: ${item && item.id}`);
    const qty = Math.floor(Number(item && item.qty));
    if (!(qty >= 1 && qty <= 50)) throw new Error('Invalid quantity');
    const unitAmount = Math.round(Number(product.price) * 100); // USD cents, from server catalogue
    if (!(unitAmount > 0)) throw new Error('Invalid product price');
    const variant = typeof item.meta === 'string' ? item.meta.trim().slice(0, 200) : '';
    const name = variant ? `${product.name} — ${variant}` : product.name;
    subtotal += (unitAmount / 100) * qty;
    lineItems.push({
      'price_data[currency]': 'usd',
      'price_data[unit_amount]': String(unitAmount),
      'price_data[product_data][name]': name.slice(0, 200),
      quantity: String(qty)
    });
    normalized.push({ id: product.id, name, qty, price: product.price, meta: variant });
  }

  const shipping = subtotal >= FREE_SHIPPING ? 0 : FLAT_SHIPPING;
  return { lineItems, normalized, subtotal, shipping, total: subtotal + shipping, amountGhs: Math.round((subtotal + shipping) * GHS_RATE * 100) };
}

function validateContact(body) {
  const text = (v, max = 120) => String(v == null ? '' : v).trim().slice(0, max);
  const email = text(body.email, 254);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a valid email address.');
  const firstName = text(body.firstName, 80);
  const lastName = text(body.lastName, 80);
  if (!firstName || !lastName) throw new Error('Enter your name.');
  if (!text(body.address) || !text(body.city)) throw new Error('Enter your shipping address.');
  return {
    email, firstName, lastName,
    phone: text(body.phone, 40),
    address: text(body.address),
    address2: text(body.address2),
    city: text(body.city),
    region: text(body.region),
    postcode: text(body.postcode),
    country: text(body.country),
    note: text(body.note, 300),
    addressLine: [text(body.address), text(body.address2), text(body.city), text(body.region), text(body.postcode), text(body.country)].filter(Boolean).join(', ').slice(0, 480)
  };
}

function expandParams(lineItems, extra) {
  const out = {};
  lineItems.forEach((li, i) => {
    for (const [k, v] of Object.entries(li)) out[`line_items[${i}][${k}]`] = v;
  });
  return Object.assign(out, extra);
}

/* ---------- checkout session creation ---------- */
async function createCheckoutSession(req, res) {
  const provider = activeProvider();
  if (!provider) {
    json(res, 503, { error: 'No payment key configured on this server.', code: 'NO_PAYMENT_KEY' });
    return;
  }
  let body;
  try { body = await readJsonBody(req); } catch (e) { json(res, 400, { error: e.message }); return; }

  let priced, contact;
  try {
    priced = buildOrder(body);
    contact = validateContact(body);
  } catch (e) {
    json(res, 400, { error: e.message });
    return;
  }

  const origin = originOf(req);
  const number = orderNumber();
  const record = Object.assign({
    number,
    createdAt: new Date().toISOString(),
    items: priced.normalized,
    subtotal: priced.subtotal,
    shipping: priced.shipping,
    total: priced.total,
    paymentStatus: 'pending',
    provider
  }, contact);

  try {
    if (provider === 'stripe') {
      const session = await stripe('POST', '/checkout/sessions', expandParams(priced.lineItems, {
        mode: 'payment',
        customer_email: contact.email,
        'success_url': `${origin}/thank-you.html?session_id={CHECKOUT_SESSION_ID}`,
        'cancel_url': `${origin}/checkout.html?canceled=1`,
        'metadata[order_number]': number,
        'metadata[customer_name]': `${contact.firstName} ${contact.lastName}`,
        'metadata[shipping_address]': contact.addressLine
      }));
      record.stripeSessionId = session.id;
      const orders = loadOrders();
      orders[number] = record;
      saveOrders(orders);
      json(res, 200, { url: session.url, orderNumber: number, sessionId: session.id, provider: 'stripe' });
      return;
    }

    // Paystack (Ghana / supported African countries) — GHS amount in pesewas
    const reference = number + '-' + crypto.randomBytes(2).toString('hex').toUpperCase();
    const data = await paystack('POST', '/transaction/initialize', {
      email: contact.email,
      amount: priced.amountGhs,
      currency: 'GHS',
      reference,
      callback_url: `${origin}/thank-you.html`,
      metadata: {
        cancel_action: `${origin}/checkout.html?canceled=1`,
        order_number: number,
        customer_name: `${contact.firstName} ${contact.lastName}`,
        shipping_address: contact.addressLine
      }
    });
    record.paystackReference = reference;
    record.ghsRate = GHS_RATE;
    record.amountGhs = priced.amountGhs / 100;
    const orders = loadOrders();
    orders[number] = record;
    saveOrders(orders);
    json(res, 200, { url: data.data.authorization_url, orderNumber: number, sessionId: reference, provider: 'paystack' });
  } catch (e) {
    console.error(`${provider} checkout session error:`, e.message);
    json(res, 502, { error: e.message });
  }
}

/* ---------- order verification ---------- */
async function verifyStripe(sessionId) {
  if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(sessionId)) throw new Error('Invalid session id');
  const session = await stripe('GET', `/checkout/sessions/${encodeURIComponent(sessionId)}`, { 'expand[]': 'line_items' });
  const orders = loadOrders();
  let order = Object.values(orders).find((o) => o.stripeSessionId === sessionId) || null;
  if (!order) {
    order = {
      number: (session.metadata && session.metadata.order_number) || 'NV-' + sessionId.slice(-6).toUpperCase(),
      email: session.customer_details && session.customer_details.email,
      firstName: (session.metadata && session.metadata.customer_name) || '',
      address: (session.metadata && session.metadata.shipping_address) || '',
      items: ((session.line_items && session.line_items.data) || []).map((li) => ({
        name: li.description, qty: li.quantity, price: (li.amount_total || 0) / 100
      })),
      subtotal: (session.amount_subtotal || 0) / 100,
      shipping: ((session.total_details && session.total_details.amount_shipping) || 0) / 100,
      total: (session.amount_total || 0) / 100
    };
  }
  const paid = session.payment_status === 'paid';
  order.paymentStatus = session.payment_status;
  order.stripeSessionId = sessionId;
  order.provider = 'stripe';
  if (paid) {
    orders[order.number] = Object.assign({}, orders[order.number] || {}, order);
    saveOrders(orders);
  }
  return { paid, order, provider: 'stripe' };
}

async function verifyPaystack(reference) {
  if (!/^[A-Za-z0-9_-]{6,80}$/.test(reference)) throw new Error('Invalid reference');
  const result = await paystack('GET', `/transaction/verify/${encodeURIComponent(reference)}`);
  const tx = result.data || {};
  const orders = loadOrders();
  const meta = tx.metadata || {};
  let order = Object.values(orders).find((o) => o.paystackReference === reference) || null;
  if (order && tx.amount !== order.amountGhs * 100) {
    throw new Error('Paid amount does not match the order');
  }
  if (!order) {
    order = {
      number: meta.order_number || reference,
      email: tx.customer && tx.customer.email,
      firstName: meta.customer_name || '',
      address: meta.shipping_address || '',
      items: [],
      subtotal: ((tx.amount || 0) / 100) / GHS_RATE,
      shipping: 0,
      total: ((tx.amount || 0) / 100) / GHS_RATE,
      ghsRate: GHS_RATE
    };
  }
  const paid = tx.status === 'success';
  order.paymentStatus = tx.status;
  order.paystackReference = reference;
  order.provider = 'paystack';
  if (paid) {
    orders[order.number] = Object.assign({}, orders[order.number] || {}, order);
    saveOrders(orders);
  }
  return { paid, order, provider: 'paystack' };
}

async function getOrder(req, res, url) {
  const sessionId = url.searchParams.get('session_id') || '';
  const reference = url.searchParams.get('reference') || url.searchParams.get('trxref') || '';
  try {
    if (sessionId && STRIPE_KEY) return json(res, 200, await verifyStripe(sessionId));
    if ((reference || (sessionId && sessionId.startsWith('NV-'))) && PAYSTACK_KEY) {
      return json(res, 200, await verifyPaystack(reference || sessionId));
    }
    json(res, 400, { error: 'Missing or unsupported payment reference' });
  } catch (e) {
    json(res, 502, { error: e.message });
  }
}

/* ---------- webhook signature verification ---------- */
function verifyStripeSignature(rawBody, header) {
  if (!STRIPE_WEBHOOK_SECRET || !header) return false;
  const parts = Object.fromEntries(header.split(',').map((p) => p.split('=').map((s) => s.trim())));
  if (!parts.t || !parts.v1) return false;
  const expected = crypto.createHmac('sha256', STRIPE_WEBHOOK_SECRET).update(`${parts.t}.${rawBody}`, 'utf8').digest('hex');
  try { return crypto.timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(parts.v1, 'hex')); } catch { return false; }
}

function verifyPaystackSignature(rawBody, header, legacyHeader) {
  if (!PAYSTACK_KEY) return false;
  // New format: Paystack-Signature "t=...,v1=whk_...:<hmac-sha512>" signed with whsec_ secret
  if (PAYSTACK_WEBHOOK_SECRET && header) {
    const parts = Object.fromEntries(header.split(',').map((p) => {
      const idx = p.indexOf('=');
      return idx > 0 ? [p.slice(0, idx).trim(), p.slice(idx + 1).trim()] : ['', ''];
    }));
    if (parts.t && parts.v1) {
      if (Math.abs(Date.now() / 1000 - Number(parts.t)) > 300) return false;
      const sig = parts.v1.includes(':') ? parts.v1.slice(parts.v1.indexOf(':') + 1) : parts.v1;
      const expected = crypto.createHmac('sha512', PAYSTACK_WEBHOOK_SECRET).update(`${parts.t}.${rawBody}`, 'utf8').digest('hex');
      try { return crypto.timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(sig, 'hex')); } catch { return false; }
    }
  }
  // Legacy format: x-paystack-signature = HMAC-SHA512(raw body, secret key)
  if (legacyHeader) {
    const expected = crypto.createHmac('sha512', PAYSTACK_KEY).update(rawBody, 'utf8').digest('hex');
    try { return crypto.timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(legacyHeader, 'hex')); } catch { return false; }
  }
  return false;
}

async function handleWebhook(req, res) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString('utf8');
  const stripeSig = req.headers['stripe-signature'];
  const paystackSig = req.headers['paystack-signature'];
  const legacySig = req.headers['x-paystack-signature'];

  if (stripeSig && STRIPE_KEY) {
    if (!verifyStripeSignature(raw, stripeSig)) return json(res, 400, { error: 'Invalid Stripe signature' });
    let event;
    try { event = JSON.parse(raw); } catch { return json(res, 400, { error: 'Invalid JSON' }); }
    if (event.type === 'checkout.session.completed') {
      const session = event.data && event.data.object;
      const orders = loadOrders();
      const num = session && session.metadata && session.metadata.order_number;
      if (num && orders[num]) {
        orders[num].paymentStatus = session.payment_status || 'paid';
        orders[num].stripeSessionId = session.id;
        saveOrders(orders);
      }
    }
    return json(res, 200, { received: true });
  }

  if ((paystackSig || legacySig) && PAYSTACK_KEY) {
    if (!verifyPaystackSignature(raw, paystackSig, legacySig)) return json(res, 400, { error: 'Invalid Paystack signature' });
    let event;
    try { event = JSON.parse(raw); } catch { return json(res, 400, { error: 'Invalid JSON' }); }
    if (event.event === 'charge.success') {
      const tx = event.data || {};
      const orders = loadOrders();
      const num = tx.metadata && tx.metadata.order_number;
      if (num && orders[num]) {
        orders[num].paymentStatus = 'paid';
        orders[num].paystackReference = tx.reference;
        saveOrders(orders);
      }
    }
    return json(res, 200, { received: true });
  }

  json(res, 400, { error: 'No recognised webhook signature' });
}

/* ---------- static file server ---------- */
function serveStatic(req, res, url) {
  let rel = decodeURIComponent(url.pathname);
  if (rel === '/' || rel.endsWith('/')) rel += 'index.html';
  const full = path.normalize(path.join(ROOT, rel));
  if (!full.startsWith(ROOT + path.sep) && full !== ROOT) {
    res.writeHead(403); res.end('Forbidden'); return;
  }
  // Never expose secrets or server internals
  const lower = full.toLowerCase();
  if (lower.endsWith('.env') || lower.endsWith('orders.json') || lower.endsWith('server.js')) {
    res.writeHead(403); res.end('Forbidden'); return;
  }
  fs.readFile(full, (err, data) => {
    if (err) {
      fs.readFile(path.join(ROOT, '404.html'), (e2, page) => {
        res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(e2 ? 'Not found' : page);
      });
      return;
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(full).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-cache'
    });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (url.pathname === '/api/config' && req.method === 'GET') {
    const provider = activeProvider();
    json(res, 200, {
      provider: provider || 'demo',
      stripeEnabled: provider === 'stripe',
      paystackEnabled: provider === 'paystack',
      mode: activeMode(),
      currency: provider === 'paystack' ? 'GHS' : 'USD',
      ghsRate: GHS_RATE
    });
    return;
  }
  if (url.pathname === '/api/create-checkout-session' && req.method === 'POST') {
    createCheckoutSession(req, res); return;
  }
  if (url.pathname === '/api/order' && req.method === 'GET') {
    getOrder(req, res, url); return;
  }
  if (url.pathname === '/api/webhook' && req.method === 'POST') {
    handleWebhook(req, res); return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405); res.end('Method Not Allowed'); return;
  }
  serveStatic(req, res, url);
});

server.listen(PORT, () => {
  const provider = activeProvider();
  console.log(`\nNOVA storefront running at http://localhost:${PORT}`);
  if (provider === 'stripe') {
    console.log(`Stripe ${activeMode().toUpperCase()} mode enabled.`);
  } else if (provider === 'paystack') {
    console.log(`Paystack ${activeMode().toUpperCase()} mode enabled (GHS, rate ${GHS_RATE} GHS/USD).`);
  } else {
    console.log('No payment key configured — running in demo checkout mode.\n  For Ghana: PAYSTACK_SECRET_KEY=sk_test_... (or copy .env.example to .env)\n  For Stripe-supported countries: STRIPE_SECRET_KEY=sk_test_...\n  Then restart this server.');
  }
});
