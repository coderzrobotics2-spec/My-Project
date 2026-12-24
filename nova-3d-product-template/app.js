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

  /* -------------------- 3D model carousel -------------------- */
  var MODEL_DEFS = [
    {
      id: 'nova-one',
      src: 'assets/models/nova-one.glb',
      orbit: '18deg 76deg auto',
      alt: 'Interactive 3D model of NOVA One over-ear headphones. Drag to rotate.',
      configurable: true
    },
    {
      id: 'nova-frame-x1',
      src: 'assets/models/nova-frame-x1.glb',
      orbit: '22deg 72deg auto',
      alt: 'Interactive 3D model of the NOVA Frame X1 mirrorless camera. Drag to rotate.'
    },
    {
      id: 'nova-breeze',
      src: 'assets/models/nova-breeze.glb',
      orbit: '22deg 74deg auto',
      alt: 'Interactive 3D model of the NOVA Breeze floor-standing air conditioner. Drag to rotate.'
    },
    {
      id: 'nova-pro-sd-256',
      src: 'assets/models/nova-pro-sd-256.glb',
      orbit: '28deg 56deg auto',
      alt: 'Interactive 3D model of the NOVA Pro SD 256GB memory card. Drag to rotate.'
    },
    {
      id: 'nova-keys-75',
      src: 'assets/models/nova-keys-75.glb',
      orbit: '24deg 54deg auto',
      alt: 'Interactive 3D model of the NOVA Keys 75 mechanical keyboard. Drag to rotate.'
    }
  ];

  function catalogProduct(id) {
    var list = (window.NOVA_DATA && window.NOVA_DATA.products) || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  function catalogCategory(id) {
    var list = (window.NOVA_DATA && window.NOVA_DATA.categories) || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  var modelItems = MODEL_DEFS.map(function (def) {
    var product = catalogProduct(def.id);
    if (!product) return null;
    def.product = product;
    return def;
  }).filter(Boolean);

  var activeModelIndex = 0;
  var switchTimer = null;

  function activeModel() {
    return modelItems[activeModelIndex] || null;
  }

  function isHeadphoneActive() {
    var item = activeModel();
    return !item || item.configurable === true;
  }

  var modelStage = document.getElementById('modelStage');
  var modelPrev = document.getElementById('modelPrev');
  var modelNext = document.getElementById('modelNext');
  var modelCount = document.getElementById('modelCount');
  var modelDots = document.getElementById('modelDots');
  var configViewText = document.getElementById('configViewText');
  var configModelEl = document.getElementById('configModel');
  var config3dEl = document.getElementById('config3d');
  var configFallbackImg = document.getElementById('configFallbackImg');
  var configKicker = document.getElementById('configKicker');
  var configTitleName = document.getElementById('configTitleName');
  var configTitleDetail = document.getElementById('configTitleDetail');
  var headphoneControls = document.getElementById('headphoneControls');
  var modelPanel = document.getElementById('modelPanel');
  var modelPanelCat = document.getElementById('modelPanelCat');
  var modelPanelBlurb = document.getElementById('modelPanelBlurb');
  var modelPanelSpecs = document.getElementById('modelPanelSpecs');
  var modelPanelPrice = document.getElementById('modelPanelPrice');
  var modelCartPrice = document.getElementById('modelCartPrice');
  var modelDetailLink = document.getElementById('modelDetailLink');
  var modelAddToCart = document.getElementById('modelAddToCart');
  var modelBack = document.getElementById('modelBack');

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function setVariant(name) {
    var targets = [];
    if (heroViewer) targets.push(heroViewer);
    if (configViewer && isHeadphoneActive()) targets.push(configViewer);
    targets.forEach(function (viewer) {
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

  /* -------------------- 3D model carousel -------------------- */
  var modelSwitchTimer = null;

  function renderModelSpecs(product) {
    if (!modelPanelSpecs) return;
    modelPanelSpecs.innerHTML = '';
    (product.specs || []).forEach(function (spec) {
      var cell = document.createElement('div');
      cell.className = 'model-spec';
      var label = document.createElement('span');
      label.textContent = spec.label;
      var value = document.createElement('strong');
      value.textContent = spec.value;
      cell.appendChild(label);
      cell.appendChild(value);
      modelPanelSpecs.appendChild(cell);
    });
  }

  function buildDots() {
    if (!modelDots) return;
    modelDots.innerHTML = '';
    modelItems.forEach(function (item, i) {
      var dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'model-dot' + (i === activeModelIndex ? ' active' : '');
      dot.setAttribute('aria-label', 'Show ' + item.product.name + ' in 3D');
      dot.setAttribute('aria-pressed', i === activeModelIndex ? 'true' : 'false');
      dot.addEventListener('click', function () { showModelAt(i); });
      modelDots.appendChild(dot);
    });
  }

  function updateDots() {
    if (!modelDots) return;
    Array.prototype.forEach.call(modelDots.children, function (dot, i) {
      dot.classList.toggle('active', i === activeModelIndex);
      dot.setAttribute('aria-pressed', i === activeModelIndex ? 'true' : 'false');
    });
  }

  function showModelAt(index, opts) {
    if (!modelItems.length || !configViewer) return;
    index = ((index % modelItems.length) + modelItems.length) % modelItems.length;
    var item = modelItems[index];
    var product = item.product;
    var headphone = item.configurable === true;
    var changed = index !== activeModelIndex;
    activeModelIndex = index;

    if (configModelEl) {
      configModelEl.classList.toggle('photo-mode', !headphone);
      if (changed) {
        configModelEl.classList.remove('mv-ready', 'mv-error');
        configModelEl.classList.add('is-switching');
        clearTimeout(modelSwitchTimer);
        modelSwitchTimer = setTimeout(function () {
          configModelEl.classList.remove('is-switching');
        }, 280);
      }
    }

    if (!headphone && configFallbackImg) {
      configFallbackImg.src = product.image || '';
      configFallbackImg.alt = product.name + ' product photo';
    }

    configViewer.setAttribute('src', item.src);
    configViewer.setAttribute('camera-orbit', item.orbit);
    configViewer.setAttribute('alt', item.alt);
    configViewer.setAttribute('loading', 'eager');
    if (headphone) {
      var variant = state.finish + ' / ' + state.accent;
      configViewer.setAttribute('variant-name', variant);
      try {
        if (configViewer.loaded) configViewer.variantName = variant;
      } catch (err) { /* variant not available yet */ }
    } else {
      configViewer.removeAttribute('variant-name');
    }
    if (reduceMotion) configViewer.removeAttribute('auto-rotate');
    else configViewer.setAttribute('auto-rotate', '');
    try {
      if (configViewer.resetTurntableRotation) configViewer.resetTurntableRotation(0);
    } catch (err) { /* older model-viewer */ }

    if (configViewText) configViewText.textContent = 'Live 3D · ' + product.name;
    if (modelCount) modelCount.textContent = pad2(index + 1) + ' / ' + pad2(modelItems.length);

    if (headphone) {
      if (headphoneControls) headphoneControls.hidden = false;
      if (modelPanel) modelPanel.hidden = true;
      if (configKicker) configKicker.textContent = 'Your configuration';
      if (configTitleName) configTitleName.textContent = 'NOVA One';
      if (configTitleDetail) configTitleDetail.style.display = '';
      if (configPrice) configPrice.textContent = formatPrice(total());
    } else {
      if (headphoneControls) headphoneControls.hidden = true;
      if (modelPanel) modelPanel.hidden = false;
      var cat = catalogCategory(product.category);
      if (modelPanelCat) {
        modelPanelCat.textContent = (cat ? cat.name : product.category) + ' · ' + product.subcategory;
      }
      if (modelPanelBlurb) modelPanelBlurb.textContent = product.blurb;
      renderModelSpecs(product);
      if (modelPanelPrice) modelPanelPrice.textContent = '$' + product.price;
      if (modelCartPrice) modelCartPrice.textContent = '$' + product.price;
      if (modelDetailLink) modelDetailLink.href = 'product.html?id=' + encodeURIComponent(product.id);
      if (configKicker) configKicker.textContent = 'Product preview';
      if (configTitleName) configTitleName.textContent = product.name;
      if (configTitleDetail) configTitleDetail.style.display = 'none';
      if (configPrice) configPrice.textContent = '$' + product.price;
    }

    updateDots();
  }

  if (modelPrev) modelPrev.addEventListener('click', function () { showModelAt(activeModelIndex - 1); });
  if (modelNext) modelNext.addEventListener('click', function () { showModelAt(activeModelIndex + 1); });
  if (modelStage) {
    modelStage.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); showModelAt(activeModelIndex - 1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); showModelAt(activeModelIndex + 1); }
    });
  }
  if (modelBack) modelBack.addEventListener('click', function () { showModelAt(0); });

  if (modelAddToCart) {
    modelAddToCart.addEventListener('click', function () {
      var item = activeModel();
      if (!item || item.configurable) return;
      var product = item.product;
      if (window.NOVAStore) {
        window.NOVAStore.addItem({
          id: product.id,
          name: product.name,
          price: product.price,
          art: product.art,
          image: product.image,
          category: product.category,
          meta: product.subcategory
        }, 1);
      }
    });
  }

  buildDots();
  render();
  showModelAt(0);
})();
