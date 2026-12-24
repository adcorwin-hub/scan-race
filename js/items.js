// Grocery Catalog, Obstacles, Express Lane Stages, and Seeded Daily Generator
(function (global) {
  function hashString(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function createRng(seed) {
    let a = (typeof seed === 'string' ? hashString(seed) : seed) >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function getTodayKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  // Master grocery item definitions
  const CATALOG = {
    cereal: {
      id: 'cereal',
      name: "Crunch-O's Cereal",
      shortLabel: 'CRUNCH-O',
      emoji: '🥣',
      category: 'standard',
      shape: 'box',
      dims: [1.28, 1.62, 0.56],
      price: 4.49,
      basePoints: 100,
      colors: { primary: '#f59e0b', secondary: '#dc2626', accent: '#fef3c7', text: '#7c2d12' }
    },
    milk: {
      id: 'milk',
      name: 'Farm Fresh Milk',
      shortLabel: 'MILK',
      emoji: '🥛',
      category: 'standard',
      shape: 'box',
      dims: [0.92, 1.56, 0.92],
      price: 3.79,
      basePoints: 100,
      colors: { primary: '#f8fafc', secondary: '#2563eb', accent: '#bfdbfe', text: '#1e3a8a' }
    },
    pasta: {
      id: 'pasta',
      name: 'Rigatoni Pasta',
      shortLabel: 'PASTA',
      emoji: '🍝',
      category: 'standard',
      shape: 'box',
      dims: [1.44, 1.12, 0.52],
      price: 2.29,
      basePoints: 100,
      colors: { primary: '#1d4ed8', secondary: '#facc15', accent: '#dbeafe', text: '#1e3a8a' }
    },
    soda: {
      id: 'soda',
      name: 'FizzPop Cola',
      shortLabel: 'FIZZPOP',
      emoji: '🥤',
      category: 'standard',
      shape: 'cylinder',
      dims: [0.64, 1.48, 0.64],
      price: 1.49,
      basePoints: 100,
      colors: { primary: '#e11d48', secondary: '#fb7185', accent: '#e2e8f0', text: '#ffffff' }
    },
    soup: {
      id: 'soup',
      name: 'Tomato Soup Tin',
      shortLabel: 'SOUP',
      emoji: '🥫',
      category: 'standard',
      shape: 'cylinder',
      dims: [0.74, 1.18, 0.74],
      price: 1.89,
      basePoints: 100,
      colors: { primary: '#dc2626', secondary: '#f8fafc', accent: '#cbd5e1', text: '#991b1b' }
    },

    // CRINKLED / FROSTED BARCODE ITEMS
    chips: {
      id: 'chips',
      name: 'Kettle Chips',
      shortLabel: 'CHIPS',
      emoji: '🥔',
      category: 'crinkled',
      shape: 'pillow',
      dims: [1.26, 1.54, 0.64],
      price: 3.99,
      basePoints: 150,
      crinkled: true,
      colors: { primary: '#7c3aed', secondary: '#f59e0b', accent: '#ede9fe', text: '#ffffff' }
    },
    peas: {
      id: 'peas',
      name: 'Frozen Peas',
      shortLabel: 'FROST PEAS',
      emoji: '🧊',
      category: 'crinkled',
      shape: 'pillow',
      dims: [1.34, 1.18, 0.46],
      price: 2.69,
      basePoints: 150,
      crinkled: true,
      colors: { primary: '#0ea5e9', secondary: '#10b981', accent: '#e0f2fe', text: '#0c4a6e' }
    },

    // FRAGILE GOODS (Gentle Bagging Required)
    eggs: {
      id: 'eggs',
      name: 'Farm Eggs (12)',
      shortLabel: 'EGGS',
      emoji: '🥚',
      category: 'fragile',
      shape: 'box',
      dims: [1.56, 0.68, 0.96],
      price: 4.99,
      basePoints: 175,
      fragile: true,
      maxSafeSpeed: 540,
      colors: { primary: '#d6c3a5', secondary: '#92400e', accent: '#fef3c7', text: '#78350f' }
    },
    marinara: {
      id: 'marinara',
      name: 'Marinara Glass Jar',
      shortLabel: 'MARINARA',
      emoji: '🫙',
      category: 'fragile',
      shape: 'cylinder',
      dims: [0.76, 1.44, 0.76],
      price: 5.29,
      basePoints: 175,
      fragile: true,
      glass: true,
      maxSafeSpeed: 520,
      colors: { primary: '#b91c1c', secondary: '#16a34a', accent: '#fde68a', text: '#ffffff' }
    },
    cake: {
      id: 'cake',
      name: 'Artisan Berry Cake',
      shortLabel: 'CAKE',
      emoji: '🎂',
      category: 'fragile',
      shape: 'cylinder',
      dims: [1.06, 0.96, 1.06],
      price: 12.99,
      basePoints: 200,
      fragile: true,
      glass: true,
      maxSafeSpeed: 460,
      colors: { primary: '#f472b6', secondary: '#fdf2f8', accent: '#fce7f3', text: '#831843' }
    },
    bulbs: {
      id: 'bulbs',
      name: 'LED Glass Bulbs',
      shortLabel: 'BULBS',
      emoji: '💡',
      category: 'fragile',
      shape: 'box',
      dims: [1.14, 1.24, 0.72],
      price: 6.49,
      basePoints: 175,
      fragile: true,
      maxSafeSpeed: 520,
      colors: { primary: '#0284c7', secondary: '#facc15', accent: '#fef9c3', text: '#082f49' }
    },

    // PRODUCE (Manual PLU Lookup)
    bananas: {
      id: 'bananas',
      name: 'Organic Bananas',
      shortLabel: 'BANANAS',
      emoji: '🍌',
      category: 'produce',
      shape: 'produce',
      produceKind: 'bananas',
      plu: '4011',
      weight: '1.42 lb',
      price: 1.19,
      basePoints: 200,
      colors: { primary: '#facc15', secondary: '#a16207', accent: '#fef9c3', text: '#713f12' }
    },
    avocado: {
      id: 'avocado',
      name: 'Hass Avocados',
      shortLabel: 'AVOCADO',
      emoji: '🥑',
      category: 'produce',
      shape: 'produce',
      produceKind: 'avocado',
      plu: '4225',
      weight: '0.85 lb',
      price: 2.50,
      basePoints: 200,
      colors: { primary: '#3f6212', secondary: '#84cc16', accent: '#ecfccb', text: '#1a2e05' }
    },
    apple: {
      id: 'apple',
      name: 'Honeycrisp Apples',
      shortLabel: 'APPLES',
      emoji: '🍎',
      category: 'produce',
      shape: 'produce',
      produceKind: 'apple',
      plu: '3283',
      weight: '1.15 lb',
      price: 3.45,
      basePoints: 200,
      colors: { primary: '#ef4444', secondary: '#f59e0b', accent: '#fee2e2', text: '#7f1d1d' }
    },
    orange: {
      id: 'orange',
      name: 'Navel Oranges',
      shortLabel: 'ORANGES',
      emoji: '🍊',
      category: 'produce',
      shape: 'produce',
      produceKind: 'orange',
      plu: '4012',
      weight: '1.60 lb',
      price: 2.89,
      basePoints: 200,
      colors: { primary: '#f97316', secondary: '#ea580c', accent: '#ffedd5', text: '#7c2d12' }
    },
    dragonfruit: {
      id: 'dragonfruit',
      name: 'Dragonfruit',
      shortLabel: 'DRAGON',
      emoji: '🐉',
      category: 'produce',
      shape: 'produce',
      produceKind: 'dragonfruit',
      plu: '3040',
      weight: '0.95 lb',
      price: 4.99,
      basePoints: 225,
      colors: { primary: '#ec4899', secondary: '#84cc16', accent: '#fce7f3', text: '#831843' }
    },

    // SPECIAL ITEMS (Rush Hour)
    divider: {
      id: 'divider',
      name: 'Customer Divider',
      shortLabel: 'NEXT CUSTOMER',
      emoji: '➖',
      category: 'divider',
      shape: 'box',
      dims: [1.62, 0.36, 0.36],
      price: 0,
      basePoints: 150,
      colors: { primary: '#1e293b', secondary: '#facc15', accent: '#f8fafc', text: '#facc15' }
    },
    coupon: {
      id: 'coupon',
      name: '50% Bonus Coupon',
      shortLabel: 'BONUS COUPON',
      emoji: '🎟️',
      category: 'coupon',
      shape: 'box',
      dims: [1.42, 0.86, 0.14],
      price: -2.0,
      basePoints: 250,
      colors: { primary: '#facc15', secondary: '#0f172a', accent: '#fef08a', text: '#0f172a' }
    },
    cider: {
      id: 'cider',
      name: 'Sparkling Cider 4-Pk',
      shortLabel: 'CIDER 4PK',
      emoji: '🍾',
      category: 'attendant',
      shape: 'cylinder',
      dims: [0.76, 1.52, 0.76],
      price: 7.99,
      basePoints: 225,
      needsAttendant: true,
      fragile: true,
      glass: true,
      maxSafeSpeed: 520,
      colors: { primary: '#15803d', secondary: '#eab308', accent: '#fef08a', text: '#ffffff' }
    },
    mystery: {
      id: 'mystery',
      name: 'Manager Clearance Box',
      shortLabel: 'CLEARANCE!',
      emoji: '🏷️',
      category: 'attendant',
      shape: 'box',
      dims: [1.22, 1.08, 0.76],
      price: 5.99,
      basePoints: 225,
      needsAttendant: true,
      colors: { primary: '#ea580c', secondary: '#fde047', accent: '#ffedd5', text: '#7c2d12' }
    }
  };

  const EXPRESS_STAGES = [
    {
      id: 'E-1',
      name: 'Quick Lunch',
      desc: 'Classic boxes & cans. Master the Grab → Spin → Beep → Bag flow.',
      timeLimit: 34,
      target3Star: 1150,
      items: ['cereal', 'soda', 'milk', 'soup', 'pasta', 'soda']
    },
    {
      id: 'E-2',
      name: 'Handle With Care',
      desc: 'Eggs, glass marinara & berry cakes! Bag fragile items gently.',
      timeLimit: 42,
      target3Star: 2100,
      items: ['milk', 'eggs', 'cereal', 'marinara', 'soda', 'cake', 'bulbs', 'pasta']
    },
    {
      id: 'E-3',
      name: 'Farmers Market',
      desc: 'No barcodes on fresh produce — punch 4-digit PLU codes fast!',
      timeLimit: 46,
      target3Star: 2450,
      items: ['bananas', 'milk', 'avocado', 'soda', 'apple', 'eggs', 'orange', 'cereal']
    },
    {
      id: 'E-4',
      name: 'Midnight Snack Run',
      desc: 'Crinkled chip & frozen bags! Double-tap or rub them flat before scanning.',
      timeLimit: 44,
      target3Star: 3100,
      items: ['chips', 'soda', 'peas', 'cereal', 'chips', 'marinara', 'peas', 'pasta', 'soda', 'chips']
    },
    {
      id: 'E-5',
      name: '10 Items Express!',
      desc: 'Full checkout gauntlet: fragile glass, crinkled bags & produce PLUs.',
      timeLimit: 44,
      target3Star: 3600,
      items: ['cereal', 'eggs', 'bananas', 'chips', 'marinara', 'soda', 'dragonfruit', 'peas', 'cake', 'milk']
    }
  ];

  // Self Check-Out Mode: Jumbled shopping cart trips with kiosk quirks & Tap-to-Pay!
  const SELF_CHECKOUT_STAGES = [
    {
      id: 'SC-1',
      name: 'Quick Basket',
      desc: 'Pull 8 jumbled items from your shopping cart in any order, spin to scan, bag on the scale & Tap to Pay!',
      timeLimit: 50,
      target3Star: 2100,
      scaleGlitches: 1,
      items: ['cereal', 'soda', 'milk', 'eggs', 'bananas', 'pasta', 'soup', 'chips']
    },
    {
      id: 'SC-2',
      name: 'Sunday Cart',
      desc: '12 piled groceries! Strategize around fragile glass & produce PLUs, survive flaky scale glitches & wave down the clerk!',
      timeLimit: 68,
      target3Star: 3900,
      scaleGlitches: 2,
      items: ['cereal', 'marinara', 'chips', 'avocado', 'soda', 'eggs', 'mystery', 'milk', 'apple', 'peas', 'pasta', 'cake']
    },
    {
      id: 'SC-3',
      name: 'Holiday Mega-Cart',
      desc: '16 chaotic cart items! Master cart-picking order, Turbo Lane auto-weigh, clerk overrides & lightning Tap-to-Pay!',
      timeLimit: 84,
      target3Star: 5800,
      scaleGlitches: 3,
      items: [
        'cereal', 'soda', 'cider', 'eggs', 'bananas', 'chips', 'marinara', 'soup',
        'dragonfruit', 'peas', 'cake', 'milk', 'mystery', 'orange', 'bulbs', 'pasta'
      ]
    }
  ];

  let nextUid = 1;

  function makeItemInstance(templateId, rng = Math.random) {
    const tpl = CATALOG[templateId] || CATALOG.cereal;
    // Choose which 3D face holds the barcode (boxes: 1..5 avoiding front=0 initially; cylinders: angle)
    const barcodeFaces = [1, 2, 3, 4, 5]; // back, right, left, top, bottom
    const barcodeFace = tpl.category === 'coupon' ? 1 : barcodeFaces[Math.floor(rng() * barcodeFaces.length)];

    // Deterministic bar widths for crisp realistic barcode
    const bars = [];
    for (let i = 0; i < 18; i++) {
      bars.push(0.45 + rng() * 0.9);
    }

    const inst = {
      uid: nextUid++,
      templateId: tpl.id,
      ...tpl,
      crinkled: Boolean(tpl.crinkled),
      fragile: Boolean(tpl.fragile),
      needsAttendant: Boolean(tpl.needsAttendant),
      attendantApproved: !tpl.needsAttendant,
      weightLbs: tpl.weight ? parseFloat(tpl.weight) : Number((0.45 + rng() * 1.9).toFixed(2)),
      scanned: false,
      bagged: false,
      broken: false,
      barcodeFace,
      barcodeBars: bars,
      barcodeDigits: String(Math.floor(100000 + rng() * 899999)),
      // 3D state filled by Scan3D.initItemOrientation
      quat: [1, 0, 0, 0],
      angVelX: 0,
      angVelY: 0,
      // 2D screen coordinates
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      scale: 1,
      grabbedAt: 0,
      scannedAt: 0,
      hadFalseBuzz: false,
      alignHold: 0,
      pluEntered: '',
      pluErrors: 0,
      pluStartTime: 0,
      couponLife: tpl.category === 'coupon' ? 8.5 : null,
      wobblePhase: rng() * Math.PI * 2
    };

    if (global.Scan3D && global.Scan3D.initItemOrientation) {
      global.Scan3D.initItemOrientation(inst, rng);
    }
    return inst;
  }

  function buildExpressQueue(stage) {
    const rng = createRng('express-' + stage.id + '-' + Date.now());
    return stage.items.map((id) => makeItemInstance(id, rng));
  }

  function buildSelfCheckoutCart(stage) {
    const rng = createRng('selfcheckout-' + stage.id + '-' + Date.now());
    // Shuffle item pile so every shopping cart feels organically tossed together!
    const ids = [...stage.items];
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    return ids.map((id, idx) => {
      const inst = makeItemInstance(id, rng);
      // Normalized position inside shopping cart basket (0.14..0.86) with organic scatter & pile depth
      const cols = 3;
      const rows = Math.ceil(ids.length / cols);
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      inst.cartNormX = Math.max(0.16, Math.min(0.84, (col + 0.5) / cols + (rng() - 0.5) * 0.24));
      inst.cartNormY = Math.max(0.18, Math.min(0.86, (row + 0.5) / Math.max(2, rows) + (rng() - 0.5) * 0.22));
      inst.cartTilt = (rng() - 0.5) * 0.45;
      inst.cartJostleX = 0;
      inst.cartJostleY = 0;
      inst.cartLayer = idx;
      return inst;
    });
  }

  function buildDailyQueue() {
    const key = getTodayKey();
    const rng = createRng('scan-race-daily-' + key);
    const poolStandard = ['cereal', 'milk', 'pasta', 'soda', 'soup'];
    const poolFragile = ['eggs', 'marinara', 'cake', 'bulbs'];
    const poolCrinkled = ['chips', 'peas'];
    const poolProduce = ['bananas', 'avocado', 'apple', 'orange', 'dragonfruit'];

    const pick = (arr) => arr[Math.floor(rng() * arr.length)];
    // Curated balanced 12-item daily gauntlet
    const plan = [
      pick(poolStandard),
      pick(poolStandard),
      pick(poolFragile),
      pick(poolCrinkled),
      pick(poolProduce),
      pick(poolStandard),
      pick(poolFragile),
      pick(poolCrinkled),
      pick(poolProduce),
      pick(poolStandard),
      pick(poolFragile),
      pick(poolProduce)
    ];

    return {
      dateKey: key,
      timeLimit: 50,
      target3Star: 4200,
      items: plan.map((id) => makeItemInstance(id, rng))
    };
  }

  function buildRushWave(waveNum) {
    const rng = Math.random;
    const pick = (arr) => arr[Math.floor(rng() * arr.length)];
    const poolStandard = ['cereal', 'milk', 'pasta', 'soda', 'soup'];
    const poolFragile = ['eggs', 'marinara', 'cake', 'bulbs'];
    const poolCrinkled = ['chips', 'peas'];
    const poolProduce = ['bananas', 'avocado', 'apple', 'orange', 'dragonfruit'];

    const count = Math.min(4 + Math.floor(waveNum / 2), 7);
    const list = [];
    for (let i = 0; i < count; i++) {
      const r = rng();
      if (waveNum === 1) {
        list.push(r < 0.78 ? pick(poolStandard) : pick(poolFragile));
      } else if (waveNum === 2) {
        if (r < 0.52) list.push(pick(poolStandard));
        else if (r < 0.76) list.push(pick(poolFragile));
        else list.push(pick(poolCrinkled));
      } else {
        if (r < 0.36) list.push(pick(poolStandard));
        else if (r < 0.58) list.push(pick(poolFragile));
        else if (r < 0.78) list.push(pick(poolCrinkled));
        else list.push(pick(poolProduce));
      }
    }
    const instances = list.map((id) => makeItemInstance(id, rng));
    // End every Rush Hour customer order with a Customer Divider Bar
    instances.push(makeItemInstance('divider', rng));
    return instances;
  }

  global.ScanItems = {
    CATALOG,
    EXPRESS_STAGES,
    SELF_CHECKOUT_STAGES,
    createRng,
    getTodayKey,
    makeItemInstance,
    buildExpressQueue,
    buildSelfCheckoutCart,
    buildDailyQueue,
    buildRushWave
  };
})(window);
