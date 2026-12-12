/**
 * NOVA order confirmation
 * Reads the demo order written by checkout.js from sessionStorage.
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
  var order = null;
  try {
    order = JSON.parse(sessionStorage.getItem('nova-last-order') || 'null');
  } catch (err) {
    order = null;
  }

  var number = (order && order.number) || params.get('order');
  var numberEl = document.getElementById('orderNumber');
  if (numberEl) numberEl.textContent = number || 'Pending';

  var emailEl = document.getElementById('orderEmail');
  if (emailEl) {
    if (order && order.email) {
      emailEl.textContent = order.email;
    } else {
      emailEl.textContent = 'your inbox';
    }
  }

  var details = document.getElementById('orderDetails');
  if (!order) {
    if (details) details.hidden = true;
    return;
  }

  var itemsEl = document.getElementById('orderItems');
  if (itemsEl) {
    itemsEl.innerHTML = order.items.map(function (item) {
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
  if (subtotalEl) subtotalEl.textContent = money(order.subtotal);
  if (shippingEl) shippingEl.textContent = order.shipping === 0 ? 'Free' : money(order.shipping);
  if (totalEl) totalEl.textContent = money(order.total);

  var shipEl = document.getElementById('orderShipTo');
  if (shipEl) {
    var lines = [
      order.firstName + ' ' + order.lastName,
      order.address,
      order.address2,
      order.city + (order.region ? ', ' + order.region : '') + ' ' + order.postcode,
      order.country
    ].filter(Boolean);
    shipEl.innerHTML = lines.map(esc).join('<br />');
  }
})();
