/**
 * NOVA storefront page renderer
 * Renders the featured grid, category listing and product detail pages
 * from products.js. Everything is progressive: the chrome (header, cart,
 * search) comes from site.js, the 3D viewer from app.js.
 */

(function () {
  'use strict';

  var data = window.NOVA_DATA || { categories: [], products: [] };
  var money = window.NOVA_MONEY || function (n) { return '$' + Number(n || 0); };
  var art = window.NOVA_ART || function () { return ''; };
  var photo = window.NOVA_PHOTO || { tag: function () { return ''; }, wire: function () {} };

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function categoryById(id) {
    for (var i = 0; i < data.categories.length; i++) {
      if (data.categories[i].id === id) return data.categories[i];
    }
    return null;
  }

  function reviewCount(n) {
    n = Number(n) || 0;
    if (n >= 1000) {
      var k = n / 1000;
      return (k >= 10 ? Math.round(k) : k.toFixed(1).replace(/\.0$/, '')) + 'k reviews';
    }
    return n + ' reviews';
  }

  function rating(p) {
    return (Number(p.rating) || 0).toFixed(1);
  }

  function comparePrice(p) {
    if (p.compareAt && p.compareAt > p.price) {
      return '<s class="price-was">' + money(p.compareAt) + '</s>';
    }
    return '';
  }

  function productCard(p) {
    var cat = categoryById(p.category);
    var url = 'product.html?id=' + encodeURIComponent(p.id);
    return '<article class="product-card">' +
      '<a class="product-art art-' + esc(p.category) + '" href="' + url + '" aria-label="View ' + esc(p.name) + '">' +
        (p.badge ? '<span class="product-badge">' + esc(p.badge) + '</span>' : '') +
        photo.tag(p) +
        '<span class="product-art-svg">' + art(p.art) + '</span>' +
      '</a>' +
      '<div class="product-info">' +
        '<span class="product-cat">' + esc(cat ? cat.name : p.subcategory) + '</span>' +
        '<a class="product-name" href="' + url + '">' + esc(p.name) + '</a>' +
        '<div class="product-rating"><span class="stars" aria-hidden="true">★★★★★</span><span>' + rating(p) + ' · ' + reviewCount(p.reviews) + '</span></div>' +
        '<div class="product-bottom">' +
          '<span class="product-price">' + money(p.price) + comparePrice(p) + '</span>' +
          '<button class="quick-add" data-add-to-cart="' + esc(p.id) + '" aria-label="Add ' + esc(p.name) + ' to cart" title="Add to cart">' +
            '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>' +
          '</button>' +
        '</div>' +
      '</div>' +
    '</article>';
  }

  function fillCounts() {
    document.querySelectorAll('[data-cat-count]').forEach(function (el) {
      var id = el.getAttribute('data-cat-count');
      var n = data.products.filter(function (p) { return p.category === id; }).length;
      el.textContent = n + (n === 1 ? ' product' : ' products');
    });
  }

  /* -------------------- homepage: featured rail -------------------- */
  var featuredGrid = document.getElementById('featuredGrid');
  if (featuredGrid) {
    var shortlist = [];
    var categories = data.categories || [];

    function categoryPicks(id) {
      return data.products.filter(function (p) { return p.category === id; })
        .sort(function (a, b) { return (b.featured ? 1 : 0) - (a.featured ? 1 : 0); });
    }

    /* one object per category first, then a second pass — a true mixed edit */
    [0, 1].forEach(function (pick) {
      categories.forEach(function (cat) {
        var item = categoryPicks(cat.id)[pick];
        if (item && shortlist.indexOf(item) === -1) shortlist.push(item);
      });
    });

    if (!shortlist.length) shortlist = data.products.slice(0, 8);

    featuredGrid.innerHTML = shortlist.map(productCard).join('');
    photo.wire(featuredGrid);
    initRail(featuredGrid);
  }

  function initRail(rail) {
    var shell = rail.parentNode;
    if (!shell) return;
    var prev = shell.querySelector('[data-rail-prev]');
    var next = shell.querySelector('[data-rail-next]');
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function gapSize() {
      var styles = window.getComputedStyle(rail);
      return parseFloat(styles.columnGap || styles.gap) || 18;
    }

    function stepSize() {
      var card = rail.querySelector('.product-card');
      if (!card) return rail.clientWidth;
      var gap = gapSize();
      var width = card.getBoundingClientRect().width;
      var perView = Math.max(1, Math.round((rail.clientWidth + gap) / (width + gap)));
      return Math.round(perView * (width + gap));
    }

    function sync() {
      var max = rail.scrollWidth - rail.clientWidth;
      if (prev) prev.disabled = rail.scrollLeft <= 2;
      if (next) next.disabled = max <= 2 || rail.scrollLeft >= max - 2;
    }

    function slide(dir) {
      rail.scrollBy({ left: dir * stepSize(), behavior: reduce ? 'auto' : 'smooth' });
    }

    if (prev) prev.addEventListener('click', function () { slide(-1); });
    if (next) next.addEventListener('click', function () { slide(1); });
    rail.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', sync);

    rail.addEventListener('keydown', function (e) {
      if (e.target !== rail && e.target.closest && e.target.closest('a, button')) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); slide(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); slide(-1); }
      else if (e.key === 'Home') { e.preventDefault(); rail.scrollTo({ left: 0, behavior: reduce ? 'auto' : 'smooth' }); }
      else if (e.key === 'End') { e.preventDefault(); rail.scrollTo({ left: rail.scrollWidth, behavior: reduce ? 'auto' : 'smooth' }); }
    });

    sync();
  }

  fillCounts();

  /* -------------------- category page -------------------- */
  var categoryPage = document.querySelector('[data-page="category"]');
  if (categoryPage) initCategory();

  function initCategory() {
    var params = new URLSearchParams(window.location.search);
    var state = {
      cat: params.get('cat') || 'all',
      q: (params.get('q') || '').trim(),
      sub: params.get('sub') || 'all',
      sort: params.get('sort') || 'featured'
    };

    if (state.cat !== 'all' && !categoryById(state.cat)) state.cat = 'all';

    var titleEl = document.getElementById('shopTitle');
    var descEl = document.getElementById('shopDesc');
    var countEl = document.getElementById('shopCount');
    var gridEl = document.getElementById('shopGrid');
    var emptyEl = document.getElementById('shopEmpty');
    var emptyText = document.getElementById('shopEmptyText');
    var chipsEl = document.getElementById('shopChips');
    var sortEl = document.getElementById('sortSelect');
    var crumbEl = document.getElementById('crumbCurrent');
    var metaDesc = document.querySelector('meta[name="description"]');

    if (!gridEl) return;
    if (sortEl) sortEl.value = state.sort;

    var cat = state.cat === 'all' ? null : categoryById(state.cat);
    var base = data.products.filter(function (p) {
      return state.cat === 'all' || p.category === state.cat;
    });

    var subs = ['all'];
    base.forEach(function (p) {
      if (subs.indexOf(p.subcategory) === -1) subs.push(p.subcategory);
    });

    function commit() {
      var url = new URL(window.location.href);
      if (state.cat === 'all') url.searchParams.delete('cat'); else url.searchParams.set('cat', state.cat);
      if (state.q) url.searchParams.set('q', state.q); else url.searchParams.delete('q');
      if (state.sub === 'all') url.searchParams.delete('sub'); else url.searchParams.set('sub', state.sub);
      if (state.sort === 'featured') url.searchParams.delete('sort'); else url.searchParams.set('sort', state.sort);
      window.history.replaceState(null, '', url.toString());
    }

    function matches(p) {
      if (state.sub !== 'all' && p.subcategory !== state.sub) return false;
      if (state.q) {
        var haystack = (p.name + ' ' + p.subcategory + ' ' + p.category + ' ' + (p.description || '') + ' ' + (p.blurb || '')).toLowerCase();
        if (haystack.indexOf(state.q.toLowerCase()) === -1) return false;
      }
      return true;
    }

    function sortList(list) {
      var out = list.slice();
      if (state.sort === 'price-asc') out.sort(function (a, b) { return a.price - b.price; });
      else if (state.sort === 'price-desc') out.sort(function (a, b) { return b.price - a.price; });
      else if (state.sort === 'rating') out.sort(function (a, b) { return (b.rating || 0) - (a.rating || 0); });
      else if (state.sort === 'name') out.sort(function (a, b) { return a.name.localeCompare(b.name); });
      else out.sort(function (a, b) { return (b.featured ? 1 : 0) - (a.featured ? 1 : 0); });
      return out;
    }

    var chipSignature = '';
    function renderChips() {
      if (!chipsEl) return;
      var signature = subs.join('|');
      if (chipSignature !== signature) {
        chipsEl.innerHTML = subs.map(function (sub) {
          var label = sub === 'all' ? 'All' : sub;
          return '<button type="button" class="chip" data-sub="' + esc(sub) + '">' + esc(label) + '</button>';
        }).join('');
        chipSignature = signature;
      }
      chipsEl.querySelectorAll('[data-sub]').forEach(function (chip) {
        chip.classList.toggle('active', chip.getAttribute('data-sub') === state.sub);
      });
    }

    function render() {
      var list = sortList(base.filter(matches));
      var heading;

      if (state.q) {
        heading = 'Results for “' + state.q + '”';
      } else if (cat) {
        heading = cat.name;
      } else {
        heading = 'All products';
      }

      if (titleEl) titleEl.textContent = heading;
      if (descEl) {
        descEl.textContent = state.q
          ? 'Everything in the collection that matches your search.'
          : (cat ? cat.description : 'Every object in the NOVA collection — audio, cameras, computing, home, and power.');
      }
      if (countEl) countEl.textContent = list.length + (list.length === 1 ? ' product' : ' products');
      if (crumbEl) crumbEl.textContent = heading;
      if (metaDesc) metaDesc.setAttribute('content', (cat ? cat.description : 'Shop the NOVA collection of audio, cameras, computing, smart home, and accessory objects.') + ' Free shipping over $75.');

      document.title = heading + ' — NOVA';

      gridEl.innerHTML = list.map(productCard).join('');
      photo.wire(gridEl);
      if (emptyEl) {
        emptyEl.hidden = list.length > 0;
        if (emptyText) {
          emptyText.textContent = state.q
            ? 'No products match “' + state.q + '”. Try “SD card”, “keyboard”, or “charger”.'
            : 'No products in this filter yet. Try another subcategory.';
        }
      }

      renderChips();
      commit();
    }

    if (chipsEl) {
      chipsEl.addEventListener('click', function (e) {
        var chip = e.target.closest('[data-sub]');
        if (!chip) return;
        state.sub = chip.getAttribute('data-sub');
        render();
      });
    }

    if (sortEl) {
      sortEl.addEventListener('change', function () {
        state.sort = sortEl.value;
        render();
      });
    }

    render();
  }

  /* -------------------- product page -------------------- */
  var productPage = document.querySelector('[data-page="product"]');
  if (productPage) initProduct();

  function initProduct() {
    var params = new URLSearchParams(window.location.search);
    var id = params.get('id');
    var detailEl = document.getElementById('productDetail');
    var relatedSection = document.getElementById('relatedSection');
    var relatedGrid = document.getElementById('relatedGrid');
    var relatedTitle = document.getElementById('relatedTitle');
    var relatedLink = document.getElementById('relatedLink');
    var crumbEl = document.getElementById('crumbCurrent');
    var crumbCat = document.getElementById('crumbCat');

    var product = null;
    for (var i = 0; i < data.products.length; i++) {
      if (data.products[i].id === id) { product = data.products[i]; break; }
    }

    if (!product) {
      if (detailEl) {
        detailEl.innerHTML =
          '<div class="empty-state empty-state-wide">' +
            '<span class="empty-art" data-art="headphones"></span>' +
            '<h1>Product not found</h1>' +
            '<p>That object may have moved. Browse the full collection instead.</p>' +
            '<a class="btn-dark" href="category.html?cat=all">Shop all products</a>' +
          '</div>';
        var artEl = detailEl.querySelector('[data-art]');
        if (artEl) artEl.innerHTML = art('headphones');
      }
      if (relatedSection) relatedSection.hidden = true;
      if (crumbEl) crumbEl.textContent = 'Not found';
      document.title = 'Product not found — NOVA';
      return;
    }

    var cat = categoryById(product.category) || { name: 'Collection', id: 'all' };
    var url = 'product.html?id=' + encodeURIComponent(product.id);
    var finishes = [
      { name: 'Midnight', a: '#1c1d24', b: '#343746' },
      { name: 'Silver', a: '#c9ccd4', b: '#eef0f4' },
      { name: 'Sand', a: '#c8ac8e', b: '#e8d5bd' },
      { name: 'Forest', a: '#315343', b: '#4e7764' }
    ];

    var specRows = (product.specs || []).map(function (s) {
      return '<div class="spec-row"><span>' + esc(s.label) + '</span><strong>' + esc(s.value) + '</strong></div>';
    }).join('');

    var swatches = finishes.map(function (f, index) {
      return '<button class="detail-swatch' + (index === 0 ? ' active' : '') + '" type="button" data-finish="' + esc(f.name) + '" role="radio" aria-checked="' + (index === 0) + '" aria-label="' + esc(f.name) + '">' +
        '<span style="background:linear-gradient(135deg,' + f.a + ',' + f.b + ')"></span>' +
      '</button>';
    }).join('');

    if (detailEl) {
      detailEl.innerHTML =
        '<div class="detail-grid">' +
        '<div class="detail-gallery">' +
          '<div class="gallery-stage art-' + esc(product.category) + '">' +
            (product.badge ? '<span class="product-badge">' + esc(product.badge) + '</span>' : '') +
            photo.tag(product, { alt: product.name, eager: true }) +
            '<span class="gallery-art">' + art(product.art) + '</span>' +
            '<span class="gallery-glow" aria-hidden="true"></span>' +
          '</div>' +
          '<div class="gallery-caption">' +
            '<span class="gallery-dot"></span>' +
            '<span>' + (product.image ? 'Product photo' : 'Studio render') + ' · ' + esc(product.subcategory) + '</span>' +
            (product.id === 'nova-one' ? '<a href="index.html#configurator">Configure in 3D →</a>' : '') +
          '</div>' +
        '</div>' +
        '<div class="detail-info">' +
          '<p class="detail-cat">' + esc(cat.name) + ' · ' + esc(product.subcategory) + '</p>' +
          '<h1 class="detail-title">' + esc(product.name) + '</h1>' +
          '<div class="detail-rating"><span class="stars" aria-hidden="true">★★★★★</span><strong>' + rating(product) + '</strong><span>· ' + reviewCount(product.reviews) + '</span></div>' +
          '<div class="detail-price">' +
            '<strong>' + money(product.price) + '</strong>' +
            comparePrice(product) +
            (product.compareAt && product.compareAt > product.price ? '<span class="save-badge">Save ' + money(product.compareAt - product.price) + '</span>' : '') +
          '</div>' +
          '<p class="detail-blurb">' + esc(product.blurb) + '</p>' +
          '<div class="detail-option">' +
            '<div class="option-head"><span class="config-label">Finish</span><span class="config-value" id="finishValue">Midnight</span></div>' +
            '<div class="detail-swatches" role="radiogroup" aria-label="Choose finish">' + swatches + '</div>' +
          '</div>' +
          '<div class="detail-buy">' +
            '<div class="qty-stepper" role="group" aria-label="Quantity">' +
              '<button type="button" id="qtyMinus" aria-label="Decrease quantity">−</button>' +
              '<input id="qtyInput" type="number" min="1" max="99" value="1" inputmode="numeric" aria-label="Quantity" />' +
              '<button type="button" id="qtyPlus" aria-label="Increase quantity">+</button>' +
            '</div>' +
            '<button class="btn-dark btn-buy" data-add-to-cart="' + esc(product.id) + '">' +
              'Add to cart — ' + money(product.price) +
              '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>' +
            '</button>' +
          '</div>' +
          '<input type="hidden" id="cartMeta" value="Midnight" />' +
          '<button class="buy-now" type="button" id="buyNow">Buy it now <span aria-hidden="true">→</span></button>' +
          '<div class="detail-assurance">' +
            '<span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 7h11v10H3zM14 10h4l3 3v4h-7z"/><circle cx="7" cy="18" r="1.6"/><circle cx="18" cy="18" r="1.6"/></svg> Free shipping over $75</span>' +
            '<span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.3-5.6"/><path d="M4 4v4h4"/></svg> 30-day returns</span>' +
            '<span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 3 5 6v6c0 4 3 7 7 9 4-2 7-5 7-9V6l-7-3Z"/><path d="m9 12 2 2 4-4"/></svg> 2-year warranty</span>' +
          '</div>' +
          '<div class="detail-specs">' +
            '<h2>Specifications</h2>' +
            '<div class="spec-list">' + specRows + '</div>' +
          '</div>' +
          '<div class="detail-about">' +
            '<h2>The details</h2>' +
            '<p>' + esc(product.description) + '</p>' +
          '</div>' +
        '</div>' +
        '</div>';
      photo.wire(detailEl);
    }

    if (crumbEl) crumbEl.textContent = product.name;
    if (crumbCat) {
      crumbCat.textContent = cat.name;
      crumbCat.setAttribute('href', 'category.html?cat=' + encodeURIComponent(cat.id));
    }

    document.title = product.name + ' — NOVA';
    var metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute('content', product.blurb || product.description || '');

    var ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute('content', product.name + ' — NOVA');

    var ld = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      description: product.description || product.blurb,
      image: product.image ? new URL(product.image, window.location.href).href : undefined,
      sku: product.id,
      brand: { '@type': 'Brand', name: 'NOVA' },
      offers: {
        '@type': 'Offer',
        priceCurrency: 'USD',
        price: product.price,
        availability: 'https://schema.org/InStock'
      }
    };
    if (product.rating && product.reviews) {
      ld.aggregateRating = {
        '@type': 'AggregateRating',
        ratingValue: product.rating,
        reviewCount: product.reviews
      };
    }
    var ldScript = document.createElement('script');
    ldScript.type = 'application/ld+json';
    ldScript.textContent = JSON.stringify(ld);
    document.head.appendChild(ldScript);

    /* finish swatches */
    if (detailEl) {
      detailEl.querySelectorAll('.detail-swatch').forEach(function (btn) {
        btn.addEventListener('click', function () {
          detailEl.querySelectorAll('.detail-swatch').forEach(function (b) {
            b.classList.remove('active');
            b.setAttribute('aria-checked', 'false');
          });
          btn.classList.add('active');
          btn.setAttribute('aria-checked', 'true');
          var name = btn.getAttribute('data-finish');
          var valueEl = document.getElementById('finishValue');
          var metaEl = document.getElementById('cartMeta');
          if (valueEl) valueEl.textContent = name;
          if (metaEl) metaEl.value = name;
        });
      });
    }

    /* quantity */
    var qtyInput = document.getElementById('qtyInput');
    function clampQty(value) {
      var n = parseInt(value, 10);
      if (isNaN(n)) n = 1;
      return Math.max(1, Math.min(99, n));
    }
    if (qtyInput) {
      qtyInput.addEventListener('change', function () { qtyInput.value = clampQty(qtyInput.value); });
      var minus = document.getElementById('qtyMinus');
      var plus = document.getElementById('qtyPlus');
      if (minus) minus.addEventListener('click', function () { qtyInput.value = clampQty(Number(qtyInput.value) - 1); });
      if (plus) plus.addEventListener('click', function () { qtyInput.value = clampQty(Number(qtyInput.value) + 1); });
    }

    var buyNow = document.getElementById('buyNow');
    if (buyNow) {
      buyNow.addEventListener('click', function () {
        var qty = qtyInput ? clampQty(qtyInput.value) : 1;
        var metaEl = document.getElementById('cartMeta');
        if (window.NOVAStore) {
          window.NOVAStore.addItem({
            id: product.id,
            name: product.name,
            price: product.price,
            art: product.art,
            image: product.image,
            category: product.category,
            meta: metaEl ? metaEl.value : ''
          }, qty, { silent: true });
          window.location.href = 'checkout.html';
        }
      });
    }

    /* related products */
    if (relatedGrid) {
      var sameCat = data.products.filter(function (p) {
        return p.id !== product.id && p.category === product.category;
      });
      var others = data.products.filter(function (p) {
        return p.id !== product.id && p.category !== product.category;
      });
      var related = sameCat.concat(others).slice(0, 4);

      if (relatedTitle) relatedTitle.textContent = sameCat.length ? 'More from ' + cat.name : 'You might also like';
      if (relatedLink) {
        relatedLink.textContent = sameCat.length ? 'View ' + cat.name + ' →' : 'Shop all products →';
        relatedLink.setAttribute('href', sameCat.length ? 'category.html?cat=' + encodeURIComponent(cat.id) : 'category.html?cat=all');
      }
      relatedGrid.innerHTML = related.map(productCard).join('');
      photo.wire(relatedGrid);
      if (relatedSection && related.length === 0) relatedSection.hidden = true;
    }
  }
})();
