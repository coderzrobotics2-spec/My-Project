# NOVA & Retract — Web Projects

This repository contains two complete, ready-to-run static websites:

| Project | Folder | What it is | Live link |
| --- | --- | --- | --- |
| **NOVA** | `nova-3d-product-template/` | A 3D e-commerce storefront for electronic devices (audio, cameras & storage, computing, smart home, power accessories) | https://coderzrobotics2-spec.github.io/My-Project/ · dedicated repo: https://coderzrobotics2-spec.github.io/NOVA-Electronic-Devices-Ecommerce/ |
| **Retract** | `retract-app/` | A game discovery + gaming news app with a scroll-to-rip breaking-news ticket experience and an official-source live feed | https://coderzrobotics2-spec.github.io/My-Project/retract/ |

Everything is plain HTML, CSS and JavaScript. **No installs, no build step, no API keys.**

---

## Simplest way to run NOVA (the electronic-devices store)

### Option A — double-click (10 seconds)
1. Open the `nova-3d-product-template` folder.
2. Double-click `index.html`.

The whole store opens in your browser: home, categories, product pages, cart, demo checkout, contact, FAQ, policies and more.

> The 3D hero needs a local web server to load its `.glb` model files. Without one, you automatically get the built-in CSS product render instead — the rest of the site works normally.

### Option B — one command (recommended, enables 3D + hosted payments)
In that folder, run:

```bash
node server.js
```

Then open **http://localhost:8080** in your browser. No npm install needed (Node.js 18+ built-ins only).

For plain static serving without the payment server, `python -m http.server 8080` also works.

### Option C — already online
Open https://coderzrobotics2-spec.github.io/My-Project/ — no setup needed (demo checkout mode; real payment keys must stay on a server, never in GitHub Pages).

### Enable hosted payments in test mode (2 minutes, no business needed)
Stripe's global availability page lists **Ghana as "Extended network" and directs merchants to Paystack** (a Stripe company). This project supports both:

**Ghana (and Nigeria, Kenya, South Africa) — Paystack:**
1. Create a free account at https://dashboard.paystack.com/ and copy your **test secret key** (`sk_test_...`) from Settings → API Keys & Webhooks.
2. In `nova-3d-product-template/`, copy `.env.example` to `.env` and set `PAYSTACK_SECRET_KEY=sk_test_...`. **Never commit `.env`.**
3. Run `node server.js`, open http://localhost:8080/checkout.html — totals convert from USD to **GHS** (`GHS_RATE=12.04`, the Bank of Ghana USD selling rate on 24 Dec 2026; change it in `.env` anytime) and the button becomes **"Pay securely with Paystack"**.
4. Pay with MTN MoMo / card on Paystack's hosted page (test details below).
5. Paystack redirects to `thank-you.html?reference=...`, which calls `/api/order` to verify the transaction and exact amount on the server and shows "Payment confirmed by Paystack ✓".

**Paystack test-mode walkthroughs (no real money moves):**
- **MTN MoMo (recommended for Ghana):** choose **Mobile Money** → select **MTN** → enter Paystack's published test number **055 123 498 7** → **Confirm**. No PIN or OTP is required in test mode; Paystack approves it automatically and redirects back to the confirmation page.
- **Card:** choose **Card** → `4084 0840 8408 4081`, CVV `408`, any future expiry.

**Stripe-supported countries instead:**
Set `STRIPE_SECRET_KEY=sk_test_...` in `.env` and use test card `4242 4242 4242 4242` (any future expiry, any CVC). The flow redirects to `thank-you.html?session_id=...` and verifies with Stripe.

Without a key, checkout gracefully falls back to the demo order flow, so the site still works on GitHub Pages and from `file://`. Prices are always taken from `products.js` on the server — browser-submitted prices are ignored. Card data never touches this server.

### Try these pages
- Home + 3D configurator: `index.html`
- Category listing: `category.html?cat=audio`
- Product detail: `product.html?id=nova-one`
- Cart → checkout → confirmation: `checkout.html` → `thank-you.html`

---

## Simplest way to run Retract

1. Open `retract-app/` and double-click `index.html`, **or** run:

```bash
python -m http.server 8081
```

and open **http://localhost:8081**.

The Breaking tab opens first. Scroll to rip each ticket sideways along the perforation and enter the main menu (Discover, News, Compare, Saved). `feed.json` is refreshed from official game/developer feeds by a scheduled GitHub Action every 5 hours; `sources.json` lists the sources and `scripts/build_feed.py` builds the feed.

---

## What is in this repository

```
README.md                       <- this file (start here)
nova-3d-product-template/       <- NOVA storefront source (run index.html)
  index.html, category.html, product.html, checkout.html, ...  (18 pages)
  products.js                   <- catalogue: categories, products, prices, specs
  app.js, storefront.js, site.js, checkout.js, thank-you.js
  server.js                     <- zero-dependency Node server for Paystack / Stripe Checkout
  .env.example, .gitignore
  styles.css
  assets/                       <- product photos, 3D models, favicon, vendor runtime
  README.md, CREDITS.md, license.txt, documentation.html
retract-app/                    <- Retract source (run index.html)
  index.html, app.js, data.js, styles.css
  sources.json, feed.json, scripts/build_feed.py, README.md
nova-getly-listing/             <- marketplace listing copy, images and demo video
nova-3d-product-template.zip    <- ready-to-upload ZIP of the NOVA template
docs/screenshots/               <- preview screenshots
.github/workflows/              <- automatic 5-hour Retract feed refresh
```

---

## NOVA features (electronic-devices e-commerce)

- **18-page storefront** — home, category, product, checkout, order confirmation, about, journal, press, sustainability, contact, FAQ, shipping, warranty, care, privacy, terms, documentation, 404.
- **Real 3D product stage** — five GLB models rendered with `<model-viewer>` (drag to rotate, zoom, auto-spin, prev/next arrows).
- **Live configurator** — finishes, hardware accents, engraving and real-time price update with Add to Cart.
- **Working catalogue & cart** — search, category filters, sorting, product detail pages and a `localStorage` cart drawer.
- **Paystack / Stripe-ready checkout** — editable quantities, free-shipping threshold, form validation, server-priced hosted checkout session (`server.js`), webhook support, payment verification and confirmation page; falls back to a demo order when no key is configured.
- **Data-driven** — edit `products.js` to change products, prices, categories and specs.
- **Responsive, accessible, no dependencies** — custom CSS, vendored `<model-viewer>`, Tailwind via CDN, SVG image fallbacks.

---

## Can NOVA be used as an e-commerce project for DCIT29e (Electronic E-Business)?

**Yes — as a strong front-end / e-business storefront project**, with one important honesty caveat.

### Where it fits the course
| E-business concept | What NOVA already demonstrates |
| --- | --- |
| Online storefront & catalogue | 18 pages, 21 products, 4 device categories, search, filter, sort |
| Product presentation & 3D/AR-style interaction | 3D model viewer, live finish/accessory configurator, gallery, specs |
| Shopping cart & session persistence | `localStorage` cart, quantity edits, subtotal, free-shipping threshold |
| Checkout & payment integration | Paystack (Ghana, GHS + mobile money) or Stripe Checkout session created server-side from catalogue prices, hosted card entry, payment verification, webhook handler, order confirmation + demo fallback |
| Customer support & trust | FAQ, shipping/returns, warranty, care guide, reviews, contact, policies |
| Responsive/mobile commerce & UX | Mobile navigation, cart drawer, accessible controls |
| Content & marketing | Journal, press kit, sustainability, newsletter capture, accent skins |

### What is included vs. what is still a prototype
- **Paystack / Stripe Checkout is wired and ready** — add your own `sk_test_...` key in `.env` and run `node server.js` to take real test payments (Paystack for Ghana, Stripe where supported). GitHub Pages itself stays in demo mode because a secret key must never be published in a static repo.
- **Lightweight backend only** — `server.js` handles pricing, hosted checkout sessions, order verification, webhooks and a local JSON order log (`orders.json`). Products still live in `products.js` and the cart in browser `localStorage`.
- **Still to add for production** — user accounts, admin panel, real database, live inventory, tax/shipping APIs, email receipts and analytics.

### How to make it a full-credit e-business project
1. Keep NOVA as the storefront front end and `server.js` as the payment backend.
2. Add a small database (SQLite, Firebase or Supabase) for products, users and orders.
3. Connect your own Paystack test key (Ghana) or Stripe test key and demonstrate a real test-mode transaction (Paystack card `4084 0840 8408 4081` / Stripe card `4242 4242 4242 4242`).
4. Add an admin page for products, stock and order status.
5. Document the e-business model: revenue stream, value chain, trust/security, payment flow, and UX decisions.

**Bottom line:** For DCIT29e, NOVA covers the customer-facing side of electronic commerce end to end and now includes a working Paystack/Stripe Checkout integration (server-side pricing + hosted payment + verification). Present it as a working e-commerce prototype: demo mode on GitHub Pages, and real test payments when run locally with your own provider test key — no registered business required.

---

## DCIT29e presentation

A ready-to-present PowerPoint deck (11 slides with speaker notes) covering the code types, architecture, Paystack/Stripe payment flow, security controls and e-business concepts:

`docs/DCIT29e-NOVA-Presentation.pptx` — [download from GitHub](https://github.com/coderzrobotics2-spec/My-Project/blob/main/docs/DCIT29e-NOVA-Presentation.pptx)

---

## Credits & licence

See `nova-3d-product-template/CREDITS.md` and `nova-3d-product-template/license.txt` for demo photo and 3D model attributions (Unsplash License, CC BY 4.0 for the headphone model, BSD-3-Clause for `<model-viewer>`). Template licence: single end product — do not resell or redistribute the source or demo assets as standalone files.
