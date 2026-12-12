/**
 * NOVA storefront shared behaviour
 * - header + mega menu + mobile menu
 * - search overlay
 * - cart drawer (localStorage)
 * - accent skins, scroll reveal, newsletter
 */

(function () {
  'use strict';

  var data = window.NOVA_DATA || { categories: [], products: [] };
  var money = window.NOVA_MONEY || function (n) { return '$' + n; };
  var art = window.NOVA_ART || function () { return ''; };
  var photo = window.NOVA_PHOTO || { tag: function () { return ''; }, wire: function () {} };

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* -------------------- hydrate static art placeholders -------------------- */
  document.querySelectorAll('[data-art]').forEach(function (el) {
    el.innerHTML = art(el.getAttribute('data-art'));
  });

  /* -------------------- header scroll -------------------- */
  var header = document.querySelector('.site-header');
  function onScroll() {
    if (header) header.classList.toggle('scrolled', window.scrollY > 10);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* -------------------- mobile menu -------------------- */
  var menuToggle = document.getElementById('menuToggle');
  var mobileMenu = document.getElementById('mobileMenu');

  function setMenu(open) {
    if (!menuToggle || !mobileMenu) return;
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    mobileMenu.classList.toggle('open', open);
  }

  if (menuToggle && mobileMenu) {
    menuToggle.addEventListener('click', function () {
      setMenu(menuToggle.getAttribute('aria-expanded') !== 'true');
    });
    mobileMenu.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () { setMenu(false); });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') setMenu(false);
    });
    var resizeTimer;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        if (window.innerWidth >= 768) setMenu(false);
      }, 100);
    });
  }

  /* -------------------- mega menu -------------------- */
  var megaWrap = document.querySelector('.has-mega');
  var megaTrigger = document.getElementById('megaTrigger');
  var megaPanel = document.getElementById('megaMenu');
  var megaTimer = null;
  var megaPinned = false;

  function setMega(open) {
    if (!megaWrap || !megaTrigger || !megaPanel) return;
    megaWrap.classList.toggle('open', open);
    megaTrigger.setAttribute('aria-expanded', String(open));
    if (!open) megaPinned = false;
  }

  if (megaWrap && megaTrigger && megaPanel) {
    megaTrigger.addEventListener('click', function (e) {
      e.preventDefault();
      megaPinned = !megaPinned;
      setMega(megaPinned);
    });
    megaWrap.addEventListener('mouseenter', function () {
      clearTimeout(megaTimer);
      if (window.innerWidth >= 768) setMega(true);
    });
    megaWrap.addEventListener('mouseleave', function () {
      clearTimeout(megaTimer);
      if (megaPinned) return;
      megaTimer = setTimeout(function () { setMega(false); }, 180);
    });
    megaPanel.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () { setMega(false); });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') setMega(false);
    });
    document.addEventListener('click', function (e) {
      if (!megaWrap.contains(e.target)) setMega(false);
    });
    megaWrap.addEventListener('focusin', function () { setMega(true); });
    megaWrap.addEventListener('focusout', function (e) {
      if (!megaWrap.contains(e.relatedTarget)) setMega(false);
    });
  }

  /* -------------------- reveal -------------------- */
  var revealItems = document.querySelectorAll('.reveal');
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (reduceMotion) {
    revealItems.forEach(function (el) { el.classList.add('visible'); });
  } else if ('IntersectionObserver' in window) {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    revealItems.forEach(function (el) { observer.observe(el); });
  } else {
    revealItems.forEach(function (el) { el.classList.add('visible'); });
  }

  /* -------------------- accent skins -------------------- */
  var accentDots = document.querySelectorAll('.accent-dot[data-accent]');
  var rootEl = document.documentElement;

  function setAccent(name) {
    rootEl.setAttribute('data-accent', name || 'violet');
    accentDots.forEach(function (dot) {
      dot.classList.toggle('active', dot.getAttribute('data-accent') === name);
    });
    try { localStorage.setItem('nova-accent', name || 'violet'); } catch (err) {}
  }

  var storedAccent = 'violet';
  try { storedAccent = localStorage.getItem('nova-accent') || 'violet'; } catch (err) {}
  setAccent(storedAccent);

  accentDots.forEach(function (dot) {
    dot.addEventListener('click', function () { setAccent(dot.getAttribute('data-accent')); });
  });

  /* -------------------- toast -------------------- */
  if (!document.getElementById('siteToast')) {
    document.body.insertAdjacentHTML('beforeend', '<div class="site-toast" id="siteToast" role="status" aria-live="polite"></div>');
  }
  var toastEl = document.getElementById('siteToast');
  var toastTimer = null;

  function toast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 3200);
  }

  /* -------------------- cart -------------------- */
  var CART_KEY = 'nova-cart-v1';
  var cart = [];

  try {
    cart = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
    if (!Array.isArray(cart)) cart = [];
  } catch (err) { cart = []; }

  function productById(id) {
    for (var i = 0; i < data.products.length; i++) {
      if (data.products[i].id === id) return data.products[i];
    }
    return null;
  }

  function cartKey(item) {
    return item.id + '|' + (item.meta || '');
  }

  function cartCount() {
    return cart.reduce(function (sum, item) { return sum + (Number(item.qty) || 0); }, 0);
  }

  function cartSubtotal() {
    return cart.reduce(function (sum, item) { return sum + (Number(item.price) || 0) * (Number(item.qty) || 0); }, 0);
  }

  function saveCart() {
    try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (err) {}
    renderCart();
    document.dispatchEvent(new CustomEvent('nova:cartchange'));
  }

  if (!document.getElementById('cartLayer')) {
    document.body.insertAdjacentHTML('beforeend',
      '<div id="cartLayer" class="cart-layer">' +
        '<div class="cart-overlay" id="cartOverlay"></div>' +
        '<aside class="cart-drawer" id="cartDrawer" role="dialog" aria-modal="true" aria-label="Shopping cart" aria-hidden="true">' +
          '<div class="cart-head">' +
            '<div><span class="cart-kicker">Your selection</span><h2>Cart <span id="cartHeadCount">(0)</span></h2></div>' +
            '<button class="cart-close" id="cartClose" aria-label="Close cart">' +
              '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 6l12 12M18 6 6 18"/></svg>' +
            '</button>' +
          '</div>' +
          '<div class="cart-items" id="cartItems"></div>' +
          '<div class="cart-foot">' +
            '<div class="cart-subtotal"><span>Subtotal</span><strong id="cartSubtotal">$0</strong></div>' +
            '<p class="cart-note">Taxes and shipping calculated at checkout. Free shipping over $75.</p>' +
            '<button class="btn-dark btn-cart" id="checkoutBtn">Checkout <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button>' +
            '<button class="cart-continue" id="cartContinue">Continue shopping</button>' +
          '</div>' +
        '</aside>' +
      '</div>');
  }

  var cartLayer = document.getElementById('cartLayer');
  var cartDrawer = document.getElementById('cartDrawer');
  var cartItemsEl = document.getElementById('cartItems');
  var cartSubtotalEl = document.getElementById('cartSubtotal');
  var cartHeadCount = document.getElementById('cartHeadCount');

  function openCart() {
    if (!cartLayer) return;
    cartLayer.classList.add('open');
    cartDrawer.setAttribute('aria-hidden', 'false');
    document.body.classList.add('cart-open');
    var closeBtn = document.getElementById('cartClose');
    if (closeBtn) closeBtn.focus();
  }

  function closeCart() {
    if (!cartLayer) return;
    cartLayer.classList.remove('open');
    cartDrawer.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('cart-open');
  }

  function renderCart() {
    var count = cartCount();
    document.querySelectorAll('[data-cart-count]').forEach(function (el) {
      el.textContent = String(count);
      el.setAttribute('data-count', String(count));
      el.classList.toggle('is-empty', count === 0);
    });
    if (cartHeadCount) cartHeadCount.textContent = '(' + count + ')';
    if (cartSubtotalEl) cartSubtotalEl.textContent = money(cartSubtotal());

    if (!cartItemsEl) return;

    if (!cart.length) {
      cartItemsEl.innerHTML =
        '<div class="cart-empty">' +
          '<span class="cart-empty-icon">' + art('sling') + '</span>' +
          '<h3>Your cart is empty</h3>' +
          '<p>Start with the collection — every order ships free over $75.</p>' +
          '<a href="category.html?cat=all" class="btn-ghost btn-sm">Shop all products</a>' +
        '</div>';
      return;
    }

    cartItemsEl.innerHTML = cart.map(function (item) {
      var key = cartKey(item);
      var match = productById(item.id);
      var thumb = item.image || (match && match.image) || '';
      return '<article class="cart-item">' +
        '<span class="cart-item-art art-' + esc(item.category || 'audio') + '">' + photo.tag({ image: thumb }) + art(item.art) + '</span>' +
        '<div class="cart-item-info">' +
          '<div class="cart-item-top"><strong>' + esc(item.name) + '</strong><span>' + money(item.price * item.qty) + '</span></div>' +
          (item.meta ? '<small class="cart-item-meta">' + esc(item.meta) + '</small>' : '') +
          '<div class="cart-item-controls">' +
            '<button data-cart-minus="' + esc(key) + '" aria-label="Decrease quantity">−</button>' +
            '<span>' + item.qty + '</span>' +
            '<button data-cart-plus="' + esc(key) + '" aria-label="Increase quantity">+</button>' +
            '<button class="cart-remove" data-cart-remove="' + esc(key) + '">Remove</button>' +
          '</div>' +
        '</div>' +
      '</article>';
    }).join('');
    photo.wire(cartItemsEl);
  }

  function addItem(item, qty, opts) {
    qty = Math.max(1, Number(qty) || 1);
    var key = cartKey(item);
    var existing = null;
    for (var i = 0; i < cart.length; i++) {
      if (cartKey(cart[i]) === key) { existing = cart[i]; break; }
    }
    if (existing) {
      existing.qty = (Number(existing.qty) || 0) + qty;
    } else {
      cart.push({
        id: item.id,
        name: item.name,
        price: Number(item.price) || 0,
        art: item.art || 'headphones',
        image: item.image || '',
        category: item.category || 'audio',
        meta: item.meta || '',
        qty: qty
      });
    }
    saveCart();
    if (!opts || !opts.silent) toast(item.name + ' added to cart');
  }

  function changeQty(key, delta) {
    for (var i = 0; i < cart.length; i++) {
      if (cartKey(cart[i]) === key) {
        cart[i].qty = (Number(cart[i].qty) || 0) + delta;
        if (cart[i].qty <= 0) cart.splice(i, 1);
        saveCart();
        return;
      }
    }
  }

  function removeItem(key) {
    cart = cart.filter(function (item) { return cartKey(item) !== key; });
    saveCart();
  }

  var cartToggle = document.getElementById('cartToggle');
  if (cartToggle) cartToggle.addEventListener('click', openCart);
  var cartClose = document.getElementById('cartClose');
  if (cartClose) cartClose.addEventListener('click', closeCart);
  var cartOverlay = document.getElementById('cartOverlay');
  if (cartOverlay) cartOverlay.addEventListener('click', closeCart);
  var cartContinue = document.getElementById('cartContinue');
  if (cartContinue) cartContinue.addEventListener('click', closeCart);
  var checkoutBtn = document.getElementById('checkoutBtn');
  if (checkoutBtn) {
    checkoutBtn.addEventListener('click', function () {
      if (!cart.length) {
        toast('Your cart is empty — add something first.');
        return;
      }
      closeCart();
      window.location.href = 'checkout.html';
    });
  }

  if (cartItemsEl) {
    cartItemsEl.addEventListener('click', function (e) {
      var plus = e.target.closest('[data-cart-plus]');
      var minus = e.target.closest('[data-cart-minus]');
      var remove = e.target.closest('[data-cart-remove]');
      if (plus) changeQty(plus.getAttribute('data-cart-plus'), 1);
      if (minus) changeQty(minus.getAttribute('data-cart-minus'), -1);
      if (remove) removeItem(remove.getAttribute('data-cart-remove'));
    });
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeCart();
  });

  /* add-to-cart buttons (product cards + detail page) */
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-add-to-cart]');
    if (!btn) return;
    var product = productById(btn.getAttribute('data-add-to-cart'));
    if (!product) return;
    var qtyEl = document.getElementById('qtyInput');
    var qty = qtyEl ? parseInt(qtyEl.value, 10) || 1 : 1;
    var metaEl = document.getElementById('cartMeta');
    addItem({
      id: product.id,
      name: product.name,
      price: product.price,
      art: product.art,
      image: product.image,
      category: product.category,
      meta: (btn.getAttribute('data-meta') || (metaEl ? metaEl.value : '') || '')
    }, qty);
    btn.classList.add('added');
    setTimeout(function () { btn.classList.remove('added'); }, 1200);
  });

  /* open the drawer from any "view cart" link */
  document.addEventListener('click', function (e) {
    var opener = e.target.closest('[data-open-cart]');
    if (!opener) return;
    e.preventDefault();
    openCart();
  });

  /* expose for the configurator and checkout */
  window.NOVAStore = {
    addItem: addItem,
    openCart: openCart,
    closeCart: closeCart,
    toast: toast,
    count: cartCount,
    items: function () {
      return cart.map(function (item) {
        return {
          id: item.id,
          name: item.name,
          price: Number(item.price) || 0,
          art: item.art || 'headphones',
          image: item.image || '',
          category: item.category || 'audio',
          meta: item.meta || '',
          qty: Number(item.qty) || 0,
          key: cartKey(item)
        };
      });
    },
    subtotal: cartSubtotal,
    changeQty: changeQty,
    remove: removeItem,
    clear: function () {
      cart = [];
      saveCart();
    }
  };

  renderCart();

  /* -------------------- search -------------------- */
  if (!document.getElementById('searchOverlay')) {
    document.body.insertAdjacentHTML('beforeend',
      '<div class="search-overlay" id="searchOverlay" aria-hidden="true">' +
        '<div class="search-panel" role="dialog" aria-modal="true" aria-label="Search products">' +
          '<div class="search-head">' +
            '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
            '<input id="searchInput" class="search-input" type="search" placeholder="Search products, categories…" autocomplete="off" spellcheck="false" />' +
            '<button class="search-close" id="searchClose">Esc</button>' +
          '</div>' +
          '<div class="search-results" id="searchResults"></div>' +
          '<div class="search-foot"><span>Press Enter to see all results</span><span>Esc to close</span></div>' +
        '</div>' +
      '</div>');
  }

  var searchOverlay = document.getElementById('searchOverlay');
  var searchInput = document.getElementById('searchInput');
  var searchResults = document.getElementById('searchResults');
  var searchToggle = document.getElementById('searchToggle');
  var searchClose = document.getElementById('searchClose');

  function categoryName(id) {
    for (var i = 0; i < data.categories.length; i++) {
      if (data.categories[i].id === id) return data.categories[i].name;
    }
    return '';
  }

  function renderSearch(query) {
    if (!searchResults) return;
    var q = (query || '').trim().toLowerCase();
    var results = data.products.filter(function (p) {
      if (!q) return p.featured;
      var haystack = (p.name + ' ' + p.subcategory + ' ' + p.category + ' ' + (p.blurb || '') + ' ' + categoryName(p.category)).toLowerCase();
      return haystack.indexOf(q) !== -1;
    }).slice(0, 8);

    if (!results.length) {
      searchResults.innerHTML = '<p class="search-empty">No products found for “' + esc(query) + '”. Try “SD card”, “keyboard”, or “charger”.</p>';
      return;
    }

    var label = q ? results.length + ' result' + (results.length === 1 ? '' : 's') : 'Popular right now';
    searchResults.innerHTML = '<p class="search-label">' + label + '</p>' + results.map(function (p) {
      return '<a class="search-result" href="product.html?id=' + encodeURIComponent(p.id) + '">' +
        '<span class="search-result-art art-' + esc(p.category) + '">' + photo.tag(p) + art(p.art) + '</span>' +
        '<span class="search-result-info"><strong>' + esc(p.name) + '</strong><small>' + esc(categoryName(p.category)) + ' · ' + esc(p.subcategory) + '</small></span>' +
        '<span class="search-result-price">' + money(p.price) + '</span>' +
      '</a>';
    }).join('');
    photo.wire(searchResults);
  }

  function openSearch() {
    if (!searchOverlay) return;
    searchOverlay.classList.add('open');
    searchOverlay.setAttribute('aria-hidden', 'false');
    if (searchToggle) searchToggle.setAttribute('aria-expanded', 'true');
    renderSearch(searchInput ? searchInput.value : '');
    setTimeout(function () { if (searchInput) searchInput.focus(); }, 40);
  }

  function closeSearch() {
    if (!searchOverlay) return;
    searchOverlay.classList.remove('open');
    searchOverlay.setAttribute('aria-hidden', 'true');
    if (searchToggle) searchToggle.setAttribute('aria-expanded', 'false');
  }

  if (searchToggle) searchToggle.addEventListener('click', openSearch);
  if (searchClose) searchClose.addEventListener('click', closeSearch);

  document.addEventListener('keydown', function (e) {
    var tag = (document.activeElement && document.activeElement.tagName) || '';
    if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(tag) && searchOverlay && !searchOverlay.classList.contains('open')) {
      e.preventDefault();
      openSearch();
    }
  });
  if (searchOverlay) {
    searchOverlay.addEventListener('click', function (e) {
      if (e.target === searchOverlay) closeSearch();
    });
  }
  if (searchInput) {
    searchInput.addEventListener('input', function () { renderSearch(searchInput.value); });
    searchInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        var q = searchInput.value.trim();
        if (q) window.location.href = 'category.html?cat=all&q=' + encodeURIComponent(q);
      }
    });
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeSearch();
  });

  /* -------------------- newsletter / contact -------------------- */
  document.querySelectorAll('.newsletter-form').forEach(function (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var input = form.querySelector('input[type="email"]');
      var email = input ? input.value.trim() : '';
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        toast('Enter a valid email address.');
        if (input) input.focus();
        return;
      }
      form.reset();
      toast('You’re on the list — first access, no noise.');
    });
  });

  document.querySelectorAll('.contact-form').forEach(function (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (form.checkValidity && !form.checkValidity()) {
        if (form.reportValidity) form.reportValidity();
        return;
      }
      var emailInput = form.querySelector('input[type="email"]');
      var email = emailInput ? emailInput.value.trim() : '';
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        toast('Enter a valid email address.');
        if (emailInput) emailInput.focus();
        return;
      }
      form.reset();
      toast('Message sent — we’ll reply within one business day.');
    });
  });

  /* -------------------- smooth anchor fallback -------------------- */
  document.querySelectorAll('a[href^="#"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var id = a.getAttribute('href');
      if (!id || id === '#') return;
      var target = document.querySelector(id);
      if (!target) return;
      if (!('scrollBehavior' in document.documentElement.style)) {
        e.preventDefault();
        var top = target.getBoundingClientRect().top + window.scrollY - 120;
        window.scrollTo(0, top);
      }
    });
  });
})();
