/**
 * NOVA checkout
 * - renders the cart summary with quantity controls
 * - validates the order form
 * - when the local server has a Paystack or Stripe test/live key, redirects to
 *   that provider's hosted checkout (Paystack for Ghana, Stripe elsewhere)
 * - otherwise falls back to the built-in demo order flow (works on GitHub Pages)
 */

(function () {
  'use strict';

  var store = window.NOVAStore;
  var money = window.NOVA_MONEY || function (n) { return '$' + Number(n || 0); };
  var art = window.NOVA_ART || function () { return ''; };
  var photo = window.NOVA_PHOTO || { tag: function () { return ''; }, wire: function () {} };

  var form = document.getElementById('checkoutForm');
  var main = document.getElementById('checkoutMain');
  var empty = document.getElementById('checkoutEmpty');
  var loading = document.getElementById('checkoutLoading');
  var itemsEl = document.getElementById('checkoutItems');
  var subtotalEl = document.getElementById('summarySubtotal');
  var shippingEl = document.getElementById('summaryShipping');
  var totalEl = document.getElementById('summaryTotal');
  var submitBtn = document.getElementById('placeOrderBtn');
  var shippingNote = document.getElementById('shippingNote');

  var FREE_SHIPPING = 75;
  var FLAT_SHIPPING = 8;
  var provider = 'demo';   // 'paystack' | 'stripe' | 'demo'
  var payMode = 'test';
  var ghsRate = 12.04;

  function fmt(usd) {
    var n = Number(usd) || 0;
    return provider === 'paystack'
      ? '₵' + (n * ghsRate).toFixed(2)
      : money(n);
  }

  var errorEl = document.createElement('p');
  errorEl.id = 'checkoutError';
  errorEl.className = 'checkout-error';
  errorEl.hidden = true;
  if (submitBtn && submitBtn.parentNode) submitBtn.parentNode.insertBefore(errorEl, submitBtn);

  function showError(msg) {
    errorEl.textContent = msg || '';
    errorEl.hidden = !msg;
  }
  function setBusy(busy, label) {
    if (!submitBtn) return;
    submitBtn.disabled = busy || !(store && store.items().length);
    submitBtn.textContent = label || (busy ? 'Processing…' : '');
  }

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function totals() {
    var items = store ? store.items() : [];
    var subtotal = items.reduce(function (sum, item) {
      return sum + (Number(item.price) || 0) * (Number(item.qty) || 0);
    }, 0);
    var shipping = items.length ? (subtotal >= FREE_SHIPPING ? 0 : FLAT_SHIPPING) : 0;
    return { items: items, subtotal: subtotal, shipping: shipping, total: subtotal + shipping };
  }

  function itemRow(item) {
    return '<article class="summary-item">' +
      '<span class="summary-thumb">' + photo.tag({ image: item.image }) + art(item.art) + '</span>' +
      '<div>' +
        '<div class="summary-name">' + esc(item.name) + '</div>' +
        (item.meta ? '<div class="summary-meta">' + esc(item.meta) + '</div>' : '') +
        '<div class="summary-qty">' +
          '<button type="button" data-co-minus="' + esc(item.key) + '" aria-label="Decrease quantity">−</button>' +
          '<span>' + (Number(item.qty) || 0) + '</span>' +
          '<button type="button" data-co-plus="' + esc(item.key) + '" aria-label="Increase quantity">+</button>' +
          '<button type="button" class="cart-remove" data-co-remove="' + esc(item.key) + '">Remove</button>' +
        '</div>' +
      '</div>' +
      '<span class="summary-price">' + fmt((Number(item.price) || 0) * (Number(item.qty) || 0)) + '</span>' +
    '</article>';
  }

  function render() {
    if (!store) return;
    if (loading) {
      if (loading.parentNode) loading.parentNode.removeChild(loading);
      loading = null;
    }
    var t = totals();
    var hasItems = t.items.length > 0;

    if (main) main.hidden = !hasItems;
    if (empty) empty.hidden = hasItems;

    if (!hasItems) {
      if (submitBtn) submitBtn.disabled = true;
      return;
    }

    if (itemsEl) {
      itemsEl.innerHTML = t.items.map(itemRow).join('');
      photo.wire(itemsEl);
    }
    if (subtotalEl) subtotalEl.textContent = fmt(t.subtotal);
    if (shippingEl) shippingEl.textContent = t.shipping === 0 ? 'Free' : fmt(t.shipping);
    if (totalEl) totalEl.textContent = fmt(t.total);
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = provider === 'demo'
        ? 'Place demo order — ' + fmt(t.total)
        : 'Pay securely with ' + (provider === 'paystack' ? 'Paystack' : 'Stripe') + ' — ' + fmt(t.total);
    }
    if (shippingNote) {
      shippingNote.textContent = t.shipping === 0
        ? 'Free shipping unlocked.'
        : 'Add ' + fmt(FREE_SHIPPING - t.subtotal) + ' more for free shipping.';
    }
  }

  if (itemsEl) {
    itemsEl.addEventListener('click', function (e) {
      var plus = e.target.closest('[data-co-plus]');
      var minus = e.target.closest('[data-co-minus]');
      var remove = e.target.closest('[data-co-remove]');
      if (plus) store.changeQty(plus.getAttribute('data-co-plus'), 1);
      if (minus) store.changeQty(minus.getAttribute('data-co-minus'), -1);
      if (remove) store.remove(remove.getAttribute('data-co-remove'));
    });
  }

  document.addEventListener('nova:cartchange', render);

  function orderNumber() {
    var stamp = Date.now().toString(36).toUpperCase().slice(-5);
    var rand = Math.floor(Math.random() * 36 * 36).toString(36).toUpperCase().padStart(2, '0');
    return 'NV-' + stamp + rand;
  }

  function applyPaymentUI() {
    var payTitle = document.querySelector('.pay-box strong');
    var payText = document.querySelector('.pay-box p');
    var note = document.querySelector('.secure-note');
    var payNote = document.getElementById('paymentNote');
    var modeLabel = payMode === 'test' ? ' (test mode)' : '';
    if (provider === 'paystack') {
      if (payNote) payNote.textContent = 'Prices shown in GHS (converted at ' + ghsRate + ' GHS/USD). Card details are entered on Paystack’s secure hosted page.';
      if (payTitle) payTitle.textContent = 'Secure checkout powered by Paystack' + modeLabel;
      if (payText) payText.textContent = 'Pay with MTN MoMo, Telecel Cash, AirtelTigo, card or bank transfer. No card data is stored here. In test mode use card 4084 0840 8408 4081, CVV 408, any future expiry.';
      if (note) note.textContent = 'Payments are processed securely by Paystack. Your cart is kept until payment is confirmed.';
    } else if (provider === 'stripe') {
      if (payNote) payNote.textContent = 'Card details are entered on Stripe’s secure hosted page — never stored here.';
      if (payTitle) payTitle.textContent = 'Secure checkout powered by Stripe' + modeLabel;
      if (payText) payText.textContent = 'You will be redirected to Stripe to enter your card details. No card data is stored on this site. In test mode use card 4242 4242 4242 4242, any future expiry and any CVC.';
      if (note) note.textContent = 'Payments are processed securely by Stripe. Your cart is kept until payment is confirmed.';
    } else {
      if (payNote) payNote.textContent = 'Stripe or Paystack Checkout when enabled by the local server; otherwise a demo order.';
      if (payTitle) payTitle.textContent = 'Secure payment at launch';
      if (payText) payText.textContent = 'Run the included local server with a Paystack test key (Ghana) or Stripe test key to take real (test) payments. In this static demo, placing the order simulates a successful payment so you can test the full flow.';
      if (note) note.textContent = 'Demo order — no payment will be taken.';
    }
    render();
  }

  async function detectPayment() {
    if (!/^https?:$/.test(window.location.protocol)) return;
    try {
      var res = await fetch('/api/config', { cache: 'no-store' });
      if (!res.ok) return;
      var cfg = await res.json();
      provider = cfg.provider || 'demo';
      payMode = cfg.mode || 'test';
      ghsRate = Number(cfg.ghsRate) || 12.04;
    } catch (e) {
      provider = 'demo'; // static hosting (e.g. GitHub Pages)
    }
    applyPaymentUI();
  }

  async function startHostedCheckout(order) {
    var name = provider === 'paystack' ? 'Paystack' : 'Stripe';
    setBusy(true, 'Connecting to ' + name + '…');
    try {
      var res = await fetch('/api/create-checkout-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(order)
      });
      var data = await res.json().catch(function () { return {}; });
      if (!res.ok || !data.url) throw new Error(data.error || 'Could not start ' + name + ' Checkout.');
      try { sessionStorage.setItem('nova-last-order', JSON.stringify(order)); } catch (e) {}
      window.location.href = data.url;
    } catch (err) {
      showError(err.message || name + ' Checkout failed. Please try again.');
      setBusy(false);
    }
  }

  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      showError('');
      var t = totals();
      if (!t.items.length) return;

      if (!form.checkValidity()) {
        if (form.reportValidity) form.reportValidity();
        return;
      }

      var field = function (id) {
        var el = document.getElementById(id);
        return el ? el.value.trim() : '';
      };

      var order = {
        number: orderNumber(),
        date: new Date().toISOString(),
        email: field('coEmail'),
        phone: field('coPhone'),
        firstName: field('coFirstName'),
        lastName: field('coLastName'),
        address: field('coAddress'),
        address2: field('coAddress2'),
        city: field('coCity'),
        region: field('coRegion'),
        postcode: field('coPostcode'),
        country: field('coCountry'),
        note: field('coNote'),
        items: t.items,
        subtotal: t.subtotal,
        shipping: t.shipping,
        total: t.total
      };

      if (provider === 'paystack' || provider === 'stripe') {
        startHostedCheckout(order);
        return;
      }

      // Demo fallback (static hosting / no Stripe key configured)
      setBusy(true, 'Placing order…');
      try {
        sessionStorage.setItem('nova-last-order', JSON.stringify(order));
      } catch (err) {}

      store.clear();
      window.location.href = 'thank-you.html?order=' + encodeURIComponent(order.number);
    });
  }

  var params = new URLSearchParams(window.location.search);
  if (params.get('canceled') === '1') {
    showError('Payment was canceled — your cart is still here. Try again whenever you are ready.');
  }

  render();
  detectPayment();
})();
