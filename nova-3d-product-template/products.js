/**
 * NOVA storefront catalog
 * Edit this file to change categories, products, prices and copy.
 * Everything else (landing page, category pages, product pages, cart)
 * renders from this data.
 */

(function () {
  'use strict';

  var categories = [
    {
      id: 'audio',
      name: 'Audio',
      tagline: 'Hear the detail',
      description: 'Headphones, earbuds, and speakers tuned for detail — not volume.',
      art: 'headphones',
      tone: 'violet'
    },
    {
      id: 'cameras',
      name: 'Cameras & Storage',
      tagline: 'Keep every frame',
      description: 'Cameras, lenses, and memory for people who can’t lose a shot.',
      art: 'camera',
      tone: 'amber'
    },
    {
      id: 'computing',
      name: 'Computing',
      tagline: 'Get out of the way',
      description: 'Keyboards, displays, and machines that disappear into the work.',
      art: 'keyboard',
      tone: 'blue'
    },
    {
      id: 'smart-home',
      name: 'Smart Home',
      tagline: 'Quietly brilliant',
      description: 'Lighting, climate, sensors, and hubs that make the room work without asking.',
      art: 'lamp',
      tone: 'green'
    },
    {
      id: 'accessories',
      name: 'Power & Accessories',
      tagline: 'The small things',
      description: 'Chargers, cables, docks, and bags that keep the big things running.',
      art: 'charger',
      tone: 'rose'
    }
  ];

  var products = [
    /* ---------------- Audio ---------------- */
    {
      id: 'nova-one',
      name: 'NOVA One',
      category: 'audio',
      subcategory: 'Headphones',
      price: 349,
      compareAt: 399,
      rating: 4.9,
      reviews: 2800,
      badge: 'Best seller',
      art: 'headphones',
      image: 'assets/products/nova-one.webp',
      featured: true,
      blurb: 'A sculptural everyday object built from recycled aluminum and precision optics.',
      description: 'NOVA One is our flagship over-ear headphone: a single block of recycled aluminum, a six-element lens-like acoustic chamber, and a machined dial for control without a screen. Configure the finish and engraving to make it yours.',
      specs: [
        { label: 'Material', value: 'Recycled 6061 aluminum' },
        { label: 'Weight', value: '184 g' },
        { label: 'Driver', value: '40 mm dynamic' },
        { label: 'Battery', value: '30 hours' },
        { label: 'Water resistance', value: 'IP67' },
        { label: 'Warranty', value: '3 years' }
      ]
    },
    {
      id: 'nova-buds-pro',
      name: 'NOVA Buds Pro',
      category: 'audio',
      subcategory: 'Earbuds',
      price: 179,
      rating: 4.8,
      reviews: 1240,
      badge: 'New',
      art: 'earbuds',
      image: 'assets/products/nova-buds-pro.webp',
      blurb: 'Tiny, quiet, and tuned to disappear into your day.',
      description: 'Active noise cancellation, a pocketable aluminum case, and six hours of playback that extends to 28 with the case. IPX5 sweat resistance and multipoint pairing.',
      specs: [
        { label: 'Driver', value: '11 mm dynamic' },
        { label: 'Battery', value: '6 h + 22 h case' },
        { label: 'ANC', value: 'Hybrid, 42 dB' },
        { label: 'Water resistance', value: 'IPX5' },
        { label: 'Warranty', value: '2 years' }
      ]
    },
    {
      id: 'nova-halo',
      name: 'NOVA Halo',
      category: 'audio',
      subcategory: 'Speakers',
      price: 129,
      rating: 4.7,
      reviews: 860,
      art: 'speaker',
      image: 'assets/products/nova-halo.webp',
      blurb: 'A room-filling speaker that looks like it belongs on the shelf.',
      description: 'A 360-degree speaker with a machined aluminum body, passive bass radiator, and 16 hours of battery. Pair two for stereo.',
      specs: [
        { label: 'Output', value: '20 W' },
        { label: 'Battery', value: '16 hours' },
        { label: 'Wireless', value: 'Bluetooth 5.3' },
        { label: 'Water resistance', value: 'IP67' },
        { label: 'Warranty', value: '2 years' }
      ]
    },
    {
      id: 'nova-studio',
      name: 'NOVA Studio',
      category: 'audio',
      subcategory: 'Speakers',
      price: 249,
      rating: 4.8,
      reviews: 410,
      art: 'speaker',
      image: 'assets/products/nova-studio.webp',
      blurb: 'Desk speakers with studio tuning and zero clutter.',
      description: 'A compact pair of powered desktop speakers with a warm, flat response, USB-C input, and a front-panel headphone jack. No receiver required.',
      specs: [
        { label: 'Configuration', value: '2.0 powered pair' },
        { label: 'Inputs', value: 'USB-C, 3.5 mm, Bluetooth' },
        { label: 'Power', value: '2 × 30 W' },
        { label: 'Warranty', value: '2 years' }
      ]
    },

    /* ---------------- Cameras & Storage ---------------- */
    {
      id: 'nova-frame-x1',
      name: 'NOVA Frame X1',
      category: 'cameras',
      subcategory: 'Cameras',
      price: 1299,
      rating: 4.9,
      reviews: 320,
      badge: 'New',
      art: 'camera',
      image: 'assets/products/nova-frame-x1.webp',
      featured: true,
      blurb: 'A compact full-frame camera for people who shoot for the edit.',
      description: 'A 26 MP full-frame sensor, in-body stabilization, and a quiet shutter in a body small enough to carry every day. Dual card slots and 10-bit video.',
      specs: [
        { label: 'Sensor', value: '26 MP full-frame' },
        { label: 'Stabilization', value: '5-axis IBIS' },
        { label: 'Video', value: '6K 10-bit' },
        { label: 'Slots', value: 'SD + microSD' },
        { label: 'Warranty', value: '2 years' }
      ]
    },
    {
      id: 'nova-lens-35',
      name: 'NOVA 35mm f/1.8',
      category: 'cameras',
      subcategory: 'Lenses',
      price: 499,
      rating: 4.8,
      reviews: 210,
      art: 'lens',
      image: 'assets/products/nova-lens-35.webp',
      blurb: 'The one lens that stays on the camera.',
      description: 'A compact 35mm prime with a bright f/1.8 aperture, weather sealing, and a linear focus motor for quiet video. The natural field of view for everyday work.',
      specs: [
        { label: 'Focal length', value: '35 mm' },
        { label: 'Aperture', value: 'f/1.8–16' },
        { label: 'Mount', value: 'NOVA X' },
        { label: 'Filter', value: '52 mm' },
        { label: 'Warranty', value: '2 years' }
      ]
    },
    {
      id: 'nova-pro-sd-256',
      name: 'NOVA Pro SD 256GB',
      category: 'cameras',
      subcategory: 'Memory Cards',
      price: 89,
      rating: 4.9,
      reviews: 1900,
      badge: 'Best seller',
      art: 'sd',
      image: 'assets/products/nova-pro-sd-256.webp',
      featured: true,
      blurb: 'UHS-II speed for burst shooting and 6K video.',
      description: 'A 256 GB UHS-II SD card rated for 300 MB/s reads and 260 MB/s writes. Built for sustained burst shooting, dual-slot cameras, and 6K footage.',
      specs: [
        { label: 'Capacity', value: '256 GB' },
        { label: 'Read speed', value: '300 MB/s' },
        { label: 'Write speed', value: '260 MB/s' },
        { label: 'Class', value: 'UHS-II V90' },
        { label: 'Warranty', value: 'Lifetime' }
      ]
    },
    {
      id: 'nova-nano-ssd-1tb',
      name: 'NOVA Nano SSD 1TB',
      category: 'cameras',
      subcategory: 'Storage',
      price: 159,
      rating: 4.8,
      reviews: 740,
      art: 'ssd',
      image: 'assets/products/nova-nano-ssd-1tb.webp',
      blurb: 'Pocket-sized storage for shoots and edits.',
      description: 'A 1 TB portable SSD with USB-C 10 Gbps, an aluminum shell, and drop protection. Fast enough to edit directly from the drive.',
      specs: [
        { label: 'Capacity', value: '1 TB' },
        { label: 'Interface', value: 'USB-C 10 Gbps' },
        { label: 'Read speed', value: '1,050 MB/s' },
        { label: 'Protection', value: 'IP65, 2 m drop' },
        { label: 'Warranty', value: '3 years' }
      ]
    },
    {
      id: 'nova-micro-sd-128',
      name: 'NOVA MicroSD 128GB',
      category: 'cameras',
      subcategory: 'Memory Cards',
      price: 39,
      rating: 4.7,
      reviews: 2300,
      art: 'sd',
      image: 'assets/products/nova-micro-sd-128.webp',
      blurb: 'Reliable storage for drones, action cams, and phones.',
      description: 'A 128 GB microSDXC card rated U3/V30 for 4K video, with a weather-resistant coating and a full-size adapter in the box.',
      specs: [
        { label: 'Capacity', value: '128 GB' },
        { label: 'Read speed', value: '170 MB/s' },
        { label: 'Write speed', value: '90 MB/s' },
        { label: 'Class', value: 'UHS-I U3 V30' },
        { label: 'Warranty', value: 'Lifetime' }
      ]
    },

    /* ---------------- Computing ---------------- */
    {
      id: 'nova-slate-14',
      name: 'NOVA Slate 14',
      category: 'computing',
      subcategory: 'Laptops',
      price: 1499,
      rating: 4.8,
      reviews: 180,
      badge: 'New',
      art: 'laptop',
      image: 'assets/products/nova-slate-14.webp',
      blurb: 'A quiet, all-day laptop with a screen worth staring at.',
      description: 'A 14-inch 3K display, a fanless-quiet chassis, and 18 hours of battery. Built for writing, editing, and everything between.',
      specs: [
        { label: 'Display', value: '14″ 3K 120 Hz' },
        { label: 'Memory', value: '16 GB' },
        { label: 'Storage', value: '512 GB SSD' },
        { label: 'Battery', value: '18 hours' },
        { label: 'Warranty', value: '2 years' }
      ]
    },
    {
      id: 'nova-keys-75',
      name: 'NOVA Keys 75',
      category: 'computing',
      subcategory: 'Keyboards',
      price: 149,
      rating: 4.9,
      reviews: 1100,
      badge: 'Best seller',
      art: 'keyboard',
      image: 'assets/products/nova-keys-75.webp',
      featured: true,
      blurb: 'A 75% mechanical keyboard with a calm, solid feel.',
      description: 'Gasket-mounted, hot-swappable, and wireless. A compact 75% layout with PBT keycaps, a machined aluminum case, and a satisfying, low-pitched typing sound.',
      specs: [
        { label: 'Layout', value: '75% (82 keys)' },
        { label: 'Switches', value: 'Hot-swappable linear' },
        { label: 'Connectivity', value: 'USB-C, Bluetooth, 2.4 GHz' },
        { label: 'Battery', value: '4,000 mAh' },
        { label: 'Warranty', value: '2 years' }
      ]
    },
    {
      id: 'nova-glide',
      name: 'NOVA Glide',
      category: 'computing',
      subcategory: 'Mice',
      price: 79,
      rating: 4.7,
      reviews: 930,
      art: 'mouse',
      image: 'assets/products/nova-glide.webp',
      blurb: 'A wireless mouse that gets the shape right.',
      description: 'A 58 g wireless mouse with a silent-click scroll wheel, 26K sensor, and 70 hours of battery. Works across three devices.',
      specs: [
        { label: 'Weight', value: '58 g' },
        { label: 'Sensor', value: '26,000 DPI' },
        { label: 'Battery', value: '70 hours' },
        { label: 'Connectivity', value: '2.4 GHz, Bluetooth' },
        { label: 'Warranty', value: '2 years' }
      ]
    },
    {
      id: 'nova-view-27',
      name: 'NOVA View 27',
      category: 'computing',
      subcategory: 'Monitors',
      price: 549,
      rating: 4.8,
      reviews: 260,
      art: 'monitor',
      image: 'assets/products/nova-view-27.webp',
      blurb: 'A 4K display with accurate color and a clean stand.',
      description: 'A 27-inch 4K IPS display with 99% sRGB coverage, USB-C power delivery, and a slim aluminum stand. One cable for video, data, and charge.',
      specs: [
        { label: 'Panel', value: '27″ 4K IPS' },
        { label: 'Color', value: '99% sRGB' },
        { label: 'Ports', value: 'USB-C 90 W, HDMI, DP' },
        { label: 'Stand', value: 'Height + tilt' },
        { label: 'Warranty', value: '3 years' }
      ]
    },

    /* ---------------- Smart Home ---------------- */
    {
      id: 'nova-glow',
      name: 'NOVA Glow',
      category: 'smart-home',
      subcategory: 'Lighting',
      price: 99,
      rating: 4.6,
      reviews: 520,
      art: 'lamp',
      image: 'assets/products/nova-glow.webp',
      blurb: 'A warm, dimmable lamp that knows when the room gets quiet.',
      description: 'A dimmable smart lamp with a soft, diffused glow, adjustable color temperature, and a physical dial. Works with Matter, HomeKit, and Alexa.',
      specs: [
        { label: 'Brightness', value: '800 lm' },
        { label: 'Color', value: '2200–6500 K' },
        { label: 'Protocols', value: 'Matter, Wi-Fi' },
        { label: 'Warranty', value: '2 years' }
      ]
    },
    {
      id: 'nova-breeze',
      name: 'NOVA Breeze',
      category: 'smart-home',
      subcategory: 'Climate',
      price: 449,
      rating: 4.7,
      reviews: 240,
      badge: 'New',
      art: 'ac',
      image: 'assets/products/nova-breeze.webp',
      blurb: 'A quiet floor-standing air conditioner that reads the room.',
      description: 'A 12,000 BTU floor-standing air conditioner with inverter cooling, a whisper-quiet night mode, and Matter support. The louvered tower senses temperature and humidity and adjusts itself without an app.',
      specs: [
        { label: 'Cooling', value: '12,000 BTU' },
        { label: 'Noise', value: 'From 19 dB' },
        { label: 'Coverage', value: 'Up to 550 sq ft' },
        { label: 'Protocols', value: 'Matter, Wi-Fi' },
        { label: 'Energy', value: 'Inverter, A+++' },
        { label: 'Warranty', value: '3 years' }
      ]
    },
    {
      id: 'nova-sense',
      name: 'NOVA Sense',
      category: 'smart-home',
      subcategory: 'Sensors',
      price: 39,
      rating: 4.7,
      reviews: 680,
      art: 'sensor',
      image: 'assets/products/nova-sense.webp',
      blurb: 'A tiny motion and light sensor for automations that feel invisible.',
      description: 'A battery-powered motion, temperature, and light sensor. Two-year battery life and a magnetic mount that goes anywhere.',
      specs: [
        { label: 'Sensors', value: 'Motion, light, temperature' },
        { label: 'Battery', value: '2 years' },
        { label: 'Protocols', value: 'Matter over Thread' },
        { label: 'Warranty', value: '2 years' }
      ]
    },
    {
      id: 'nova-hub',
      name: 'NOVA Hub',
      category: 'smart-home',
      subcategory: 'Hubs',
      price: 119,
      rating: 4.5,
      reviews: 300,
      art: 'hub',
      image: 'assets/products/nova-hub.webp',
      blurb: 'The quiet brain of a smart home that stays local.',
      description: 'A local-first Matter and Thread hub with an offline automation engine. Your routines keep working when the internet doesn’t.',
      specs: [
        { label: 'Protocols', value: 'Matter, Thread, Zigbee' },
        { label: 'Network', value: 'Ethernet + Wi-Fi' },
        { label: 'Automations', value: 'Local, offline' },
        { label: 'Warranty', value: '2 years' }
      ]
    },

    /* ---------------- Power & Accessories ---------------- */
    {
      id: 'nova-charge-100',
      name: 'NOVA Charge 100W',
      category: 'accessories',
      subcategory: 'Chargers',
      price: 69,
      rating: 4.9,
      reviews: 1400,
      badge: 'Best seller',
      art: 'charger',
      image: 'assets/products/nova-charge-100.webp',
      blurb: 'One small brick for laptop, phone, and camera.',
      description: 'A 100 W GaN charger with two USB-C ports and one USB-A, in a body the size of a matchbox. Foldable prongs and intelligent power sharing.',
      specs: [
        { label: 'Output', value: '100 W total' },
        { label: 'Ports', value: '2 × USB-C, 1 × USB-A' },
        { label: 'Tech', value: 'GaN III' },
        { label: 'Warranty', value: '2 years' }
      ]
    },
    {
      id: 'nova-link-usbc',
      name: 'NOVA Link USB-C',
      category: 'accessories',
      subcategory: 'Cables',
      price: 29,
      rating: 4.8,
      reviews: 2100,
      art: 'cable',
      image: 'assets/products/nova-link-usbc.webp',
      blurb: 'A braided cable that actually stays put.',
      description: 'A 240 W USB-C cable with a braided jacket, reinforced strain relief, and a magnetic cable tie. Two meters, USB 3.2 Gen 2.',
      specs: [
        { label: 'Length', value: '2 m' },
        { label: 'Power', value: '240 W' },
        { label: 'Data', value: 'USB 3.2 Gen 2' },
        { label: 'Warranty', value: 'Lifetime' }
      ]
    },
    {
      id: 'nova-dock-8',
      name: 'NOVA Dock 8-in-1',
      category: 'accessories',
      subcategory: 'Docks',
      price: 129,
      rating: 4.7,
      reviews: 410,
      art: 'dock',
      image: 'assets/products/nova-dock-8.webp',
      blurb: 'One cable, eight ports, no dongle chaos.',
      description: 'An 8-in-1 USB-C dock with 4K HDMI, 100 W passthrough, gigabit Ethernet, SD and microSD readers, and three USB ports. Aluminum body, no fan.',
      specs: [
        { label: 'Ports', value: '8' },
        { label: 'Video', value: '4K 60 Hz HDMI' },
        { label: 'Power', value: '100 W passthrough' },
        { label: 'Warranty', value: '2 years' }
      ]
    },
    {
      id: 'nova-sling',
      name: 'NOVA Sling',
      category: 'accessories',
      subcategory: 'Bags',
      price: 89,
      rating: 4.6,
      reviews: 350,
      art: 'sling',
      image: 'assets/products/nova-sling.webp',
      blurb: 'A compact sling for a camera, a laptop, and the rest.',
      description: 'A weather-resistant sling with a padded camera insert, a laptop sleeve, and quick-access pockets. Wears crossbody or on the hip.',
      specs: [
        { label: 'Capacity', value: '8 L' },
        { label: 'Laptop', value: 'Up to 14″' },
        { label: 'Material', value: 'Recycled ripstop' },
        { label: 'Warranty', value: '2 years' }
      ]
    }
  ];

  function art(type) {
    var svg = {
      headphones:
        '<path d="M45 120V98a55 55 0 0 1 110 0v22" stroke="currentColor" stroke-width="11" stroke-linecap="round"/>' +
        '<rect x="28" y="108" width="32" height="58" rx="16" fill="currentColor"/>' +
        '<rect x="140" y="108" width="32" height="58" rx="16" fill="currentColor"/>' +
        '<rect x="38" y="120" width="12" height="34" rx="6" fill="white" opacity=".22"/>' +
        '<rect x="150" y="120" width="12" height="34" rx="6" fill="white" opacity=".22"/>',
      earbuds:
        '<rect x="48" y="72" width="104" height="76" rx="30" fill="currentColor"/>' +
        '<circle cx="80" cy="110" r="15" fill="white" opacity=".24"/>' +
        '<circle cx="120" cy="110" r="15" fill="white" opacity=".24"/>' +
        '<rect x="72" y="148" width="16" height="30" rx="8" fill="currentColor"/>' +
        '<rect x="112" y="148" width="16" height="30" rx="8" fill="currentColor"/>' +
        '<circle cx="100" cy="110" r="3" fill="white" opacity=".6"/>',
      speaker:
        '<rect x="62" y="40" width="76" height="126" rx="38" fill="currentColor"/>' +
        '<circle cx="100" cy="86" r="22" fill="white" opacity=".22"/>' +
        '<circle cx="100" cy="132" r="13" fill="white" opacity=".16"/>' +
        '<circle cx="100" cy="58" r="3" fill="white" opacity=".55"/>',
      camera:
        '<rect x="28" y="66" width="144" height="88" rx="18" fill="currentColor"/>' +
        '<rect x="72" y="52" width="44" height="20" rx="10" fill="currentColor"/>' +
        '<circle cx="100" cy="110" r="32" fill="white" opacity=".2"/>' +
        '<circle cx="100" cy="110" r="20" fill="currentColor"/>' +
        '<circle cx="100" cy="110" r="10" fill="white" opacity=".28"/>' +
        '<circle cx="150" cy="84" r="4" fill="white" opacity=".55"/>',
      lens:
        '<circle cx="100" cy="100" r="58" fill="currentColor"/>' +
        '<circle cx="100" cy="100" r="40" fill="white" opacity=".18"/>' +
        '<circle cx="100" cy="100" r="24" fill="currentColor" opacity=".7"/>' +
        '<circle cx="100" cy="100" r="10" fill="white" opacity=".25"/>' +
        '<circle cx="83" cy="82" r="9" fill="white" opacity=".18"/>',
      sd:
        '<path d="M62 38h58l22 22v102a10 10 0 0 1-10 10H62a10 10 0 0 1-10-10V48a10 10 0 0 1 10-10Z" fill="currentColor"/>' +
        '<path d="M120 38v22h22" fill="white" opacity=".25"/>' +
        '<rect x="72" y="82" width="56" height="8" rx="4" fill="white" opacity=".45"/>' +
        '<rect x="72" y="98" width="42" height="8" rx="4" fill="white" opacity=".28"/>' +
        '<rect x="72" y="126" width="10" height="26" rx="3" fill="white" opacity=".55"/>' +
        '<rect x="88" y="126" width="10" height="26" rx="3" fill="white" opacity=".55"/>' +
        '<rect x="104" y="126" width="10" height="26" rx="3" fill="white" opacity=".55"/>' +
        '<rect x="120" y="126" width="10" height="26" rx="3" fill="white" opacity=".55"/>',
      ssd:
        '<rect x="38" y="62" width="124" height="76" rx="18" fill="currentColor"/>' +
        '<rect x="58" y="84" width="68" height="10" rx="5" fill="white" opacity=".38"/>' +
        '<rect x="58" y="104" width="42" height="8" rx="4" fill="white" opacity=".2"/>' +
        '<circle cx="140" cy="118" r="5" fill="white" opacity=".5"/>' +
        '<rect x="132" y="128" width="18" height="5" rx="2.5" fill="white" opacity=".25"/>',
      laptop:
        '<rect x="38" y="52" width="124" height="78" rx="9" fill="currentColor"/>' +
        '<rect x="47" y="61" width="106" height="60" rx="4" fill="white" opacity=".16"/>' +
        '<path d="M22 142h156l-12 16H34l-12-16Z" fill="currentColor"/>' +
        '<rect x="86" y="146" width="28" height="5" rx="2.5" fill="white" opacity=".4"/>',
      keyboard:
        '<rect x="24" y="70" width="152" height="66" rx="13" fill="currentColor"/>' +
        '<g fill="white" opacity=".32">' +
        '<rect x="38" y="84" width="12" height="10" rx="2"/><rect x="56" y="84" width="12" height="10" rx="2"/><rect x="74" y="84" width="12" height="10" rx="2"/><rect x="92" y="84" width="12" height="10" rx="2"/><rect x="110" y="84" width="12" height="10" rx="2"/><rect x="128" y="84" width="12" height="10" rx="2"/><rect x="146" y="84" width="16" height="10" rx="2"/>' +
        '<rect x="38" y="101" width="16" height="10" rx="2"/><rect x="60" y="101" width="12" height="10" rx="2"/><rect x="78" y="101" width="12" height="10" rx="2"/><rect x="96" y="101" width="12" height="10" rx="2"/><rect x="114" y="101" width="12" height="10" rx="2"/><rect x="132" y="101" width="30" height="10" rx="2"/>' +
        '<rect x="38" y="118" width="24" height="9" rx="2"/><rect x="68" y="118" width="64" height="9" rx="2"/><rect x="138" y="118" width="24" height="9" rx="2"/>' +
        '</g>',
      mouse:
        '<rect x="74" y="38" width="52" height="122" rx="26" fill="currentColor"/>' +
        '<path d="M100 40v48" stroke="white" stroke-opacity=".35" stroke-width="3"/>' +
        '<rect x="92" y="56" width="16" height="24" rx="8" fill="white" opacity=".32"/>' +
        '<circle cx="100" cy="132" r="3" fill="white" opacity=".45"/>',
      monitor:
        '<rect x="26" y="46" width="148" height="94" rx="11" fill="currentColor"/>' +
        '<rect x="37" y="57" width="126" height="72" rx="4" fill="white" opacity=".14"/>' +
        '<rect x="86" y="140" width="28" height="18" fill="currentColor"/>' +
        '<rect x="64" y="158" width="72" height="8" rx="4" fill="currentColor"/>' +
        '<circle cx="100" cy="147" r="3" fill="white" opacity=".3"/>',
      lamp:
        '<path d="M78 94a22 22 0 1 1 44 0c0 12-8 18-8 30H86c0-12-8-18-8-30Z" fill="currentColor"/>' +
        '<rect x="86" y="126" width="28" height="8" rx="4" fill="currentColor" opacity=".65"/>' +
        '<path d="M100 134v26" stroke="currentColor" stroke-width="8" stroke-linecap="round"/>' +
        '<rect x="66" y="158" width="68" height="10" rx="5" fill="currentColor"/>' +
        '<circle cx="100" cy="91" r="8" fill="white" opacity=".25"/>',
      ac:
        '<rect x="56" y="40" width="88" height="116" rx="26" fill="currentColor"/>' +
        '<rect x="68" y="66" width="64" height="52" rx="10" fill="white" opacity=".2"/>' +
        '<rect x="70" y="76" width="60" height="6" rx="3" fill="white" opacity=".65"/>' +
        '<rect x="70" y="90" width="60" height="6" rx="3" fill="white" opacity=".45"/>' +
        '<rect x="70" y="104" width="44" height="6" rx="3" fill="white" opacity=".35"/>' +
        '<rect x="48" y="154" width="104" height="10" rx="5" fill="currentColor"/>' +
        '<circle cx="100" cy="50" r="3.5" fill="white" opacity=".7"/>',
      sensor:
        '<rect x="50" y="50" width="100" height="100" rx="24" fill="currentColor"/>' +
        '<circle cx="100" cy="100" r="19" fill="white" opacity=".2"/>' +
        '<circle cx="100" cy="100" r="7" fill="currentColor"/>' +
        '<circle cx="100" cy="100" r="3" fill="white" opacity=".6"/>' +
        '<circle cx="72" cy="72" r="3" fill="white" opacity=".4"/>',
      hub:
        '<rect x="46" y="58" width="108" height="84" rx="22" fill="currentColor"/>' +
        '<circle cx="100" cy="100" r="26" fill="white" opacity=".18"/>' +
        '<circle cx="100" cy="100" r="9" fill="currentColor"/>' +
        '<circle cx="100" cy="100" r="3" fill="white" opacity=".65"/>' +
        '<circle cx="68" cy="80" r="3" fill="white" opacity=".45"/>' +
        '<circle cx="132" cy="80" r="3" fill="white" opacity=".45"/>',
      charger:
        '<rect x="58" y="52" width="84" height="84" rx="20" fill="currentColor"/>' +
        '<rect x="80" y="136" width="9" height="22" rx="3" fill="currentColor"/>' +
        '<rect x="111" y="136" width="9" height="22" rx="3" fill="currentColor"/>' +
        '<rect x="78" y="76" width="44" height="8" rx="4" fill="white" opacity=".35"/>' +
        '<rect x="78" y="92" width="28" height="7" rx="3.5" fill="white" opacity=".2"/>' +
        '<circle cx="100" cy="118" r="3" fill="white" opacity=".5"/>',
      cable:
        '<path d="M60 40v42a28 28 0 0 0 28 28h24a28 28 0 0 1 28 28v22" stroke="currentColor" stroke-width="13" stroke-linecap="round"/>' +
        '<rect x="52" y="30" width="18" height="22" rx="5" fill="currentColor"/>' +
        '<rect x="130" y="150" width="18" height="22" rx="5" fill="currentColor"/>' +
        '<rect x="55" y="34" width="4" height="12" rx="2" fill="white" opacity=".5"/>',
      dock:
        '<rect x="26" y="88" width="148" height="38" rx="11" fill="currentColor"/>' +
        '<rect x="44" y="126" width="112" height="14" rx="7" fill="currentColor" opacity=".55"/>' +
        '<rect x="52" y="98" width="18" height="9" rx="3" fill="white" opacity=".32"/>' +
        '<rect x="78" y="98" width="18" height="9" rx="3" fill="white" opacity=".32"/>' +
        '<rect x="104" y="98" width="18" height="9" rx="3" fill="white" opacity=".32"/>' +
        '<rect x="130" y="98" width="18" height="9" rx="3" fill="white" opacity=".32"/>',
      sling:
        '<path d="M54 68h92l16 76a20 20 0 0 1-20 22H58a20 20 0 0 1-20-22l16-76Z" fill="currentColor"/>' +
        '<path d="M76 68c0-20 10-30 24-30s24 10 24 30" stroke="currentColor" stroke-width="8" fill="none"/>' +
        '<rect x="82" y="108" width="36" height="9" rx="4.5" fill="white" opacity=".3"/>' +
        '<rect x="90" y="124" width="20" height="6" rx="3" fill="white" opacity=".18"/>'
    };
    return '<svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' + (svg[type] || svg.headphones) + '</svg>';
  }

  function money(n) {
    return '$' + Number(n || 0).toLocaleString('en-US');
  }

  /* -------------------- product photos --------------------
   * Every product can ship with a real photo (`image` field).
   * The SVG art stays in the page underneath as a graceful fallback:
   * if the photo is missing or fails to load it is simply removed.
   */
  function escapeAttr(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  var photo = {
    tag: function (p, options) {
      if (!p || !p.image) return '';
      options = options || {};
      var alt = options.alt == null ? '' : options.alt;
      return '<img class="product-photo" src="' + escapeAttr(p.image) + '"' +
        ' alt="' + escapeAttr(alt) + '"' +
        ' width="900" height="900"' +
        ' loading="' + (options.eager ? 'eager' : 'lazy') + '"' +
        ' decoding="async" data-photo />';
    },
    wire: function (root) {
      (root || document).querySelectorAll('img[data-photo]').forEach(function (img) {
        if (img.getAttribute('data-photo-wired')) return;
        img.setAttribute('data-photo-wired', '');
        img.addEventListener('error', function () { img.remove(); });
        /* an image may already have failed before the listener was attached */
        if (img.complete && img.naturalWidth === 0) img.remove();
      });
    }
  };

  window.NOVA_DATA = { categories: categories, products: products };
  window.NOVA_ART = art;
  window.NOVA_MONEY = money;
  window.NOVA_PHOTO = photo;
})();
