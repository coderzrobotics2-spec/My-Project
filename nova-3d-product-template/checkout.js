/**
 * NOVA demo checkout
 * - renders the cart summary with quantity controls
 * - validates the order form
 * - stores a demo order and hands off to thank-you.html
 *
 * Replace the submit handler with Stripe Checkout, Shopify, Lemon Squeezy
 * or Snipcart when you connect real payments.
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
      '<span class="summary-price">' + money((Number(item.price) || 0) * (Number(item.qty) || 0)) + '</span>' +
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
    if (subtotalEl) subtotalEl.textContent = money(t.subtotal);
    if (shippingEl) shippingEl.textContent = t.shipping === 0 ? 'Free' : money(t.shipping);
    if (totalEl) totalEl.textContent = money(t.total);
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = 'Place demo order — ' + money(t.total);
    }
    if (shippingNote) {
      shippingNote.textContent = t.shipping === 0
        ? 'Free shipping unlocked.'
        : 'Add ' + money(FREE_SHIPPING - t.subtotal) + ' more for free shipping.';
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

  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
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

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Placing order…';
      }

      try {
        sessionStorage.setItem('nova-last-order', JSON.stringify(order));
      } catch (err) {}

      store.clear();
      window.location.href = 'thank-you.html?order=' + encodeURIComponent(order.number);
    });
  }

  render();
})();
