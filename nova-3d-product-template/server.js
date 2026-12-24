/**
 * NOVA Storefront — optional local server with Stripe Checkout
 *
 * Zero npm dependencies. Requires Node.js 18+.
 *
 *   STRIPE_SECRET_KEY=sk_test_... node server.js
 *   # or copy .env.example -> .env, paste your test key, then: node server.js
 *
 * Serves the static storefront AND:
 *   GET  /api/config                 -> tells checkout.html whether Stripe is active
 *   POST /api/create-checkout-session -> creates a Stripe Checkout Session using
 *                                        server-side catalogue prices (never trusts browser prices)
 *   GET  /api/order?session_id=...    -> verifies the paid session for thank-you.html
 *   POST /api/webhook                 -> optional Stripe webhook (STRIPE_WEBHOOK_SECRET)
 *
 * Card details are entered on Stripe's hosted page; this server never sees card numbers.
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
const WEBHOOK_SECRET = (process.env.STRIPE_WEBHOOK_SECRET || '').trim();
const STRIPE_API = 'https://api.stripe.com/v1';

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

/* ---------- Stripe API helper (form-encoded, Node built-in fetch) ---------- */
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
  if (!res.ok) {
    throw new Error((data.error && data.error.message) || `Stripe error ${res.status}`);
  }
  return data;
}

function buildLineItems(rawItems) {
  if (!Array.isArray(rawItems) || !rawItems.length) throw new Error('Cart is empty');
  if (rawItems.length > 40) throw new Error('Too many items');
  const lineItems = [];
  let subtotal = 0;
  const normalized = [];

  for (const item of rawItems) {
    const product = PRODUCT_BY_ID.get(String(item && item.id || ''));
    if (!product) throw new Error(`Unknown product: ${item && item.id}`);
    const qty = Math.floor(Number(item && item.qty));
    if (!(qty >= 1 && qty <= 50)) throw new Error('Invalid quantity');
    const unitAmount = Math.round(Number(product.price) * 100); // server-side price in cents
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
  if (shipping > 0) {
    lineItems.push({
      'price_data[currency]': 'usd',
      'price_data[unit_amount]': String(Math.round(shipping * 100)),
      'price_data[product_data][name]': 'Shipping',
      quantity: '1'
    });
  }
  return { lineItems, normalized, subtotal, shipping, total: subtotal + shipping };
}

function expandParams(lineItems, extra) {
  const out = {};
  lineItems.forEach((li, i) => {
    for (const [k, v] of Object.entries(li)) out[`line_items[${i}][${k}]`] = v;
  });
  return Object.assign(out, extra);
}

async function createCheckoutSession(req, res) {
  if (!STRIPE_KEY) {
    json(res, 503, { error: 'Stripe is not configured on this server.', code: 'NO_STRIPE_KEY' });
    return;
  }
  let body;
  try { body = await readJsonBody(req); } catch (e) { json(res, 400, { error: e.message }); return; }

  let priced;
  try { priced = buildLineItems(body.items); } catch (e) { json(res, 400, { error: e.message }); return; }

  const text = (v, max = 120) => String(v == null ? '' : v).trim().slice(0, max);
  const email = text(body.email, 254);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { json(res, 400, { error: 'Enter a valid email address.' }); return; }
  const firstName = text(body.firstName, 80);
  const lastName = text(body.lastName, 80);
  if (!firstName || !lastName) { json(res, 400, { error: 'Enter your name.' }); return; }
  if (!text(body.address) || !text(body.city)) { json(res, 400, { error: 'Enter your shipping address.' }); return; }

  const origin = originOf(req);
  const number = orderNumber();
  const addressLines = [text(body.address), text(body.address2), text(body.city), text(body.region), text(body.postcode), text(body.country)].filter(Boolean).join(', ');
  const params = expandParams(priced.lineItems, {
    mode: 'payment',
    customer_email: email,
    'success_url': `${origin}/thank-you.html?session_id={CHECKOUT_SESSION_ID}`,
    'cancel_url': `${origin}/checkout.html?canceled=1`,
    'metadata[order_number]': number,
    'metadata[customer_name]': `${firstName} ${lastName}`,
    'metadata[shipping_address]': addressLines.slice(0, 480)
  });

  try {
    const session = await stripe('POST', '/checkout/sessions', params);
    const orders = loadOrders();
    orders[number] = {
      number,
      createdAt: new Date().toISOString(),
      email,
      firstName,
      lastName,
      address: text(body.address),
      address2: text(body.address2),
      city: text(body.city),
      region: text(body.region),
      postcode: text(body.postcode),
      country: text(body.country),
      note: text(body.note, 300),
      items: priced.normalized,
      subtotal: priced.subtotal,
      shipping: priced.shipping,
      total: priced.total,
      paymentStatus: 'pending',
      stripeSessionId: session.id
    };
    saveOrders(orders);
    json(res, 200, { url: session.url, orderNumber: number, sessionId: session.id });
  } catch (e) {
    console.error('Stripe checkout session error:', e.message);
    json(res, 502, { error: e.message });
  }
}

async function getOrder(req, res, url) {
  const sessionId = url.searchParams.get('session_id') || '';
  if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(sessionId)) {
    json(res, 400, { error: 'Invalid session id' });
    return;
  }
  if (!STRIPE_KEY) { json(res, 503, { error: 'Stripe is not configured' }); return; }
  try {
    const session = await stripe('GET', `/checkout/sessions/${encodeURIComponent(sessionId)}`, { 'expand[]': 'line_items' });
    const orders = loadOrders();
    let order = Object.values(orders).find((o) => o.stripeSessionId === sessionId) || null;
    if (!order) {
      order = {
        number: (session.metadata && session.metadata.order_number) || 'NV-' + sessionId.slice(-6).toUpperCase(),
        email: session.customer_details && session.customer_details.email,
        firstName: (session.metadata && session.metadata.customer_name) || '',
        lastName: '',
        address: (session.metadata && session.metadata.shipping_address) || '',
        items: (session.line_items && session.line_items.data || []).map((li) => ({
          name: li.description,
          qty: li.quantity,
          price: (li.amount_total || 0) / 100
        })),
        subtotal: (session.amount_subtotal || 0) / 100,
        shipping: (session.total_details && session.total_details.amount_shipping || 0) / 100,
        total: (session.amount_total || 0) / 100
      };
    }
    order.paymentStatus = session.payment_status;
    order.stripeSessionId = sessionId;
    if (session.payment_status === 'paid') {
      orders[order.number] = Object.assign({}, orders[order.number] || {}, order);
      saveOrders(orders);
    }
    json(res, 200, { paid: session.payment_status === 'paid', order });
  } catch (e) {
    json(res, 502, { error: e.message });
  }
}

function verifyWebhookSignature(rawBody, header) {
  if (!WEBHOOK_SECRET || !header) return false;
  const parts = Object.fromEntries(header.split(',').map((p) => p.split('=').map((s) => s.trim())));
  if (!parts.t || !parts.v1) return false;
  const expected = crypto.createHmac('sha256', WEBHOOK_SECRET).update(`${parts.t}.${rawBody}`, 'utf8').digest('hex');
  try { return crypto.timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(parts.v1, 'hex')); } catch { return false; }
}

async function handleWebhook(req, res) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!verifyWebhookSignature(raw, req.headers['stripe-signature'])) {
    json(res, 400, { error: 'Invalid signature' });
    return;
  }
  let event;
  try { event = JSON.parse(raw); } catch { json(res, 400, { error: 'Invalid JSON' }); return; }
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
  json(res, 200, { received: true });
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
    json(res, 200, { stripeEnabled: !!STRIPE_KEY, mode: STRIPE_KEY.startsWith('sk_live_') ? 'live' : 'test' });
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
  console.log(`\nNOVA storefront running at http://localhost:${PORT}`);
  console.log(STRIPE_KEY
    ? `Stripe ${STRIPE_KEY.startsWith('sk_live_') ? 'LIVE' : 'TEST'} mode enabled.`
    : 'Stripe not configured — running in demo checkout mode.\n  To enable Stripe: set STRIPE_SECRET_KEY=sk_test_... (or copy .env.example to .env)\n  Then restart this server.');
});
