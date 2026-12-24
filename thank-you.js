/**
 * NOVA order confirmation
 * - demo mode: reads the order written by checkout.js from sessionStorage
 * - Stripe mode: verifies ?session_id=... with /api/order and shows payment status
 */

(function () {
  'use strict';

  var money = window.NOVA_MONEY || function (n) { return '$' + Number(n || 0); };
  var art = window.NOVA_ART || function () { return ''; };
  var photo = window.NOVA_PHOTO || { tag: function () { return ''; }, wire: function () {} };

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  var params = new URLSearchParams(window.location.search);
  var sessionId = params.get('session_id') || '';
  var order = null;
  try {
    order = JSON.parse(sessionStorage.getItem('nova-last-order') || 'null');
  } catch (err) {
    order = null;
  }

  var statusEl = document.getElementById('orderStatus');
  if (sessionId && statusEl) statusEl.textContent = 'Verifying your payment…';

  var footnote = document.getElementById('orderFootnote');

  function renderOrder(data, badge) {
    if (!data) return;
    if (footnote) {
      footnote.textContent = data.paymentStatus === 'paid'
        ? 'Payment confirmed by Stripe. A receipt is sent by Stripe to your email address.'
        : 'Demo order. No payment was taken and no email was sent.';
    }
    var number = data.number || params.get('order') || 'Pending';
    var numberEl = document.getElementById('orderNumber');
    if (numberEl) numberEl.textContent = number;
    if (statusEl) statusEl.textContent = badge || '';

    var emailEl = document.getElementById('orderEmail');
    if (emailEl) emailEl.textContent = (data.email || 'your inbox');

    var details = document.getElementById('orderDetails');
    if (details) details.hidden = false;

    var itemsEl = document.getElementById('orderItems');
    if (itemsEl && Array.isArray(data.items)) {
      itemsEl.innerHTML = data.items.map(function (item) {
        return '<article class="summary-item">' +
          '<span class="summary-thumb">' + photo.tag({ image: item.image }) + art(item.art) + '</span>' +
          '<div>' +
            '<div class="summary-name">' + esc(item.name) + '</div>' +
            (item.meta ? '<div class="summary-meta">' + esc(item.meta) + '</div>' : '') +
            '<div class="summary-meta">Qty ' + (Number(item.qty) || 0) + '</div>' +
          '</div>' +
          '<span class="summary-price">' + money((Number(item.price) || 0) * (Number(item.qty) || 0)) + '</span>' +
        '</article>';
      }).join('');
      photo.wire(itemsEl);
    }

    var subtotalEl = document.getElementById('orderSubtotal');
    var shippingEl = document.getElementById('orderShipping');
    var totalEl = document.getElementById('orderTotal');
    if (subtotalEl) subtotalEl.textContent = money(data.subtotal);
    if (shippingEl) shippingEl.textContent = data.shipping === 0 ? 'Free' : money(data.shipping);
    if (totalEl) totalEl.textContent = money(data.total);

    var shipEl = document.getElementById('orderShipTo');
    if (shipEl) {
      var lines = [
        [data.firstName, data.lastName].filter(Boolean).join(' '),
        data.address,
        data.address2,
        [data.city, data.region].filter(Boolean).join(', ') + (data.postcode ? ' ' + data.postcode : ''),
        data.country
      ].filter(Boolean);
      shipEl.innerHTML = lines.length ? lines.map(esc).join('<br />') : esc(data.addressLine || 'See Stripe receipt for delivery details.');
    }
  }

  renderOrder(order, sessionId ? '' : 'Demo order — no payment was taken.');

  if (sessionId && /^https?:$/.test(window.location.protocol)) {
    fetch('/api/order?session_id=' + encodeURIComponent(sessionId), { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (!data || !data.order) throw new Error('Order not found');
        renderOrder(data.order, data.paid ? 'Payment confirmed by Stripe ✓' : 'Payment pending — check Stripe for status.');
        if (data.paid && window.NOVAStore) window.NOVAStore.clear();
      })
      .catch(function (err) {
        if (statusEl) statusEl.textContent = 'Could not verify payment automatically. Check your Stripe receipt.';
        console.warn('Order verification failed:', err);
      });
  }
})();
