> **This branch (gh-pages) is the live site.** For the full repository, both projects and the simplest run instructions, see the root README.md on the main branch.
> NOVA live: https://coderzrobotics2-spec.github.io/My-Project/ | Retract live: https://coderzrobotics2-spec.github.io/My-Project/retract/

# NOVA — 3D Storefront Template

A premium, multi-page storefront for technology objects — audio, cameras and
storage, computing, smart home, and power accessories — built around a real 3D
product launch page and a live configurator.

The NOVA One hero and configurator render real GLB models with
`<model-viewer>`: drag to rotate, zoom, and switch finishes and hardware accents
live. Arrows around the preview cycle through five 3D products — headphones,
camera, air conditioner, SD card and keyboard — and each one shows its own
price and add-to-cart panel. The original CSS render stays in the DOM as a
fallback, so browsers without WebGL (or a missing model file) still get a
complete storefront.

Every product ships with a real square product photo and an SVG fallback, so
the storefront looks complete on day one — replace the photos with your own
shots whenever you're ready.

**Stack:** HTML5 · Tailwind (CDN) · vanilla JavaScript · custom CSS ·
`<model-viewer>` (vendored). No build step. No dependencies to install.

**Live demo:** https://coderzrobotics2-spec.github.io/My-Project/

---

## Pages

| Page | Purpose |
| --- | --- |
| `index.html` | Storefront home: 3D hero, category grid, featured product rail, configurator, reviews, newsletter |
| `category.html` | Dynamic category listing — filter by type, sort, and search (`?cat=audio`, `?cat=cameras`, etc.) |
| `product.html` | Dynamic product detail — gallery, finishes, quantity, specs, related products (`?id=nova-one`) |
| `checkout.html` | Checkout — order form, editable cart summary, free-shipping threshold, Stripe Checkout (or demo mode) |
| `thank-you.html` | Order confirmation with payment verification, order number, items, total and delivery address |
| `about.html` | Brand story and the criteria behind the collection |
| `journal.html` | Long-form journal with a feature story and three full articles |
| `press.html` | Press kit — boilerplate, fast facts, brand assets and contact |
| `sustainability.html` | Materials, repair and take-back approach |
| `contact.html` | Contact form, direct email, hours and support shortcuts |
| `faq.html` | Grouped FAQ with native accordions |
| `shipping.html` | Shipping rates, delivery times and the 30-day return policy |
| `warranty.html` | Two-year limited warranty, exclusions and claim steps |
| `care.html` | Product care guide by category |
| `privacy.html` | Privacy policy (template copy) |
| `terms.html` | Terms of service (template copy) |
| `404.html` | Styled not-found page with recovery links |
| `documentation.html` | Buyer documentation |

## Features

- **Real 3D product stage** — five GLB models (headphones, camera, air
  conditioner, SD card, keyboard) with PBR materials, drag-to-rotate, zoom,
  gentle auto-spin, prev/next arrows, dots and keyboard navigation.
- **Live configurator** — 4 finishes × 3 hardware accents (12 material
  variants), arrow controls on both option rows, optional engraving, and a
  real-time price summary + add-to-cart. Non-headphone models swap in their own
  product preview panel and add-to-cart button.
- **Mixed product rail** — the home shortlist pulls one object from every
  category (then a second pass) and slides horizontally with prev/next arrows,
  scroll-snap, and keyboard support.
- **Full storefront flow** — category mega-menu, search overlay, product pages,
  category filters, and a working cart drawer saved in `localStorage`.
- **Demo checkout flow** — cart → checkout → order confirmation, with editable
  quantities, free-shipping threshold, form validation and a generated order
  number. No card data is collected; swap in a payment provider to go live.
- **Complete support & company pages** — About, Journal (three full articles),
  Press kit, Sustainability, Contact, FAQ, Shipping & returns, Warranty, Care,
  Privacy, Terms and a styled 404. All share the same header and footer.
- **Data-driven catalogue** — all categories, products, prices, specs and copy
  live in `products.js`.
- **Real product photography** — 21 free-license demo photos in
  `assets/products/`, wired into cards, product pages, search and cart. If a
  photo is missing or fails to load, the built-in SVG art takes over.
- **Conversion sections** — announcement bar, proof strip, value props, verified
  reviews, newsletter capture.
- **Accent skins** — Violet / Teal / Amber switch in the footer (persisted).
- **Pro touches** — favicon, Open Graph + Twitter cards, Product JSON-LD,
  accessible controls (aria, radiogroups, focus states), responsive layout.

## Quick start

Serve the folder with any static server, then open the printed URL:

```bash
npx serve .
# or
python -m http.server 8080
```

A server is recommended: the 3D model is fetched at runtime, and opening
`index.html` from disk can block that request (the CSS fallback appears
instead). Every other page works directly from disk.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Storefront home + 3D hero + configurator |
| `category.html` | Category / collection listing page |
| `product.html` | Product detail page |
| `products.js` | **The catalogue** — categories, products, prices, specs, photos, SVG art |
| `storefront.js` | Renders featured products, category listings and product pages |
| `site.js` | Header, mega-menu, search, cart drawer + cart API, skins, forms |
| `checkout.js` | Checkout cart summary, quantity edits, form validation, Stripe session request / demo submit |
| `thank-you.js` | Renders the order and verifies `?session_id=` with `/api/order` |
| `server.js` | Optional zero-dependency Node server: static files + Paystack/Stripe Checkout API + webhooks |
| `.env.example` | Template for your Paystack or Stripe test secret key (copy to `.env`, never commit `.env`) |
| `app.js` | 3D viewer setup, material variants + configurator logic |
| `styles.css` | All styling, 3D stage, cart/search, content, checkout and responsive rules |
| `documentation.html` | Buyer documentation |
| `CREDITS.md` | Photo + 3D model sources, photographers, licensing notes |
| `assets/favicon.svg` | Site icon |
| `assets/og-image.png` | Social share image (1200×630) |
| `assets/products/*.webp` | Demo product photos (900×900 WebP) |
| `assets/models/*.glb` | Five 3D models: `nova-one` (12 variants), `nova-frame-x1`, `nova-breeze`, `nova-pro-sd-256`, `nova-keys-75` |
| `assets/vendor/model-viewer.min.js` | Vendored `<model-viewer>` runtime |

## Customise

- **Products, prices, categories:** edit `products.js` — every page renders from it.
- **Product photos:** drop a square image into `assets/products/` and point to it
  with `image: 'assets/products/my-photo.webp'` on the product. Remove the field
  to show the built-in SVG art instead. Demo photo credits are in `CREDITS.md`.
- **Product copy & specs:** `products.js` → each product's `name`, `blurb`,
  `description`, `price`, `compareAt`, `badge`, `specs`.
- **Configurator price:** `app.js` → `basePrice` / `engravingPrice`.
- **Configurator finishes:** edit `data-finish`, `data-color1`, `data-color2` on
  the swatch buttons in `index.html`, and the matching material variants in the
  GLB.
- **Accent:** `styles.css` → `:root { --accent: …; --accent-2: …; }`.
- **Checkout & Stripe:** `checkout.html` + `checkout.js` work as a demo on static
  hosting, and switch automatically to Stripe Checkout when served by `server.js`
  with `STRIPE_SECRET_KEY` set (see "Stripe Checkout" below). Prices are always
  recalculated on the server from `products.js`. The cart API
  (`window.NOVAStore.items()`, `changeQty()`, `remove()`, `clear()`, `subtotal()`
  and the `nova:cartchange` event) gives an integrator everything they need.
- **Support & legal copy:** edit the new `.html` pages directly. The policy
  pages are clearly marked as template copy — replace the company details and
  have final terms reviewed before launch.
- **Forms:** the contact form and newsletter are demo handlers. Connect
  Formspree, Netlify Forms, Mailchimp or your helpdesk where indicated in
  `site.js`.
- **3D model:** replace `assets/models/nova-one.glb` and update the
  `variant-name` values / `setVariant()` mapping in `app.js` (see
  `documentation.html`). The other four models are listed in `MODEL_DEFS` in
  `app.js`; change a `src`, `orbit` or product id there to swap the carousel.

## Hosted payments (Paystack / Stripe, test mode)

No npm install and no SDK — `server.js` uses Node.js 18+ built-ins and calls the
Paystack or Stripe REST API directly. Stripe's global availability page lists
**Ghana as "Extended network" and links to Paystack** (a Stripe company), so
Ghanaian merchants use Paystack; other countries can use Stripe.

### Ghana — Paystack (cards + MTN MoMo, Telecel Cash, AirtelTigo)
1. Create a free account at <https://dashboard.paystack.com/> and get your
   **Test Secret Key** (`sk_test_...`) under Settings → API Keys & Webhooks.
   Test mode needs no registered business and moves no real money.
2. Copy `.env.example` to `.env` and set `PAYSTACK_SECRET_KEY=sk_test_...`.
   **Keep `.env` out of git** (it is listed in `.gitignore`).
3. Run `node server.js` and open <http://localhost:8080/checkout.html>.
   Totals convert from the USD catalogue to **GHS** using `GHS_RATE` (default 12.04,
   the Bank of Ghana USD selling rate on 24 Dec 2026; change it in `.env` anytime),
   and the button reads **Pay securely with Paystack**.
4. Pay in test mode using either method:
   - **MTN MoMo:** select **Mobile Money** → **MTN** → enter Paystack's test
     number `055 123 498 7` → **Confirm**. No PIN or OTP is needed in test mode.
   - **Card:** `4084 0840 8408 4081`, CVV `408`, any future expiry.
5. Paystack returns to `thank-you.html?reference=...`; the page calls
   `/api/order` to verify the transaction status and exact amount on the server,
   then shows "Payment confirmed by Paystack ✓". Orders are stored in
   `orders.json` (git-ignored).

### Stripe-supported countries instead
Set `STRIPE_SECRET_KEY=sk_test_...` in `.env` and pay with test card
`4242 4242 4242 4242` (any future expiry, any CVC). Verification uses
`thank-you.html?session_id=...`.

### Optional webhooks
Set `PAYSTACK_WEBHOOK_SECRET` (`whsec_...`) or `STRIPE_WEBHOOK_SECRET` and point
the provider's webhook to `https://your-domain/api/webhook` to mark orders paid
server-side (`charge.success` / `checkout.session.completed`). Without a key,
checkout falls back to the built-in demo order flow so static hosting works.

> Secret keys must stay on a server — never put `sk_test_` or `sk_live_` in
> GitHub Pages files or in `products.js`.

## Publish

- **Static / GitHub Pages:** push the files; checkout runs in demo mode unless
  you also run `server.js` (or deploy it to a Node host) for Paystack/Stripe.
- **Netlify:** drag the folder onto <https://app.netlify.com/drop>.
- **Vercel:** `npx vercel .`
- **GitHub Pages:** push the files, enable Pages in repo settings.
- **Any host:** upload the folder — it is static HTML/CSS/JS.

## License

Single end product (personal or client). Do not resell or redistribute the
template source, and do not resell the demo photos or 3D models as standalone
assets — they are licensed as part of the end product only. Fonts are Google
Fonts (SIL OFL). Tailwind is loaded via CDN — use a compiled build for
production. `<model-viewer>` is BSD-3-Clause (Google) and is vendored locally.

Demo photography is from Unsplash under the [Unsplash
License](https://unsplash.com/license). The demo 3D headphone model is by
[vinish.dev](https://vinish.dev/free-3d-models/) under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); this template adds
material variants for the configurator. The four additional 3D models (camera,
air conditioner, SD card, keyboard) are original geometry created for this
template and carry the same single-end-product license. **CC BY requires
attribution** — keep the 3D model credit in `CREDITS.md` (or in your footer) if
you ship the demo model, or replace it with your own model. See `CREDITS.md`
for details.
