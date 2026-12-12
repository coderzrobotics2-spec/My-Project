/**
 * NOVA — 3D product viewer + configurator
 * Shared storefront behaviour lives in site.js.
 *
 * The real product is a GLB rendered by <model-viewer>. The original CSS
 * render stays in the DOM as a fallback for browsers without WebGL or when
 * the 3D asset fails to load.
 */

(function () {
  'use strict';

  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* -------------------- CSS fallback rotator -------------------- */
  function makeRotator(containerId, rotatorId, opts) {
    var container = document.getElementById(containerId);
    var rotator = document.getElementById(rotatorId);
    if (!container || !rotator) return null;

    var options = Object.assign({
      baseX: 8,
      baseY: -18,
      minX: -15,
      maxX: 25,
      autoSpin: true
    }, opts || {});

    var rotX = options.baseX;
    var rotY = options.baseY;
    var dragging = false;
    var startX = 0;
    var startY = 0;
    var startRotX = 0;
    var startRotY = 0;
    var pointerId = null;

    function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

    function apply() {
      rotator.style.transform = 'rotateX(' + rotX.toFixed(2) + 'deg) rotateY(' + rotY.toFixed(2) + 'deg)';
    }

    if (!reduceMotion && options.autoSpin) {
      rotator.classList.add('auto-spin');
    } else {
      apply();
    }

    function stopAutoSpin() {
      if (rotator.classList.contains('auto-spin')) {
        rotator.classList.remove('auto-spin');
        rotator.style.animation = 'none';
        apply();
      }
    }

    function onPointerDown(e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      dragging = true;
      pointerId = e.pointerId;
      container.classList.add('dragging');
      container.setPointerCapture(e.pointerId);
      startX = e.clientX;
      startY = e.clientY;
      stopAutoSpin();
      startRotX = rotX;
      startRotY = rotY;
    }

    function onPointerMove(e) {
      if (!dragging || e.pointerId !== pointerId) return;
      var dx = e.clientX - startX;
      var dy = e.clientY - startY;
      rotY = startRotY + dx * 0.45;
      rotX = clamp(startRotX - dy * 0.35, options.minX, options.maxX);
      apply();
    }

    function onPointerUp(e) {
      if (e.pointerId !== pointerId) return;
      dragging = false;
      pointerId = null;
      container.classList.remove('dragging');
    }

    container.addEventListener('pointerdown', onPointerDown);
    container.addEventListener('pointermove', onPointerMove);
    container.addEventListener('pointerup', onPointerUp);
    container.addEventListener('pointercancel', onPointerUp);
    container.addEventListener('lostpointercapture', onPointerUp);

    return {
      setRotation: function (x, y) { rotX = x; rotY = y; stopAutoSpin(); apply(); }
    };
  }

  makeRotator('product3d', 'productRotator', { baseX: 8, baseY: -18, autoSpin: true });
  makeRotator('config3d', 'configRotator', { baseX: 8, baseY: 18, autoSpin: true });

  /* -------------------- model-viewer wiring -------------------- */
  function setupModel(modelId, viewerId) {
    var model = document.getElementById(modelId);
    var viewer = document.getElementById(viewerId);
    if (!model || !viewer) return null;

    function showModel() {
      model.classList.remove('mv-error');
      model.classList.add('mv-ready');
      var spin = model.querySelector('.product-rotator.auto-spin');
      if (spin) spin.classList.remove('auto-spin');
    }

    function showFallback() {
      model.classList.remove('mv-ready');
      model.classList.add('mv-error');
    }

    viewer.addEventListener('load', showModel);
    viewer.addEventListener('error', showFallback);

    if (!window.customElements || !window.customElements.whenDefined) {
      showFallback();
      return null;
    }

    window.customElements.whenDefined('model-viewer').then(function () {
      if (viewer.loaded) showModel();
    }, showFallback);

    return viewer;
  }

  var heroViewer = setupModel('heroModel', 'heroViewer');
  var configViewer = setupModel('configModel', 'configViewer');
  var viewers = [heroViewer, configViewer].filter(Boolean);

  if (reduceMotion) {
    viewers.forEach(function (viewer) { viewer.removeAttribute('auto-rotate'); });
  }

  function setVariant(name) {
    viewers.forEach(function (viewer) {
      viewer.setAttribute('variant-name', name);
      try {
        if (viewer.loaded) viewer.variantName = name;
      } catch (err) { /* variant not available yet */ }
    });
  }

  /* -------------------- Configurator -------------------- */
  var state = {
    finish: 'Midnight',
    color1: '#1c1d24',
    color2: '#343746',
    accent: 'Bronze',
    accentColor: '#b07d4f',
    engraving: '',
    basePrice: 349,
    engravingPrice: 20
  };

  var configName = document.getElementById('configName');
  var configPrice = document.getElementById('configPrice');
  var finishLabel = document.getElementById('finishLabel');
  var accentLabel = document.getElementById('accentLabel');
  var engraveCount = document.getElementById('engraveCount');
  var engravePriceEl = document.getElementById('engravePrice');
  var totalPriceEl = document.getElementById('totalPrice');
  var cartPriceEl = document.getElementById('cartPrice');
  var engravingInput = document.getElementById('engraving');
  var addToCartBtn = document.getElementById('addToCart');
  var cartToast = document.getElementById('cartToast');
  var toastDetail = document.getElementById('toastDetail');

  function formatPrice(n) { return '$' + n; }

  function total() {
    return state.basePrice + (state.engraving ? state.engravingPrice : 0);
  }

  function applyProductColors() {
    var root = document.documentElement;
    root.style.setProperty('--p1', state.color1);
    root.style.setProperty('--p2', state.color2);
    root.style.setProperty('--lens', state.accentColor);
  }

  function render() {
    if (configName) configName.textContent = state.finish;
    if (finishLabel) finishLabel.textContent = state.finish;
    if (accentLabel) accentLabel.textContent = state.accent;
    if (configPrice) configPrice.textContent = formatPrice(total());
    if (engravePriceEl) engravePriceEl.textContent = formatPrice(state.engraving ? state.engravingPrice : 0);
    if (totalPriceEl) totalPriceEl.textContent = formatPrice(total());
    if (cartPriceEl) cartPriceEl.textContent = formatPrice(total());
    if (engraveCount) engraveCount.textContent = state.engraving.length + '/12';
    applyProductColors();
    setVariant(state.finish + ' / ' + state.accent);
  }

  var swatches = Array.prototype.slice.call(document.querySelectorAll('.swatch[data-finish]'));
  var accentOptions = Array.prototype.slice.call(document.querySelectorAll('.accent-option[data-accent]'));

  function setFinish(btn) {
    if (!btn) return;
    swatches.forEach(function (b) {
      b.classList.remove('active');
      b.setAttribute('aria-checked', 'false');
    });
    btn.classList.add('active');
    btn.setAttribute('aria-checked', 'true');
    state.finish = btn.getAttribute('data-finish') || state.finish;
    state.color1 = btn.getAttribute('data-color1') || state.color1;
    state.color2 = btn.getAttribute('data-color2') || state.color2;
    render();
  }

  function setAccent(btn) {
    if (!btn) return;
    accentOptions.forEach(function (b) {
      b.classList.remove('active');
      b.setAttribute('aria-checked', 'false');
    });
    btn.classList.add('active');
    btn.setAttribute('aria-checked', 'true');
    state.accent = btn.getAttribute('data-accent') || state.accent;
    state.accentColor = btn.getAttribute('data-color') || state.accentColor;
    render();
  }

  function activeIndex(list) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].classList.contains('active')) return i;
    }
    return 0;
  }

  function cycle(list, select, dir) {
    if (!list.length) return;
    var next = (activeIndex(list) + dir + list.length) % list.length;
    select(list[next]);
    list[next].focus();
  }

  swatches.forEach(function (btn) {
    btn.addEventListener('click', function () { setFinish(btn); });
  });

  accentOptions.forEach(function (btn) {
    btn.addEventListener('click', function () { setAccent(btn); });
  });

  var finishPrev = document.getElementById('finishPrev');
  var finishNext = document.getElementById('finishNext');
  var accentPrev = document.getElementById('accentPrev');
  var accentNext = document.getElementById('accentNext');

  if (finishPrev) finishPrev.addEventListener('click', function () { cycle(swatches, setFinish, -1); });
  if (finishNext) finishNext.addEventListener('click', function () { cycle(swatches, setFinish, 1); });
  if (accentPrev) accentPrev.addEventListener('click', function () { cycle(accentOptions, setAccent, -1); });
  if (accentNext) accentNext.addEventListener('click', function () { cycle(accentOptions, setAccent, 1); });

  function optionKeys(list, select) {
    return function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); cycle(list, select, 1); }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); cycle(list, select, -1); }
    };
  }

  var finishGroup = document.querySelector('.swatches[role="radiogroup"]');
  var accentGroup = document.querySelector('.accent-options[role="radiogroup"]');
  if (finishGroup) finishGroup.addEventListener('keydown', optionKeys(swatches, setFinish));
  if (accentGroup) accentGroup.addEventListener('keydown', optionKeys(accentOptions, setAccent));

  if (engravingInput) {
    engravingInput.addEventListener('input', function () {
      state.engraving = engravingInput.value.trim();
      render();
    });
  }

  if (addToCartBtn) {
    addToCartBtn.addEventListener('click', function () {
      var meta = state.finish + ' / ' + state.accent + ' hardware';
      if (state.engraving) meta += ' / “' + state.engraving + '”';
      var detail = 'NOVA One · ' + meta + ' — ' + formatPrice(total());

      if (window.NOVAStore) {
        window.NOVAStore.addItem({
          id: 'nova-one',
          name: 'NOVA One',
          price: total(),
          art: 'headphones',
          image: 'assets/products/nova-one.webp',
          category: 'audio',
          meta: meta
        }, 1, { silent: true });
      }

      if (toastDetail) toastDetail.textContent = detail;
      if (cartToast) {
        cartToast.classList.add('show');
        clearTimeout(addToCartBtn._toastTimer);
        addToCartBtn._toastTimer = setTimeout(function () {
          cartToast.classList.remove('show');
        }, 3200);
      }
    });
  }

  render();
})();
