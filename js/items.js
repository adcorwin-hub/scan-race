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
    },
    candy: {
      id: 'candy',
      name: 'Impulse Choco Bar',
      shortLabel: 'IMPULSE!',
      emoji: '🍫',
      category: 'standard',
      shape: 'box',
      dims: [1.34, 0.62, 0.28],
      price: 1.99,
      basePoints: 160,
      isImpulse: true,
      colors: { primary: '#7c2d12', secondary: '#facc15', accent: '#fef08a', text: '#fef08a' }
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

  // Swappable Food Label Sets ("Parody Mart", "Classic Grocer", "Artisanal Co-Op", plus extensible registration)
  const FOOD_SETS = {
    parody: {
      id: 'parody',
      label: '🤪 Parody Mart',
      shortName: 'Parody Mart',
      desc: 'Goofy supermarket knockoffs & cartoon packaging graphics.',
      funnyProduce: true,
      overrides: {
        cereal: { name: 'Oops! All Cardboard', shortLabel: 'OOPS! BOX', tagline: '100% FIBER', art: 'cereal_goofy' },
        milk: { name: 'Udderly Suspicious', shortLabel: 'MOO JUICE', tagline: 'PROBABLY COW', art: 'cow_shades' },
        pasta: { name: 'No-Gret-ti Pasta', shortLabel: 'NOGRETTI', tagline: 'AL DENTE-ISH', art: 'mustache_pasta' },
        soda: { name: 'Dr. Questionable', shortLabel: 'DR. MAYBE', tagline: '23 MYSTERIES', art: 'beaker_fizz' },
        soup: { name: 'Camp-Meh Tomato', shortLabel: 'MEH SOUP', tagline: 'WARM & RED', art: 'grumpy_tomato' },
        chips: { name: '90% Air Chips', shortLabel: '90% AIR', tagline: 'BONUS CRISP!', art: 'air_cloud' },
        peas: { name: 'Frostbite Peas', shortLabel: 'BRRR PEAS', tagline: 'SOLID ICE', art: 'shiver_pea' },
        eggs: { name: '12 Tiny Dinosaurs', shortLabel: 'DINO EGGS', tagline: 'NO DROPPY', art: 'dino_egg' },
        marinara: { name: "Nonna's Lawsuit Sauce", shortLabel: "NONNA'S", tagline: 'VERY SPICY', art: 'angry_chef' },
        cake: { name: 'Birthday Regret Cake', shortLabel: 'REGRET CAKE', tagline: '4000 CAL', art: 'tilted_cake' },
        bulbs: { name: 'Blinding Sun Bulbs', shortLabel: 'SUN BULBS', tagline: 'MY EYES!!', art: 'shades_bulb' },
        bananas: { name: 'Yellow Boomerangs', shortLabel: 'BANANERANG', tagline: 'COMES BACK', art: 'produce_fun' },
        avocado: { name: 'Millennial Mortgage', shortLabel: 'AVO-DEBT', tagline: 'RIPE 2 MIN', art: 'produce_fun' },
        apple: { name: 'Doctor Repellent', shortLabel: 'DOC-B-GONE', tagline: '1 PER DAY', art: 'produce_fun' },
        orange: { name: 'Aggressive Citrus', shortLabel: 'ORB-ANGE', tagline: 'ZESTY!!', art: 'produce_fun' },
        dragonfruit: { name: 'Spiky Mythic Fruit', shortLabel: 'DRAGON?!', tagline: 'HOT STUFF', art: 'produce_fun' },
        cider: { name: 'Fancy Grape Fizz', shortLabel: 'FANCY FIZZ', tagline: 'PINKIES UP', art: 'top_hat' },
        mystery: { name: 'Mystery Manager Box', shortLabel: 'WHO KNOWS?', tagline: '50% OFF!!', art: 'sweat_q' },
        candy: { name: 'Checkout Temptation', shortLabel: 'CHOCO-TRAP', tagline: 'KID SAW IT', art: 'cereal_goofy' }
      }
    },
    classic: {
      id: 'classic',
      label: '🏪 Classic Grocer',
      shortName: 'Classic Grocer',
      desc: 'Clean, straightforward supermarket brands and classic icons.',
      funnyProduce: false,
      overrides: {
        cereal: { name: "Crunch-O's Cereal", shortLabel: 'CRUNCH-O', tagline: 'WHOLE GRAIN', art: 'classic_wheat' },
        milk: { name: 'Farm Fresh Milk', shortLabel: 'WHOLE MILK', tagline: 'VITAMIN D', art: 'classic_drop' },
        pasta: { name: 'Rigatoni Pasta', shortLabel: 'RIGATONI', tagline: 'ENRICHED', art: 'classic_wheat' },
        soda: { name: 'FizzPop Cola', shortLabel: 'FIZZPOP', tagline: 'CLASSIC COLA', art: 'classic_bubbles' },
        soup: { name: 'Tomato Soup Tin', shortLabel: 'TOMATO', tagline: 'CONDENSED', art: 'classic_tomato' },
        chips: { name: 'Kettle Chips', shortLabel: 'SEA SALT', tagline: 'KETTLE COOKED', art: 'classic_chip' },
        peas: { name: 'Frozen Sweet Peas', shortLabel: 'SWEET PEAS', tagline: 'GRADE A', art: 'classic_leaf' },
        eggs: { name: 'Farm Eggs (12)', shortLabel: 'GRADE A EGGS', tagline: 'LARGE BROWN', art: 'classic_egg' },
        marinara: { name: 'Marinara Glass Jar', shortLabel: 'MARINARA', tagline: 'HOMESTYLE', art: 'classic_tomato' },
        cake: { name: 'Artisan Berry Cake', shortLabel: 'BERRY CAKE', tagline: 'FRESH BAKED', art: 'classic_cake' },
        bulbs: { name: 'LED Glass Bulbs', shortLabel: '60W LED', tagline: 'SOFT WHITE', art: 'classic_bulb' },
        bananas: { name: 'Organic Bananas', shortLabel: 'BANANAS', tagline: 'FRESH', art: 'produce_clean' },
        avocado: { name: 'Hass Avocados', shortLabel: 'AVOCADO', tagline: 'FRESH', art: 'produce_clean' },
        apple: { name: 'Honeycrisp Apples', shortLabel: 'APPLES', tagline: 'ORCHARD', art: 'produce_clean' },
        orange: { name: 'Navel Oranges', shortLabel: 'ORANGES', tagline: 'CITRUS', art: 'produce_clean' },
        dragonfruit: { name: 'Dragonfruit', shortLabel: 'DRAGONFRUIT', tagline: 'TROPICAL', art: 'produce_clean' },
        cider: { name: 'Sparkling Cider 4-Pk', shortLabel: 'CIDER 4PK', tagline: 'NON-ALC', art: 'classic_bubbles' },
        mystery: { name: 'Manager Clearance', shortLabel: 'CLEARANCE', tagline: 'MARKED DOWN', art: 'classic_tag' },
        candy: { name: 'Milk Chocolate Bar', shortLabel: 'CHOCO BAR', tagline: 'CHECKOUT', art: 'classic_tag' }
      }
    },
    gourmet: {
      id: 'gourmet',
      label: '✨ Artisanal Co-Op',
      shortName: 'Artisanal Co-Op',
      desc: 'Ridiculously fancy, overpriced organic boutique labels.',
      funnyProduce: false,
      overrides: {
        cereal: { name: 'Heirloom Ancient Flakes', shortLabel: 'ANCIENT O', tagline: 'HAND-MILLED', art: 'gourmet_star' },
        milk: { name: 'Artisanal Cloud Milk', shortLabel: 'CLOUD MILK', tagline: 'GRASS-WHISPER', art: 'gourmet_leaf' },
        pasta: { name: 'Hand-Massaged Rigatoni', shortLabel: 'SLOW PASTA', tagline: 'BRONZE DIE', art: 'gourmet_star' },
        soda: { name: 'Botanical Tonic Fizz', shortLabel: 'BOTANICAL', tagline: 'SMALL BATCH', art: 'gourmet_leaf' },
        soup: { name: 'Sun-Kissed Tomato Bisque', shortLabel: 'BISQUE', tagline: 'VELVETY', art: 'gourmet_crown' },
        chips: { name: 'Himalayan Mist Crisps', shortLabel: 'MIST CRISPS', tagline: 'PINK SALT', art: 'gourmet_star' },
        peas: { name: 'Foraged Tundra Peas', shortLabel: 'TUNDRA PEA', tagline: 'FLASH CHILLED', art: 'gourmet_leaf' },
        eggs: { name: 'Free-Range Zen Eggs', shortLabel: 'ZEN EGGS', tagline: 'PASTURE YOGA', art: 'gourmet_crown' },
        marinara: { name: 'Tuscan Heirloom Coulis', shortLabel: 'COULIS', tagline: 'SINGLE VINE', art: 'gourmet_crown' },
        cake: { name: 'Deconstructed Berry Tart', shortLabel: 'ART TART', tagline: 'PATISSERIE', art: 'gourmet_star' },
        bulbs: { name: 'Warm Edison Ambience', shortLabel: 'AMBIENCE', tagline: '2700K GLOW', art: 'gourmet_star' },
        bananas: { name: 'Fair-Trade Moon Bananas', shortLabel: 'MOON FRUIT', tagline: 'BIODYNAMIC', art: 'produce_clean' },
        avocado: { name: 'Single-Origin Toast Fruit', shortLabel: 'TOAST AVO', tagline: 'CREAMY', art: 'produce_clean' },
        apple: { name: 'Heritage Orchard Pomme', shortLabel: 'POMME', tagline: 'HAND-PICKED', art: 'produce_clean' },
        orange: { name: 'Solar-Charged Citrus', shortLabel: 'SOLAR ORB', tagline: 'SUN-DRENCHED', art: 'produce_clean' },
        dragonfruit: { name: 'Exotic Pitaya Essence', shortLabel: 'PITAYA', tagline: 'RARE HARVEST', art: 'produce_clean' },
        cider: { name: 'Biodynamic Orchard Brut', shortLabel: 'ORCHARD BRUT', tagline: 'VINTAGE', art: 'gourmet_crown' },
        mystery: { name: 'Curated Mystery Box', shortLabel: 'CURATED?', tagline: 'BESPOKE', art: 'gourmet_crown' },
        candy: { name: '88% Single-Bean Cacao', shortLabel: 'CACAO BAR', tagline: 'ETHICAL', art: 'gourmet_star' }
      }
    }
  };

  // Expressive Cartoon Shopper Archetypes (react live & inject hilarious mid-order twists!)
  const SHOPPERS = [
    {
      id: 'sam',
      name: 'Speedy Sam',
      role: 'Speedrunner',
      accent: '#38bdf8',
      hair: '#1e293b',
      skin: '#fed7aa',
      accessory: 'headband',
      twist: 'speed_tip',
      lines: {
        greet: "I'm double-parked! Go go go!",
        hype: 'WHOA! Lightning hands!!',
        impatient: 'My ice cream is melting!!',
        shocked: 'NOOO! My groceries!!',
        win: 'New PB!! Here is a fat tip!'
      }
    },
    {
      id: 'carol',
      name: 'Coupon Carol',
      role: 'Extreme Couponer',
      accent: '#facc15',
      hair: '#a855f7',
      skin: '#fde68a',
      accessory: 'visor',
      twist: 'coupon_drop',
      lines: {
        greet: 'Did that ring up on sale?!',
        hype: 'Ooh, double coupon energy!',
        impatient: 'Let me check my binder...',
        shocked: 'I had a 50¢ coupon for that!',
        win: 'What a bargain! 5 stars!'
      }
    },
    {
      id: 'dave',
      name: 'Chaotic Dave',
      role: 'Impulse Buyer',
      accent: '#f97316',
      hair: '#78350f',
      skin: '#fdba74',
      accessory: 'cap',
      twist: 'impulse_candy',
      lines: {
        greet: 'Just grabbing a few things...',
        hype: 'YEAH! Scan it like you mean it!',
        impatient: 'Ooh, look, shiny candy bars...',
        shocked: 'My wife is gonna kill me!!',
        win: 'Somehow spent $80 again!'
      }
    },
    {
      id: 'penny',
      name: 'Picky Penny',
      role: 'Bagging Critic',
      accent: '#f472b6',
      hair: '#be185d',
      skin: '#fecdd3',
      accessory: 'beret',
      twist: 'pro_bagger',
      lines: {
        greet: 'Heavy on bottom, eggs on top!',
        hype: 'Exquisite wrist rotation!',
        impatient: 'Mind the organic produce!',
        shocked: 'MY TINY DINOSAURS!! 😱',
        win: 'Magnifique bagging! Bravo!'
      }
    },
    {
      id: 'fred',
      name: 'Forgetful Fred',
      role: 'Last-Second Runner',
      accent: '#22e58b',
      hair: '#475569',
      skin: '#fed7aa',
      accessory: 'glasses',
      twist: 'forgot_milk',
      lines: {
        greet: 'Wait... did I forget milk?',
        hype: 'You are a scanning wizard!',
        impatient: 'Uh oh, forgot something!',
        shocked: 'Clean-up on my dignity!',
        win: 'Remembered everything! Mostly!'
      }
    }
  ];

  // Funny end-of-run receipt superlative stamp generator
  function pickReceiptStamp(stats) {
    if (stats.brokenCount >= 2 || stats.squishCount >= 2) return '🥚 EGG DESTROYER';
    if (stats.driveBys >= 2) return '⚡ DRIVE-BY LEGEND';
    if (stats.zapKills >= 4) return '🔫 TRIGGER HAPPY';
    if (stats.proBags >= 2) return '🏆 PRO BAGGER';
    if (stats.laserLocks >= 5) return '🎯 LASER SNIPER';
    if (stats.maxStreak >= 8) return '🔥 COMBO MACHINE';
    if (stats.mode === 'selfcheckout') return '🛒 KIOSK SURVIVOR';
    return '⭐ SPEED CASHIER';
  }

  let activeFoodSetId = 'parody';

  function getActiveFoodSet() {
    return FOOD_SETS[activeFoodSetId] || FOOD_SETS.parody;
  }

  function setActiveFoodSet(id) {
    if (FOOD_SETS[id]) activeFoodSetId = id;
    return getActiveFoodSet();
  }

  function listFoodSets() {
    return Object.values(FOOD_SETS);
  }

  function registerFoodSet(id, def) {
    FOOD_SETS[id] = { id, ...def };
  }

  let nextUid = 1;

  function makeItemInstance(templateId, rng = Math.random) {
    const tpl = CATALOG[templateId] || CATALOG.cereal;
    const foodSet = getActiveFoodSet();
    const ov = (foodSet.overrides && foodSet.overrides[tpl.id]) || {};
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
      name: ov.name || tpl.name,
      shortLabel: ov.shortLabel || tpl.shortLabel,
      tagline: ov.tagline || '',
      art: ov.art || null,
      funnyProduce: Boolean(foodSet.funnyProduce),
      foodSetId: foodSet.id,
      crinkled: Boolean(tpl.crinkled),
      fragile: Boolean(tpl.fragile),
      isHeavy: ['milk', 'marinara', 'cider', 'soup', 'cereal'].includes(tpl.id),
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
    FOOD_SETS,
    SHOPPERS,
    EXPRESS_STAGES,
    SELF_CHECKOUT_STAGES,
    getActiveFoodSet,
    setActiveFoodSet,
    listFoodSets,
    registerFoodSet,
    pickReceiptStamp,
    createRng,
    getTodayKey,
    makeItemInstance,
    buildExpressQueue,
    buildSelfCheckoutCart,
    buildDailyQueue,
    buildRushWave
  };
})(window);
