// SCAN RACE — Core Game Loop, Gesture Controller, Combos, Obstacles & Modes
(function () {
  const Audio = window.ScanAudio;
  const Items = window.ScanItems;
  const R3D = window.Scan3D;

  // DOM References
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  const hudEl = document.getElementById('hud');
  const menuOverlay = document.getElementById('menu-overlay');
  const resultOverlay = document.getElementById('result-overlay');
  const pluPanel = document.getElementById('plu-panel');
  const turboBanner = document.getElementById('turbo-banner');
  const cleanupBanner = document.getElementById('cleanup-banner');
  const controlsHint = document.getElementById('controls-hint');

  // Self Check-Out Kiosk DOM References
  const kioskBar = document.getElementById('kiosk-bar');
  const kioskPromptEl = document.getElementById('kiosk-prompt');
  const kioskWeightEl = document.getElementById('kiosk-weight');
  const kioskSubtotalEl = document.getElementById('kiosk-subtotal');
  const btnOwnBag = document.getElementById('btn-own-bag');
  const kioskScaleAlert = document.getElementById('kiosk-scale-alert');
  const btnRetareScale = document.getElementById('btn-retare-scale');
  const kioskAttendantAlert = document.getElementById('kiosk-attendant-alert');
  const clerkProgressText = document.getElementById('clerk-progress-text');
  const btnWaveClerk = document.getElementById('btn-wave-clerk');
  const kioskPayPanel = document.getElementById('kiosk-pay-panel');
  const payTotalAmount = document.getElementById('pay-total-amount');
  const btnTapPay = document.getElementById('btn-tap-pay');

  // Scan Gun, Bag Swap, Music & Receipt Stamp DOM References
  const btnScanGun = document.getElementById('btn-scan-gun');
  const gunBtnTitle = document.getElementById('gun-btn-title');
  const gunBtnSub = document.getElementById('gun-btn-sub');
  const gunPhaseBanner = document.getElementById('gun-phase-banner');
  const gunPhaseText = document.getElementById('gun-phase-text');
  const btnBlastNow = document.getElementById('btn-blast-now');
  const btnSwapBag = document.getElementById('btn-swap-bag');
  const btnMusic = document.getElementById('btn-music');
  const resStamp = document.getElementById('res-stamp');

  const hudModeBadge = document.getElementById('hud-mode-badge');
  const hudStageName = document.getElementById('hud-stage-name');
  const hudTimer = document.getElementById('hud-timer');
  const timerBox = document.getElementById('timer-box');
  const hudProgressLabel = document.getElementById('hud-progress-label');
  const hudProgress = document.getElementById('hud-progress');
  const hudScore = document.getElementById('hud-score');
  const hudComboBadge = document.getElementById('hud-combo-badge');
  const comboBar = document.getElementById('combo-bar');
  const turboBar = document.getElementById('turbo-bar');
  const turboLabel = document.getElementById('turbo-label');

  // LocalStorage records
  const STORAGE_KEY = 'scan_race_save_v1';
  function loadSave() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
      return {
        express: parsed.express || {},
        selfcheckout: parsed.selfcheckout || {},
        rush: parsed.rush || { score: 0, wave: 0 },
        daily: parsed.daily || {},
        foodSet: parsed.foodSet || 'parody'
      };
    } catch {
      return { express: {}, selfcheckout: {}, rush: { score: 0, wave: 0 }, daily: {}, foodSet: 'parody' };
    }
  }
  function persistSave(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {}
  }
  let saveData = loadSave();
  Items.setActiveFoodSet(saveData.foodSet);

  // Layout state (recomputed on resize for Landscape Desktop & Portrait Mobile)
  let W = 0, H = 0, DPR = 1, isPortrait = false;
  let zones = {};

  function computeLayout() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.parentElement.getBoundingClientRect();
    W = Math.max(320, Math.floor(rect.width));
    H = Math.max(320, Math.floor(rect.height));
    canvas.width = Math.floor(W * DPR);
    canvas.height = Math.floor(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

    isPortrait = H > W * 1.08;
    const topOffset = state.mode === 'selfcheckout' && state.screen === 'playing' ? 48 : 0;
    if (isPortrait) {
      const usableH = H - topOffset;
      const beltH = Math.round(usableH * (state.mode === 'selfcheckout' ? 0.30 : 0.25));
      const bagH = Math.round(usableH * 0.22);
      zones = {
        belt: { x: 10, y: topOffset + 8, w: W - 20, h: beltH - 12 },
        scan: { x: 10, y: topOffset + beltH + 2, w: W - 20, h: usableH - beltH - bagH - 10 },
        bag: { x: 10, y: H - bagH + 2, w: W - 20, h: bagH - 12 },
        dividerTray: { x: W - 128, y: topOffset + 12, w: 116, h: 36 }
      };
    } else {
      const beltW = Math.round(W * (state.mode === 'selfcheckout' ? 0.31 : 0.27));
      const bagW = Math.round(W * 0.25);
      zones = {
        belt: { x: 12, y: topOffset + 12, w: beltW - 14, h: H - topOffset - 24 },
        scan: { x: beltW + 6, y: topOffset + 12, w: W - beltW - bagW - 12, h: H - topOffset - 24 },
        bag: { x: W - bagW + 2, y: topOffset + 12, w: bagW - 14, h: H - topOffset - 24 },
        dividerTray: { x: beltW + 22, y: topOffset + 18, w: 158, h: 40 }
      };
    }
    zones.scanCenter = { x: zones.scan.x + zones.scan.w * 0.5, y: zones.scan.y + zones.scan.h * 0.52 };
    zones.bagCenter = { x: zones.bag.x + zones.bag.w * 0.5, y: zones.bag.y + zones.bag.h * 0.54 };

    // Realistic compact shopping cart dimensions centered inside the left/top cart bay
    if (isPortrait) {
      const cartH = Math.min(zones.belt.h - 24, 158);
      const cartW = Math.min(zones.belt.w - 24, Math.round(cartH * 1.72));
      zones.cartRect = {
        x: Math.round(zones.belt.x + (zones.belt.w - cartW) * 0.5),
        y: Math.round(zones.belt.y + (zones.belt.h - cartH) * 0.5 + 8),
        w: cartW,
        h: cartH
      };
    } else {
      const cartW = Math.min(zones.belt.w - 28, 246);
      const cartH = Math.min(zones.belt.h - 56, Math.round(cartW * 1.52));
      zones.cartRect = {
        x: Math.round(zones.belt.x + (zones.belt.w - cartW) * 0.5),
        y: Math.round(zones.belt.y + (zones.belt.h - cartH) * 0.5 + 10),
        w: cartW,
        h: cartH
      };
    }
  }

  function getCartItemScale() {
    const c = zones.cartRect || zones.belt;
    return Math.round(Math.min(c.w, c.h) * (isPortrait ? 0.24 : 0.235));
  }

  // Game state
  const state = {
    screen: 'menu', // 'menu' | 'playing' | 'result'
    mode: 'express', // 'express' | 'rush' | 'daily'
    stage: null,
    dailyMeta: null,
    wave: 1,
    timeLeft: 30,
    elapsed: 0,
    score: 0,
    streak: 0,
    maxStreak: 0,
    multiplier: 1,
    comboTimer: 0,
    comboMax: 4.5,
    turboMeter: 0, // 0..100
    turboActive: false,
    turboTimer: 0,
    cleanupTimer: 0,
    jamTimer: 0,
    itemsProcessed: 0,
    totalGoalItems: 0,
    laserLocks: 0,
    brokenCount: 0,
    baggedIcons: [],
    beltOffset: 0,
    queue: [],        // waiting off-belt
    beltItems: [],    // visible on conveyor belt (up to 4)
    activeItem: null, // currently in Scan Zone
    flyingItems: [],  // animating into bag or shattering
    particles: [],
    popups: [],
    shake: 0,
    bagBounce: 0,
    scanFlash: 0,
    hitstopTimer: 0,
    beltPressure: 0,
    driveBys: 0,
    shockwaves: [],
    zapBeams: [],
    gun: {
      charge: 0,
      maxCharge: 5,
      ready: false,
      active: false,
      phase: 'idle', // 'idle' | 'prep' | 'blast'
      timer: 0,
      zaps: 0,
      flippedCount: 0,
      sweepChain: 0,
      painting: false,
      paintX: 0,
      paintY: 0,
      laserTrail: []
    },
    bag: {
      items: [],
      capacity: 4,
      hasFragile: false,
      hasHeavy: false,
      full: false,
      packedCount: 0,
      proBags: 0,
      squishCount: 0
    },
    shopper: {
      data: null,
      mood: 'idle',
      moodTimer: 0,
      speech: '',
      speechTimer: 0,
      twistDone: false,
      bobPhase: 0
    },
    couponCooldown: 9,
    sc: {
      subtotal: 0,
      bagWeight: 0,
      ownBagClaimed: false,
      ownBagOffered: false,
      ownBagTimer: 0,
      scaleAlertActive: false,
      scaleGlitchesLeft: 0,
      itemsSinceGlitch: 0,
      attendantPending: false,
      clerkTaps: 0,
      attendantItem: null,
      awaitingPay: false,
      cartRattle: 0
    },
    keysDown: {},
    pointer: {
      down: false,
      mode: null, // 'grab-belt' | 'rotate' | 'drag-scanned' | 'drag-divider'
      item: null,
      x: 0,
      y: 0,
      startX: 0,
      startY: 0,
      lastX: 0,
      lastY: 0,
      samples: [],
      lastTapTime: 0,
      rubDir: 0,
      rubFlips: 0,
      rubTime: 0
    }
  };

  function getMultiplierForStreak(s) {
    if (s >= 10) return 8;
    if (s >= 6) return 4;
    if (s >= 3) return 2;
    return 1;
  }

  function getComboWindowForStreak(s) {
    if (s >= 10) return 3.4;
    if (s >= 6) return 3.8;
    if (s >= 3) return 4.2;
    return 4.6;
  }

  function addPopup(text, x, y, color = '#22e58b', size = 18) {
    state.popups.push({ text, x, y, vy: -42, life: 1.25, maxLife: 1.25, color, size });
  }

  function spawnShockwave(x, y, color = '#22e58b', maxR = 115) {
    state.shockwaves.push({ x, y, r: 16, maxR, color, life: 0.34, maxLife: 0.34 });
  }

  function assignShopper(indexOverride = null) {
    const list = Items.SHOPPERS;
    const idx = indexOverride !== null ? indexOverride % list.length : Math.floor(Math.random() * list.length);
    const s = list[idx];
    state.shopper = {
      data: s,
      mood: 'idle',
      moodTimer: 0,
      speech: s.lines.greet,
      speechTimer: 3.4,
      twistDone: false,
      bobPhase: 0
    };
  }

  function setShopperReaction(mood, customLine = null, duration = 2.6) {
    const sh = state.shopper;
    if (!sh.data) return;
    sh.mood = mood;
    sh.moodTimer = duration;
    sh.speech = customLine || sh.data.lines[mood] || sh.data.lines.greet;
    sh.speechTimer = duration + 0.4;
  }

  function updateScanGunUI() {
    if (state.screen !== 'playing') {
      btnScanGun.classList.add('hidden');
      gunPhaseBanner.classList.add('hidden');
      return;
    }
    btnScanGun.classList.remove('hidden');
    btnScanGun.classList.toggle('selfcheckout-offset', state.mode === 'selfcheckout');
    btnScanGun.classList.toggle('ready', state.gun.ready && !state.gun.active);
    btnScanGun.classList.toggle('active', state.gun.active);

    if (state.gun.phase === 'prep') {
      gunBtnTitle.textContent = 'FLIP PREP!';
      gunBtnSub.textContent = `${state.gun.timer.toFixed(1)}s · [G] BLAST`;
      gunPhaseBanner.classList.remove('hidden', 'blast');
      btnBlastNow.classList.remove('hidden');
      gunPhaseText.textContent = `🔄 PHASE 1: TAP/SWIPE ITEMS BARCODE-UP! (${state.gun.timer.toFixed(1)}s)`;
    } else if (state.gun.phase === 'blast') {
      gunBtnTitle.textContent = 'LASER SWEEP!';
      gunBtnSub.textContent = `${state.gun.timer.toFixed(1)}s · PAINT BEAM!`;
      gunPhaseBanner.classList.remove('hidden');
      gunPhaseBanner.classList.add('blast');
      btnBlastNow.classList.add('hidden');
      gunPhaseText.textContent = `🔫 PHASE 2: HOLD & PAINT BEAM OVER BARCODES! (${state.gun.timer.toFixed(1)}s)`;
    } else if (state.gun.ready) {
      gunBtnTitle.textContent = 'ZAP GUN [G]';
      gunBtnSub.textContent = 'TAP TO PREP & BLAST!';
      gunPhaseBanner.classList.add('hidden');
    } else {
      gunBtnTitle.textContent = 'SCAN GUN';
      gunBtnSub.textContent = `${state.gun.charge}/${state.gun.maxCharge} CHARGE`;
      gunPhaseBanner.classList.add('hidden');
    }
  }

  function activateScanGun() {
    if (state.screen !== 'playing') return;
    if (state.sc.scaleAlertActive || state.sc.attendantPending || state.sc.awaitingPay) return;
    // Pressing G or clicking Scan Gun during Phase 1 immediately fires Phase 2!
    if (state.gun.phase === 'prep') {
      startBlastPhase();
      return;
    }
    if (!state.gun.ready || state.gun.active) return;

    state.gun.ready = false;
    state.gun.active = true;
    state.gun.phase = 'prep';
    state.gun.timer = 4.5;
    state.gun.charge = 0;
    state.gun.flippedCount = 0;
    state.gun.sweepChain = 0;
    state.gun.painting = false;
    state.gun.laserTrail = [];

    Audio.playTurboStart();
    state.shake = 5;
    spawnShockwave(zones.scanCenter.x, zones.scanCenter.y, '#38bdf8', 150);
    addPopup('🔄 PHASE 1: FLIP BARCODES UP!', zones.scanCenter.x, zones.scanCenter.y - 104, '#38bdf8', 19);
    setShopperReaction('hype', 'Flip those barcodes up!!', 2.6);
    if (state.mode === 'selfcheckout') {
      setKioskPrompt('🔄 PHASE 1: TAP/SWIPE CART ITEMS BARCODE-UP!', false);
    }
    updateScanGunUI();
  }

  function flipItemForGun(item) {
    if (!item || item.category === 'divider' || item.scanned) return false;
    const now = performance.now();
    if (now - (item.lastFlipTouch || 0) < 260) return false;
    if (item.crinkled) {
      item.crinkled = false;
      item.lastFlipTouch = now;
      Audio.playSmooth();
      spawnParticles(item.x, item.y, '#f472b6', 10, 140);
      addPopup('✨ SMOOTHED! FLIP AGAIN!', item.x, item.y - 34, '#f472b6', 14);
      return true;
    }
    if (item.flipTargetQuat || R3D.isBarcodeUpForGun(item)) return false;
    item.lastFlipTouch = now;

    if (item.category === 'produce') {
      item.stagedForGun = true;
    } else {
      item.flipTargetQuat = R3D.computeFaceUpQuat(item);
      item.flipT = 0;
    }
    state.gun.flippedCount++;
    Audio.playFlipItem();
    if (state.mode === 'selfcheckout') jostleCartAround(item.x, item.y);
    spawnParticles(item.x, item.y, '#22e58b', 10, 145);
    addPopup(item.category === 'produce' ? '⚖️ STAGED ✓' : '↻ BARCODE UP ✓', item.x, item.y - 34, '#34f5a0', 14);

    // If EVERY visible non-divider item is now aligned/staged, fast-track to Phase 2!
    const allItems = [...state.beltItems, ...(state.activeItem ? [state.activeItem] : [])].filter(
      (it) => it.category !== 'divider' && !it.scanned
    );
    const allReady = allItems.length > 0 && allItems.every((it) => R3D.isBarcodeUpForGun(it) || Boolean(it.flipTargetQuat));
    if (allReady && state.gun.timer > 0.35) {
      state.gun.timer = 0.35;
    }
    return true;
  }

  function startBlastPhase() {
    if (state.gun.phase !== 'prep') return;
    // Snap any mid-flip animations cleanly to their final face-up orientation
    for (const it of [...state.beltItems, ...(state.activeItem ? [state.activeItem] : [])]) {
      if (it.flipTargetQuat) {
        it.quat = it.flipTargetQuat;
        it.flipTargetQuat = null;
      }
    }
    state.gun.phase = 'blast';
    state.gun.timer = 4.8;
    state.gun.sweepChain = 0;
    state.gun.painting = false;
    state.gun.laserTrail = [];

    Audio.playBlastPhase();
    state.shake = 7;
    spawnShockwave(zones.scanCenter.x, zones.scanCenter.y, '#ff4757', 175);
    addPopup('🔫 PHASE 2: PAINT THE LASER BEAM!', zones.scanCenter.x, zones.scanCenter.y - 104, '#ff4757', 20);
    setShopperReaction('hype', 'BLAST THOSE BARCODES!! ⚡', 2.8);
    if (state.mode === 'selfcheckout') {
      setKioskPrompt('🔫 PHASE 2: HOLD & PAINT LASER ACROSS BARCODES!', false);
    }
    updateScanGunUI();
  }

  function endScanGun(showCooldownPopup = true) {
    state.gun.active = false;
    state.gun.phase = 'idle';
    state.gun.timer = 0;
    state.gun.painting = false;
    state.gun.sweepChain = 0;
    state.gun.laserTrail = [];
    if (showCooldownPopup) {
      addPopup('SCAN GUN COOLED DOWN', zones.scanCenter.x, zones.scanCenter.y - 90, '#94a3b8', 14);
    }
    updateScanGunUI();
  }

  function sweepLaserAt(x, y) {
    if (state.gun.phase !== 'blast') return;
    const now = performance.now();

    // Check active item on scanner first
    if (state.activeItem && !state.activeItem.scanned && Math.hypot(x - state.activeItem.x, y - state.activeItem.y) < 88) {
      if (R3D.isBarcodeUpForGun(state.activeItem)) {
        zapItemWithGun(state.activeItem, 'active');
      } else if (now - (state.activeItem.lastDryBuzz || 0) > 650) {
        state.activeItem.lastDryBuzz = now;
        Audio.playDryClick();
        addPopup('✕ NOT FLIPPED!', state.activeItem.x, state.activeItem.y - 44, '#ffb830', 14);
      }
      return;
    }

    // Check cart / belt items
    const hitR = state.mode === 'selfcheckout' ? Math.max(48, getCartItemScale() * 1.05) : 58;
    for (let i = state.beltItems.length - 1; i >= 0; i--) {
      const it = state.beltItems[i];
      if (Math.hypot(x - it.x, y - it.y) < hitR) {
        if (it.category === 'divider') {
          state.beltItems.splice(i, 1);
          clearDividerBar(it);
          refillBelt();
          return;
        }
        if (R3D.isBarcodeUpForGun(it)) {
          zapItemWithGun(it, 'belt');
        } else if (now - (it.lastDryBuzz || 0) > 650) {
          it.lastDryBuzz = now;
          Audio.playDryClick();
          addPopup('✕ NOT FLIPPED!', it.x, it.y - 34, '#ffb830', 13);
        }
        return;
      }
    }
  }

  function zapItemWithGun(item, sourceList = 'belt') {
    if (!item || item.category === 'divider') return;
    const gunX = zones.scan.x + zones.scan.w - 70;
    const gunY = zones.scan.y + 32;
    state.zapBeams.push({ x1: gunX, y1: gunY, x2: item.x, y2: item.y, life: 0.24, maxLife: 0.24 });

    state.gun.sweepChain++;
    const chain = state.gun.sweepChain;
    Audio.playZapGun(chain - 1);
    state.hitstopTimer = 0.026;
    state.scanFlash = 1;
    state.gun.zaps++;
    spawnShockwave(item.x, item.y, chain >= 3 ? '#fde047' : '#ff4757', 86);
    spawnParticles(item.x, item.y, chain >= 3 ? '#fde047' : '#38bdf8', 16, 220);

    if (sourceList === 'belt') {
      const idx = state.beltItems.indexOf(item);
      if (idx >= 0) state.beltItems.splice(idx, 1);
      refillBelt();
    } else if (state.activeItem === item) {
      state.activeItem = null;
      hidePluPanel();
    }

    item.crinkled = false;
    item.scanned = true;
    item.attendantApproved = true;
    item.scannedAt = performance.now();
    item.grabbedAt = performance.now();

    if (state.mode === 'selfcheckout') {
      state.sc.subtotal += Math.max(0, item.price || 0);
      updateKioskReadouts();
    }

    // Award escalating Sweep Chain Bonus + Streak!
    state.streak++;
    state.maxStreak = Math.max(state.maxStreak, state.streak);
    state.multiplier = getMultiplierForStreak(state.streak);
    state.comboMax = getComboWindowForStreak(state.streak);
    state.comboTimer = state.comboMax;

    const chainBonuses = [0, 75, 150, 250, 400];
    const chainBonus = chainBonuses[Math.min(chainBonuses.length - 1, chain - 1)];
    const pts = Math.round((item.basePoints * 1.25 + chainBonus) * state.multiplier * (state.turboActive ? 2 : 1));
    state.score += pts;

    if (chain === 4) {
      state.score += 500;
      spawnShockwave(item.x, item.y, '#38bdf8', 170);
      setShopperReaction('hype', 'COSTCO BULK BLITZ!! ⚡', 3.0);
      addPopup(`⚡ BULK BLITZ! +${pts + 500}`, item.x, item.y - 44, '#fde047', 21);
    } else {
      const prefix = chain >= 2 ? `🔫 ${chain}× SWEEP!` : '🔫 ZAP!';
      addPopup(`${prefix} +${pts}`, item.x, item.y - 36, chain >= 2 ? '#fde047' : '#38bdf8', 18);
    }

    launchItemToBag(item, 240, true);
  }

  function swapFullBag(autoSwap = false) {
    if (state.bag.items.length === 0) return;
    state.bag.items = [];
    state.bag.hasFragile = false;
    state.bag.hasHeavy = false;
    state.bag.full = false;
    state.bag.packedCount++;
    state.baggedIcons = [];
    btnSwapBag.classList.add('hidden');
    state.bagBounce = 1;
    Audio.playBagSwap();
    const bonus = 150;
    state.score += bonus;
    spawnShockwave(zones.bagCenter.x, zones.bagCenter.y, '#facc15', 110);
    spawnParticles(zones.bagCenter.x, zones.bagCenter.y, '#facc15', 16, 200);
    addPopup(
      autoSwap ? `🛍️ AUTO-PACKED! +${bonus}` : `🛍️ BAG PACKED! +${bonus}`,
      zones.bagCenter.x,
      zones.bagCenter.y - 68,
      '#fde047',
      17
    );
  }

  function triggerShopperTwist() {
    const sh = state.shopper;
    if (!sh.data || sh.twistDone) return;
    sh.twistDone = true;
    const twist = sh.data.twist;

    if (twist === 'impulse_candy') {
      const candy = Items.makeItemInstance('candy');
      if (state.mode === 'selfcheckout') {
        candy.cartNormX = 0.5;
        candy.cartNormY = 0.32;
        const pos = getCartItemPos(candy);
        candy.x = pos.x;
        candy.y = pos.y - 45;
        state.beltItems.push(candy);
        state.totalGoalItems++;
      } else {
        const pos = getBeltSlotPos(Math.min(3, state.beltItems.length));
        candy.x = pos.x;
        candy.y = pos.y - 40;
        state.beltItems.push(candy);
        if (state.mode !== 'rush') state.totalGoalItems++;
      }
      Audio.playShopperPop();
      setShopperReaction('hype', 'Ooh, candy! Scan that too!', 3.0);
      addPopup('🍫 IMPULSE BUY! +160', zones.scanCenter.x, zones.scanCenter.y - 90, '#f97316', 17);
    } else if (twist === 'coupon_drop') {
      const coupon = Items.makeItemInstance('coupon');
      if (state.mode === 'selfcheckout') {
        coupon.cartNormX = 0.72;
        coupon.cartNormY = 0.28;
        const pos = getCartItemPos(coupon);
        coupon.x = pos.x;
        coupon.y = pos.y - 35;
        state.beltItems.push(coupon);
      } else {
        const pos = getBeltSlotPos(Math.min(3, state.beltItems.length));
        coupon.x = pos.x;
        coupon.y = pos.y - 35;
        state.beltItems.push(coupon);
      }
      Audio.playShopperPop();
      setShopperReaction('hype', 'WAIT! Scan my coupon!! 🎟️', 3.2);
      addPopup('🎟️ COUPON DROP!', zones.scanCenter.x, zones.scanCenter.y - 90, '#facc15', 18);
    } else if (twist === 'forgot_milk') {
      const milk = Items.makeItemInstance('milk');
      state.timeLeft += 3.5;
      if (state.mode === 'selfcheckout') {
        milk.cartNormX = 0.35;
        milk.cartNormY = 0.3;
        const pos = getCartItemPos(milk);
        milk.x = pos.x;
        milk.y = pos.y - 40;
        state.beltItems.push(milk);
        state.totalGoalItems++;
      } else {
        const pos = getBeltSlotPos(Math.min(3, state.beltItems.length));
        milk.x = pos.x;
        milk.y = pos.y - 40;
        state.beltItems.push(milk);
        if (state.mode !== 'rush') state.totalGoalItems++;
      }
      Audio.playShopperPop();
      setShopperReaction('impatient', 'WAIT! Grabbed milk! (+3.5s)', 3.2);
      addPopup('🥛 FORGOT MILK! +3.5s', zones.scanCenter.x, zones.scanCenter.y - 90, '#38bdf8', 18);
    }
  }

  function spawnParticles(x, y, color, count = 14, speed = 220) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.35 + Math.random() * 0.85);
      state.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 40,
        size: 3 + Math.random() * 4.5,
        color,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8
      });
    }
  }

  // ==================== START / RESET MODES ====================
  function startExpressStage(stage) {
    Audio.init();
    resetCoreState();
    state.mode = 'express';
    state.stage = stage;
    state.timeLeft = stage.timeLimit;
    state.queue = Items.buildExpressQueue(stage);
    state.totalGoalItems = state.queue.length;
    hudModeBadge.textContent = `EXPRESS ${stage.id}`;
    hudStageName.textContent = stage.name;
    hudProgressLabel.textContent = 'LEFT';
    enterPlayScreen();
  }

  function startSelfCheckoutStage(stage) {
    Audio.init();
    resetCoreState();
    state.mode = 'selfcheckout';
    state.stage = stage;
    state.timeLeft = stage.timeLimit;
    state.beltItems = Items.buildSelfCheckoutCart(stage);
    state.queue = [];
    state.totalGoalItems = state.beltItems.length;
    state.sc.scaleGlitchesLeft = stage.scaleGlitches || 1;
    hudModeBadge.textContent = `SELF-CHECK ${stage.id}`;
    hudStageName.textContent = stage.name;
    hudProgressLabel.textContent = 'IN CART';
    setKioskPrompt('PULL ANY ITEM FROM YOUR SHOPPING CART!', false);
    enterPlayScreen();
    // Place all cart items immediately at their basket coordinates
    for (const it of state.beltItems) {
      const pos = getCartItemPos(it);
      it.x = pos.x;
      it.y = pos.y;
    }
  }

  function startDailyChallenge() {
    Audio.init();
    resetCoreState();
    const daily = Items.buildDailyQueue();
    state.mode = 'daily';
    state.dailyMeta = daily;
    state.timeLeft = daily.timeLimit;
    state.queue = daily.items;
    state.totalGoalItems = state.queue.length;
    hudModeBadge.textContent = 'DAILY CART';
    hudStageName.textContent = daily.dateKey;
    hudProgressLabel.textContent = 'LEFT';
    enterPlayScreen();
  }

  function startRushHour() {
    Audio.init();
    resetCoreState();
    state.mode = 'rush';
    state.wave = 1;
    state.timeLeft = 45;
    state.queue = Items.buildRushWave(1);
    state.couponCooldown = 11;
    hudModeBadge.textContent = 'RUSH HOUR';
    hudStageName.textContent = 'Wave 1';
    hudProgressLabel.textContent = 'ORDERS';
    enterPlayScreen();
  }

  function resetCoreState() {
    state.elapsed = 0;
    state.score = 0;
    state.streak = 0;
    state.maxStreak = 0;
    state.multiplier = 1;
    state.comboTimer = 0;
    state.comboMax = 4.6;
    state.turboMeter = 0;
    state.turboActive = false;
    state.turboTimer = 0;
    state.cleanupTimer = 0;
    state.jamTimer = 0;
    state.itemsProcessed = 0;
    state.laserLocks = 0;
    state.brokenCount = 0;
    state.baggedIcons = [];
    state.beltItems = [];
    state.activeItem = null;
    state.flyingItems = [];
    state.particles = [];
    state.popups = [];
    state.shake = 0;
    state.bagBounce = 0;
    state.scanFlash = 0;
    state.hitstopTimer = 0;
    state.beltPressure = 0;
    state.driveBys = 0;
    state.shockwaves = [];
    state.zapBeams = [];
    state.gun = {
      charge: 0,
      maxCharge: 5,
      ready: false,
      active: false,
      phase: 'idle',
      timer: 0,
      zaps: 0,
      flippedCount: 0,
      sweepChain: 0,
      painting: false,
      paintX: 0,
      paintY: 0,
      laserTrail: []
    };
    state.bag = { items: [], capacity: 4, hasFragile: false, hasHeavy: false, full: false, packedCount: 0, proBags: 0, squishCount: 0 };
    assignShopper();
    state.sc = {
      subtotal: 0,
      bagWeight: 0,
      ownBagClaimed: false,
      ownBagOffered: false,
      ownBagTimer: 0,
      scaleAlertActive: false,
      scaleGlitchesLeft: 0,
      itemsSinceGlitch: 0,
      attendantPending: false,
      clerkTaps: 0,
      attendantItem: null,
      awaitingPay: false,
      cartRattle: 0
    };
    hidePluPanel();
    hideAllKioskOverlays();
    turboBanner.classList.add('hidden');
    cleanupBanner.classList.add('hidden');
  }

  function hideAllKioskOverlays() {
    kioskBar.classList.add('hidden');
    kioskBar.classList.remove('alert');
    btnOwnBag.classList.add('hidden');
    kioskScaleAlert.classList.add('hidden');
    kioskAttendantAlert.classList.add('hidden');
    kioskPayPanel.classList.add('hidden');
    btnSwapBag.classList.add('hidden');
    btnScanGun.classList.add('hidden');
    gunPhaseBanner.classList.add('hidden');
  }

  function setKioskPrompt(text, isAlert = false) {
    kioskPromptEl.textContent = text;
    kioskBar.classList.toggle('alert', isAlert);
  }

  function updateKioskReadouts() {
    if (state.mode !== 'selfcheckout') return;
    kioskWeightEl.textContent = `${state.sc.bagWeight.toFixed(2)} lb`;
    kioskSubtotalEl.textContent = `$${state.sc.subtotal.toFixed(2)}`;
  }

  function enterPlayScreen() {
    state.screen = 'playing';
    menuOverlay.classList.add('hidden');
    resultOverlay.classList.add('hidden');
    hudEl.classList.remove('hidden');
    controlsHint.classList.remove('hidden');
    if (state.mode === 'selfcheckout') {
      kioskBar.classList.remove('hidden');
      controlsHint.innerHTML =
        '<span>🛒 Pick any item from cart</span><span>🔄 Drag or Scroll/WASD to orient barcode</span><span>⚖️ Place on scale &amp; Tap to Pay</span>';
      updateKioskReadouts();
    } else {
      kioskBar.classList.add('hidden');
      controlsHint.innerHTML =
        '<span>👆 Drag/Swipe from belt</span><span>🔄 Drag item or Scroll/WASD to align barcode</span><span>🛍️ Flick to bag (gentle for fragile!)</span>';
    }
    computeLayout();
    refillBelt();
    updateScanGunUI();
    Audio.setMusicIntensity(0);
    Audio.startMusic();
    updateHud();
  }

  function refillBelt() {
    if (state.mode === 'selfcheckout') return;
    const maxVisible = 4;
    while (state.beltItems.length < maxVisible && state.queue.length > 0) {
      const next = state.queue.shift();
      const slotPos = getBeltSlotPos(state.beltItems.length);
      // Spawn slightly off the back edge so it glides onto the belt smoothly
      next.x = isPortrait ? zones.belt.x - 40 : slotPos.x;
      next.y = isPortrait ? slotPos.y : zones.belt.y - 40;
      state.beltItems.push(next);
    }
  }

  function getCartItemPos(item) {
    const c = zones.cartRect || zones.belt;
    // Keep groceries cozily nestled inside the wire-mesh basket walls
    const padLeft = isPortrait ? 34 : 30;
    const padRight = isPortrait ? 28 : 30;
    const padTop = isPortrait ? 28 : 30;
    const padBot = isPortrait ? 28 : 42; // extra room for red handle/child-seat edge at bottom
    const innerX = c.x + padLeft;
    const innerW = Math.max(60, c.w - padLeft - padRight);
    const innerY = c.y + padTop;
    const innerH = Math.max(55, c.h - padTop - padBot);
    return {
      x: innerX + (item.cartNormX ?? 0.5) * innerW + (item.cartJostleX || 0),
      y: innerY + (item.cartNormY ?? 0.5) * innerH + (item.cartJostleY || 0)
    };
  }

  function jostleCartAround(originX, originY) {
    state.sc.cartRattle = 1.0;
    Audio.playCartRattle();
    for (const it of state.beltItems) {
      const dx = it.x - originX;
      const dy = it.y - originY;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist < 130) {
        const push = (1 - dist / 130) * 16;
        it.cartJostleX = (dx / dist) * push + (Math.random() - 0.5) * 6;
        it.cartJostleY = (dy / dist) * push + (Math.random() - 0.5) * 6;
      }
    }
  }

  function triggerScaleGlitch(reasonText = 'UNEXPECTED ITEM IN BAGGING AREA!') {
    if (state.sc.scaleAlertActive || state.sc.awaitingPay) return;
    state.sc.scaleAlertActive = true;
    Audio.playKioskAlert();
    state.shake = 7;
    setKioskPrompt(`⚠️ ${reasonText}`, true);
    kioskScaleAlert.classList.remove('hidden');
  }

  function resolveScaleGlitch() {
    if (!state.sc.scaleAlertActive) return;
    state.sc.scaleAlertActive = false;
    kioskScaleAlert.classList.add('hidden');
    Audio.playScaleTare();
    state.score += 100;
    // Refill combo timer slightly so fast reaction feels awesome!
    if (state.comboTimer > 0) {
      state.comboTimer = Math.min(state.comboMax, state.comboTimer + 1.4);
    }
    setKioskPrompt('SCALE RE-TARED! PLEASE CONTINUE SCANNING', false);
    spawnParticles(zones.bagCenter.x, zones.bagCenter.y, '#22e58b', 14, 180);
    addPopup('⚖️ SCALE SAVED! +100', zones.bagCenter.x, zones.bagCenter.y - 60, '#fde047', 18);
  }

  function triggerAttendantCheck(item) {
    state.sc.attendantPending = true;
    state.sc.clerkTaps = 0;
    state.sc.attendantItem = item;
    Audio.playKioskAlert();
    clerkProgressText.textContent = 'Wave down the clerk! Tap 3 times (0/3)';
    setKioskPrompt('🚨 ATTENDANT NEEDED — WAVE DOWN THE CLERK!', true);
    kioskAttendantAlert.classList.remove('hidden');
  }

  function handleWaveClerk() {
    if (!state.sc.attendantPending) return;
    state.sc.clerkTaps++;
    Audio.playClerkTap(state.sc.clerkTaps);
    clerkProgressText.textContent = `Wave down the clerk! Tap 3 times (${state.sc.clerkTaps}/3)`;
    if (state.sc.clerkTaps >= 3) {
      const it = state.sc.attendantItem;
      state.sc.attendantPending = false;
      state.sc.attendantItem = null;
      kioskAttendantAlert.classList.add('hidden');
      if (it) it.attendantApproved = true;
      Audio.playWeighComplete();
      state.score += 150;
      if (state.comboTimer > 0) {
        state.comboTimer = Math.min(state.comboMax, state.comboTimer + 1.8);
      }
      setKioskPrompt('CLERK APPROVED! PLACE ITEM IN BAGGING AREA', false);
      spawnParticles(zones.scanCenter.x, zones.scanCenter.y, '#38bdf8', 18, 220);
      addPopup('👍 CLERK APPROVED! +150', zones.scanCenter.x, zones.scanCenter.y - 84, '#38bdf8', 19);
    }
  }

  function claimOwnBagBonus() {
    if (state.sc.ownBagClaimed || state.mode !== 'selfcheckout') return;
    state.sc.ownBagClaimed = true;
    state.sc.ownBagTimer = 0;
    btnOwnBag.classList.add('hidden');
    Audio.playWeighComplete();
    state.score += 150;
    state.timeLeft += 2.5;
    state.bagBounce = 1;
    spawnParticles(zones.bagCenter.x, zones.bagCenter.y, '#22e58b', 20, 220);
    addPopup('♻️ ECO BAG! +150 · +2.5s', zones.bagCenter.x, zones.bagCenter.y - 68, '#34f5a0', 18);
    setKioskPrompt('ECO BAG DETECTED! +2.5s BONUS TIME', false);
  }

  function openTapToPay() {
    if (state.sc.awaitingPay) return;
    state.sc.awaitingPay = true;
    state.sc.scaleAlertActive = false;
    kioskScaleAlert.classList.add('hidden');
    btnOwnBag.classList.add('hidden');
    payTotalAmount.textContent = `$${state.sc.subtotal.toFixed(2)}`;
    setKioskPrompt('ALL ITEMS BAGGED — TAP CARD TO PAY!', false);
    kioskPayPanel.classList.remove('hidden');
  }

  function completeTapToPay() {
    if (!state.sc.awaitingPay) return;
    state.sc.awaitingPay = false;
    kioskPayPanel.classList.add('hidden');
    Audio.playContactlessPay();
    state.score += 200;
    spawnParticles(zones.scanCenter.x, zones.scanCenter.y, '#22e58b', 28, 260);
    addPopup('💳 PAID! +200', zones.scanCenter.x, zones.scanCenter.y - 60, '#34f5a0', 22);
    finishRun(true);
  }

  function getBeltSlotPos(index) {
    // Index 0 is front-most closest to scanner!
    const b = zones.belt;
    if (isPortrait) {
      const slotW = b.w / 4;
      return {
        x: b.x + b.w - slotW * (index + 0.5),
        y: b.y + b.h * 0.56
      };
    }
    const slotH = (b.h - 38) / 4;
    return {
      x: b.x + b.w * 0.5,
      y: b.y + b.h - slotH * (index + 0.5)
    };
  }

  // ==================== PLU KEYPAD CONTROLLER ====================
  function showPluPanel(item) {
    document.getElementById('plu-item-icon').textContent = item.emoji;
    document.getElementById('plu-item-name').textContent = item.name;
    document.getElementById('plu-item-weight').textContent = `SCALE: ${item.weight}`;
    document.getElementById('plu-target-code').textContent = item.plu;
    item.pluEntered = '';
    item.pluStartTime = performance.now();
    renderPluDigits('');
    pluPanel.classList.remove('hidden');
  }

  function hidePluPanel() {
    pluPanel.classList.add('hidden');
  }

  function renderPluDigits(str) {
    const slots = document.querySelectorAll('#plu-display .plu-slot');
    slots.forEach((el, idx) => {
      const ch = str[idx];
      el.textContent = ch || '_';
      el.classList.toggle('filled', Boolean(ch));
    });
  }

  function handlePluDigit(digit) {
    const item = state.activeItem;
    if (!item || item.category !== 'produce' || item.scanned) return;
    Audio.playKey(Number(digit));

    const expected = item.plu[item.pluEntered.length];
    if (digit === expected) {
      item.pluEntered += digit;
      renderPluDigits(item.pluEntered);
      // Entering the first digit cleanly pauses combo decay briefly to reward quick reaction!
      if (item.pluEntered.length === 1 && state.comboTimer > 0) {
        state.comboTimer = Math.min(state.comboMax, state.comboTimer + 1.5);
      }
      if (item.pluEntered === item.plu) {
        completeProduceWeigh(item);
      }
    } else {
      // Mistyped PLU digit
      Audio.playError();
      item.pluErrors++;
      item.pluEntered = '';
      renderPluDigits('');
      state.comboTimer = Math.max(0, state.comboTimer - state.comboMax * 0.28);
      if (item.pluErrors >= 3) breakCombo();
      pluPanel.classList.remove('shake');
      void pluPanel.offsetWidth;
      pluPanel.classList.add('shake');
      addPopup('WRONG PLU!', zones.scanCenter.x, zones.scanCenter.y - 60, '#ff4757', 16);
    }
  }

  function completeProduceWeigh(item, autoTurbo = false) {
    item.scanned = true;
    item.scannedAt = performance.now();
    hidePluPanel();
    Audio.playWeighComplete();
    state.scanFlash = 1;

    const elapsedSec = (performance.now() - item.pluStartTime) / 1000;
    const speedBonus = !autoTurbo && elapsedSec < 2.6 ? 50 : 0;
    registerSuccessfulScan(item, autoTurbo ? 'TURBO WEIGH!' : (speedBonus ? 'FAST PLU!' : 'WEIGHED ✓'), speedBonus);
  }

  // ==================== SCANNING, COMBOS & BAGGING ====================
  function activateItemOnScanner(item) {
    // If divider dropped on scanner -> JAM!
    if (item.category === 'divider') {
      Audio.playError();
      state.jamTimer = 1.0;
      state.shake = 10;
      breakCombo();
      addPopup('LASER JAM! SWIPE DIVIDER UP ↑', zones.scanCenter.x, zones.scanCenter.y - 40, '#ff4757', 16);
      // Put divider back at front of belt
      state.beltItems.unshift(item);
      return;
    }

    state.activeItem = item;
    item.x = zones.scanCenter.x;
    item.y = zones.scanCenter.y;
    item.vx = 0;
    item.vy = 0;
    item.grabbedAt = performance.now();
    item.alignHold = 0;
    Audio.playGrab();

    if (item.category === 'produce') {
      if (state.turboActive) {
        item.pluStartTime = performance.now();
        completeProduceWeigh(item, true);
      } else {
        showPluPanel(item);
      }
    } else {
      hidePluPanel();
    }
  }

  function clearDividerBar(item) {
    Audio.playReceiptRip();
    state.itemsProcessed++;
    const timeAdd = Math.max(7, 13 - Math.floor(state.wave * 0.7));
    state.timeLeft += timeAdd;
    const bonus = 300 + state.wave * 50;
    state.score += bonus;
    spawnParticles(zones.dividerTray.x + 60, zones.dividerTray.y + 20, '#facc15', 18, 220);
    addPopup(`RECEIPT RIP! +${bonus} · +${timeAdd}s`, zones.scanCenter.x, zones.scanCenter.y - 70, '#facc15', 20);

    // Spawn next Rush Hour wave & rotate to a fresh expressive shopper!
    state.wave++;
    assignShopper(state.wave - 1);
    hudStageName.textContent = `Wave ${state.wave}`;
    const nextWave = Items.buildRushWave(state.wave);
    state.queue.push(...nextWave);
    refillBelt();
  }

  function registerSuccessfulScan(item, labelOverride = null, extraPoints = 0) {
    state.streak++;
    state.maxStreak = Math.max(state.maxStreak, state.streak);
    state.multiplier = getMultiplierForStreak(state.streak);
    state.comboMax = getComboWindowForStreak(state.streak);
    state.comboTimer = state.comboMax;

    const scanDur = (performance.now() - item.grabbedAt) / 1000;
    const isLaserLock = item.category !== 'produce' && !item.hadFalseBuzz && scanDur <= 1.55;
    if (isLaserLock) state.laserLocks++;

    const turboFactor = state.turboActive ? 2 : 1;
    const lockMult = isLaserLock ? 1.5 : 1;
    const pts = Math.round((item.basePoints * lockMult + extraPoints) * state.multiplier * turboFactor);
    state.score += pts;

    // Hitstop micro-freeze + radial laser shockwave for athletic tactile feel!
    if (isLaserLock || labelOverride === '⚡ DRIVE-BY!') {
      state.hitstopTimer = 0.038;
      spawnShockwave(item.x, item.y, labelOverride === '⚡ DRIVE-BY!' ? '#38bdf8' : '#22e58b', 120);
    } else {
      spawnShockwave(item.x, item.y, '#22e58b', 84);
    }

    if (item.category === 'coupon') {
      state.timeLeft += 2.5;
      addPopup(`COUPON! +${pts} · +2.5s`, item.x, item.y - 128, '#fde047', 20);
    } else {
      const tag = labelOverride ? `${labelOverride} +${pts}` : (isLaserLock ? `SNAP! +${pts}` : `BEEP! +${pts}`);
      const popColor = labelOverride === 'FAST PLU!' || labelOverride === '⚡ DRIVE-BY!' ? '#fde047' : (isLaserLock ? '#38bdf8' : '#34f5a0');
      addPopup(tag, item.x, item.y - 128, popColor, isLaserLock ? 20 : 18);
    }

    spawnParticles(item.x, item.y, '#22e58b', 14, 190);

    // Charge Handheld Scan Gun power-up!
    if (!state.gun.active && !state.gun.ready) {
      state.gun.charge = Math.min(state.gun.maxCharge, state.gun.charge + 1);
      if (state.gun.charge >= state.gun.maxCharge) {
        state.gun.ready = true;
        Audio.playGunReady();
        addPopup('🔫 SCAN GUN READY! [G]', zones.scanCenter.x, zones.scanCenter.y - 148, '#38bdf8', 18);
      }
      updateScanGunUI();
    }

    // Expressive shopper hype on hot streaks!
    if (state.streak === 3 || state.streak === 6 || state.streak === 10) {
      setShopperReaction('hype', null, 2.5);
    }

    // Trigger shopper's hilarious mid-order twist once around halfway through!
    const remCount = state.queue.length + state.beltItems.length;
    if (!state.shopper.twistDone && state.itemsProcessed >= 2 && remCount >= 2 && remCount <= 5) {
      triggerShopperTwist();
    }

    // Charge Turbo Meter (if not already active)
    if (!state.turboActive) {
      state.turboMeter = Math.min(100, state.turboMeter + (labelOverride === '⚡ DRIVE-BY!' ? 28 : (isLaserLock ? 20 : 14)));
      if (state.turboMeter >= 100) {
        triggerTurboLane();
      }
    }

    if (state.itemsProcessed >= 2) {
      controlsHint.classList.add('hidden');
    }

    // Self Check-Out POS updates & Attendant Approval check
    if (state.mode === 'selfcheckout') {
      state.sc.subtotal += Math.max(0, item.price || 0);
      updateKioskReadouts();
      if (item.needsAttendant && !item.attendantApproved) {
        if (state.turboActive) {
          item.attendantApproved = true;
          addPopup('⚡ TURBO VIP APPROVED!', item.x, item.y - 126, '#38bdf8', 17);
        } else {
          triggerAttendantCheck(item);
          return;
        }
      }
      setKioskPrompt(`SCANNED ${item.shortLabel} ($${item.price.toFixed(2)}) — PLACE IN BAG!`, false);
    }

    // In Turbo Lane: auto-launch into the bagging chute cleanly (even fragile lands softly!)
    if (state.turboActive) {
      launchItemToBag(item, 280, true);
    }
  }

  function triggerTurboLane() {
    state.turboActive = true;
    state.turboTimer = 8.0;
    state.turboMeter = 100;
    Audio.playTurboStart();
    turboBanner.classList.remove('hidden');
    state.shake = 7;
    addPopup('⚡ TURBO LANE! ⚡', zones.scanCenter.x, zones.scanCenter.y - 90, '#38bdf8', 24);
    // If produce is currently waiting on scale, auto-weigh it immediately!
    if (state.activeItem && state.activeItem.category === 'produce' && !state.activeItem.scanned) {
      completeProduceWeigh(state.activeItem, true);
    }
  }

  function breakCombo() {
    state.streak = 0;
    state.multiplier = 1;
    state.comboTimer = 0;
  }

  function smoothCrinkledItem(item) {
    if (!item || !item.crinkled) return;
    item.crinkled = false;
    Audio.playSmooth();
    spawnParticles(item.x, item.y, '#f472b6', 12, 160);
    addPopup('SMOOTHED! ✨', item.x, item.y - 52, '#f472b6', 17);
  }

  function launchItemToBag(item, releaseSpeed, autoTurbo = false) {
    if (state.activeItem === item) state.activeItem = null;
    hidePluPanel();

    // Check fragile velocity!
    const safeLimit = item.maxSafeSpeed || 520;
    const tooFast = item.fragile && !autoTurbo && releaseSpeed > safeLimit;

    if (tooFast) {
      // SHATTER!
      Audio.playShatter();
      state.brokenCount++;
      state.score = Math.max(0, state.score - 150);
      state.cleanupTimer = 1.6;
      state.shake = 16;
      breakCombo();
      setShopperReaction('shocked', null, 3.0);
      cleanupBanner.classList.remove('hidden');
      spawnParticles(zones.bagCenter.x, zones.bagCenter.y, '#ff4757', 24, 300);
      spawnParticles(zones.bagCenter.x, zones.bagCenter.y, '#fef3c7', 16, 260);
      addPopup('💥 SHATTERED! -150', zones.bagCenter.x, zones.bagCenter.y - 45, '#ff4757', 21);

      // Still counts as resolved off the belt so Express stage can complete (with 1-star penalty)
      if (item.category !== 'coupon') state.itemsProcessed++;
      checkStageCompletion();
      return;
    }

    // Successful bagging flight animation
    const fastBag = !item.fragile && !autoTurbo && (performance.now() - item.scannedAt) < 850;
    if (fastBag) {
      const fb = 25 * state.multiplier * (state.turboActive ? 2 : 1);
      state.score += fb;
      addPopup(`FAST BAG +${fb}`, zones.bagCenter.x, zones.bagCenter.y - 54, '#38bdf8', 15);
    } else if (item.fragile) {
      addPopup('GENTLE! ✓', zones.bagCenter.x, zones.bagCenter.y - 54, '#22e58b', 16);
    }

    Audio.playBag(item.fragile);
    state.flyingItems.push({
      item,
      startX: item.x,
      startY: item.y,
      targetX: zones.bagCenter.x + (Math.random() - 0.5) * 34,
      targetY: zones.bagCenter.y + (Math.random() - 0.5) * 18,
      t: 0,
      dur: item.fragile ? 0.28 : 0.19
    });
  }

  function onItemLandedInBag(item) {
    state.bagBounce = 1;
    spawnParticles(zones.bagCenter.x, zones.bagCenter.y, '#22e58b', 10, 140);
    state.baggedIcons.push(item.emoji);
    if (state.baggedIcons.length > 8) state.baggedIcons.shift();
    if (item.category !== 'coupon') {
      state.itemsProcessed++;
    }

    // Filling Bag Capacity + Heavy-on-Fragile Comedy vs Pro Bagger Bonus!
    if (item.category !== 'coupon') {
      if (state.bag.full) {
        // Player tossed another item onto a full bag -> auto-swap first so flow never stalls!
        swapFullBag(true);
      }
      if (item.isHeavy && state.bag.hasFragile && !state.turboActive && !state.gun.active) {
        Audio.playSquish();
        state.bag.squishCount++;
        state.score = Math.max(0, state.score - 75);
        state.shake = 9;
        setShopperReaction('shocked', 'CRUNCH!! Heavy on fragile!! 😱', 2.8);
        spawnParticles(zones.bagCenter.x, zones.bagCenter.y, '#facc15', 16, 200);
        addPopup('💥 SQUISHED! -75', zones.bagCenter.x, zones.bagCenter.y - 76, '#ff4757', 18);
      } else if (item.fragile && state.bag.hasHeavy) {
        const isPenny = state.shopper.data && state.shopper.data.twist === 'pro_bagger';
        const proPts = isPenny ? 250 : 125;
        state.bag.proBags++;
        state.score += proPts;
        setShopperReaction('hype', isPenny ? 'Magnifique! Fragile on top!' : 'Pro bagging skills!', 2.3);
        addPopup(`🏆 PRO BAGGER! +${proPts}`, zones.bagCenter.x, zones.bagCenter.y - 76, '#fde047', 17);
      }

      state.bag.items.push(item);
      if (item.fragile) state.bag.hasFragile = true;
      if (item.isHeavy) state.bag.hasHeavy = true;

      const remainingAfter =
        (state.mode === 'selfcheckout' ? 0 : state.queue.length) +
        state.beltItems.length +
        (state.activeItem ? 1 : 0) +
        state.flyingItems.length;

      if (state.bag.items.length >= state.bag.capacity) {
        if (state.turboActive || state.gun.active || remainingAfter === 0) {
          swapFullBag(true);
        } else {
          state.bag.full = true;
          btnSwapBag.classList.remove('hidden');
        }
      }
    }

    if (state.mode === 'selfcheckout') {
      state.sc.bagWeight += item.weightLbs || 1.0;
      updateKioskReadouts();
      state.sc.itemsSinceGlitch++;
      const remaining = state.beltItems.length + (state.activeItem ? 1 : 0) + state.flyingItems.length;
      if (
        remaining > 1 &&
        !state.turboActive &&
        !state.gun.active &&
        state.sc.scaleGlitchesLeft > 0 &&
        state.sc.itemsSinceGlitch >= 3 &&
        Math.random() < 0.55
      ) {
        state.sc.scaleGlitchesLeft--;
        state.sc.itemsSinceGlitch = 0;
        triggerScaleGlitch('UNEXPECTED ITEM IN BAGGING AREA!');
      } else if (remaining > 0) {
        const sassy = [
          'WEIGHT VERIFIED ✓ — GRAB NEXT ITEM!',
          'NICE SPIN, SHOW-OFF! KEEP GOING!',
          'SUSPICIOUS AMOUNT OF GROCERIES...'
        ];
        setKioskPrompt(sassy[state.itemsProcessed % sassy.length], false);
      }
    }
    checkStageCompletion();
  }

  function checkStageCompletion() {
    if (state.mode === 'express' || state.mode === 'daily') {
      const remaining = state.queue.length + state.beltItems.length + (state.activeItem ? 1 : 0) + state.flyingItems.length;
      if (remaining === 0) {
        finishRun(true);
      }
    } else if (state.mode === 'selfcheckout') {
      const remaining = state.beltItems.length + (state.activeItem ? 1 : 0) + state.flyingItems.length;
      if (remaining === 0 && !state.sc.awaitingPay) {
        openTapToPay();
      }
    }
  }

  function finishRun(cleared) {
    state.screen = 'result';
    Audio.stopMusic();
    hidePluPanel();
    hideAllKioskOverlays();
    turboBanner.classList.add('hidden');
    cleanupBanner.classList.add('hidden');

    // Speedy Sam bonus tip if cleared fast!
    if (cleared && state.shopper.data && state.shopper.data.twist === 'speed_tip' && state.timeLeft > 12) {
      state.score += 250;
    }

    const timeBonus = cleared ? Math.round(state.timeLeft * 40) : 0;
    state.score += timeBonus;

    let stars = 0;
    if (state.mode === 'express' || state.mode === 'daily' || state.mode === 'selfcheckout') {
      const target3 =
        state.mode === 'daily' ? state.dailyMeta.target3Star : state.stage.target3Star;
      if (cleared) {
        stars = 1;
        if (state.brokenCount === 0) stars = 2;
        if (state.brokenCount === 0 && state.score >= target3) stars = 3;
      }
    }

    // Persist records
    if (state.mode === 'express' && state.stage) {
      const prev = saveData.express[state.stage.id] || { stars: 0, score: 0 };
      saveData.express[state.stage.id] = {
        stars: Math.max(prev.stars, stars),
        score: Math.max(prev.score, state.score)
      };
      persistSave(saveData);
    } else if (state.mode === 'selfcheckout' && state.stage) {
      const prev = saveData.selfcheckout[state.stage.id] || { stars: 0, score: 0 };
      saveData.selfcheckout[state.stage.id] = {
        stars: Math.max(prev.stars, stars),
        score: Math.max(prev.score, state.score)
      };
      persistSave(saveData);
    } else if (state.mode === 'rush') {
      saveData.rush.score = Math.max(saveData.rush.score || 0, state.score);
      saveData.rush.wave = Math.max(saveData.rush.wave || 0, state.wave);
      persistSave(saveData);
    } else if (state.mode === 'daily' && state.dailyMeta && cleared) {
      const k = state.dailyMeta.dateKey;
      const prev = saveData.daily[k] || { score: 0, bestTime: 999 };
      saveData.daily[k] = {
        score: Math.max(prev.score, state.score),
        bestTime: Math.min(prev.bestTime, Number(state.elapsed.toFixed(1)))
      };
      persistSave(saveData);
    }

    if (cleared || state.mode === 'rush') Audio.playWin();
    else Audio.playFail();

    // Populate Result Modal
    const badge = document.getElementById('result-badge');
    const title = document.getElementById('result-title');
    const starsEl = document.getElementById('result-stars');
    const nextBtn = document.getElementById('btn-next-stage');

    if (state.mode === 'rush') {
      badge.textContent = 'SHIFT ENDED';
      badge.className = 'result-badge';
      title.textContent = `Reached Wave ${state.wave}!`;
      starsEl.textContent = `🔥 ${state.itemsProcessed} ITEMS`;
      nextBtn.classList.add('hidden');
    } else if (cleared) {
      badge.textContent =
        state.mode === 'daily'
          ? 'DAILY CLEARED'
          : state.mode === 'selfcheckout'
            ? `SELF-CHECK ${state.stage.id} PAID`
            : `EXPRESS ${state.stage.id} CLEARED`;
      badge.className = 'result-badge';
      title.textContent =
        state.mode === 'selfcheckout'
          ? (stars === 3 ? 'Self-Checkout Pro!' : 'Thanks for Shopping!')
          : (stars === 3 ? 'Checkout Legend!' : (stars === 2 ? 'Clean Sweep!' : 'Order Complete!'));
      starsEl.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);

      // Show Next Stage button if more stages remain in Express or Self Check-Out
      if (state.mode === 'express') {
        const idx = Items.EXPRESS_STAGES.findIndex((s) => s.id === state.stage.id);
        if (idx >= 0 && idx < Items.EXPRESS_STAGES.length - 1) {
          nextBtn.classList.remove('hidden');
          nextBtn.onclick = () => startExpressStage(Items.EXPRESS_STAGES[idx + 1]);
        } else {
          nextBtn.classList.add('hidden');
        }
      } else if (state.mode === 'selfcheckout') {
        const idx = Items.SELF_CHECKOUT_STAGES.findIndex((s) => s.id === state.stage.id);
        if (idx >= 0 && idx < Items.SELF_CHECKOUT_STAGES.length - 1) {
          nextBtn.classList.remove('hidden');
          nextBtn.onclick = () => startSelfCheckoutStage(Items.SELF_CHECKOUT_STAGES[idx + 1]);
        } else {
          nextBtn.classList.add('hidden');
        }
      } else {
        nextBtn.classList.add('hidden');
      }
    } else {
      badge.textContent = 'TIME EXPIRED';
      badge.className = 'result-badge fail';
      title.textContent = state.mode === 'selfcheckout' ? 'Store Closed!' : 'Lane Backed Up!';
      starsEl.textContent = '☆☆☆';
      nextBtn.classList.add('hidden');
    }

    document.getElementById('res-items').textContent = state.itemsProcessed;
    document.getElementById('res-streak').textContent = `${state.maxStreak}×`;
    document.getElementById('res-snaps').textContent = state.laserLocks;
    document.getElementById('res-broken').textContent = state.brokenCount;
    document.getElementById('res-time-bonus').textContent = `+${timeBonus}`;
    document.getElementById('res-score').textContent = state.score.toLocaleString();
    if (resStamp) {
      resStamp.textContent = Items.pickReceiptStamp({
        brokenCount: state.brokenCount,
        squishCount: state.bag.squishCount,
        driveBys: state.driveBys,
        zapKills: state.gun.zaps,
        proBags: state.bag.proBags,
        laserLocks: state.laserLocks,
        maxStreak: state.maxStreak,
        mode: state.mode
      });
    }

    resultOverlay.classList.remove('hidden');
    renderMenuCards();
  }

  // ==================== INPUT & GESTURE RECOGNIZER ====================
  function getPointerPos(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function inRect(x, y, r) {
    return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  }

  function computeReleaseSpeed() {
    const samples = state.pointer.samples;
    if (samples.length < 2) return 0;
    const now = samples[samples.length - 1];
    let first = samples[0];
    for (let i = samples.length - 1; i >= 0; i--) {
      if (now.t - samples[i].t >= 65) {
        first = samples[i];
        break;
      }
    }
    const dt = Math.max(0.016, (now.t - first.t) / 1000);
    return Math.hypot(now.x - first.x, now.y - first.y) / dt;
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (state.screen !== 'playing') return;
    if (state.sc.scaleAlertActive || state.sc.attendantPending || state.sc.awaitingPay) return;
    Audio.init();
    canvas.setPointerCapture(e.pointerId);
    const pos = getPointerPos(e);
    const p = state.pointer;
    p.down = true;
    p.x = p.startX = p.lastX = pos.x;
    p.y = p.startY = p.lastY = pos.y;
    p.samples = [{ x: pos.x, y: pos.y, t: performance.now() }];
    p.mode = null;
    p.item = null;

    // 0. If Bag is FULL and user clicks directly on the Bagging Zone -> instant swap!
    if (state.bag.full && inRect(pos.x, pos.y, zones.bag)) {
      swapFullBag(false);
      p.down = false;
      return;
    }

    // 0b. TWO-PHASE HANDHELD SCAN GUN INTERACTIONS
    if (state.gun.phase === 'prep') {
      p.mode = 'gun-prep';
      tryFlipAt(pos.x, pos.y);
      return;
    }
    if (state.gun.phase === 'blast') {
      p.mode = 'gun-paint';
      state.gun.painting = true;
      state.gun.sweepChain = 0;
      state.gun.paintX = pos.x;
      state.gun.paintY = pos.y;
      state.gun.laserTrail.push({ x: pos.x, y: pos.y, life: 0.28, maxLife: 0.28 });
      sweepLaserAt(pos.x, pos.y);
      return;
    }

    // 1. Check belt / shopping cart items (in self-checkout, top-of-pile first!)
    if (state.mode === 'selfcheckout') {
      const hitR = Math.max(46, getCartItemScale() * 1.02);
      for (let i = state.beltItems.length - 1; i >= 0; i--) {
        const it = state.beltItems[i];
        const d = Math.hypot(pos.x - it.x, pos.y - it.y);
        if (d < hitR) {
          p.item = it;
          p.mode = 'grab-belt';
          jostleCartAround(it.x, it.y);
          return;
        }
      }
    } else {
      for (let i = 0; i < state.beltItems.length; i++) {
        const it = state.beltItems[i];
        const d = Math.hypot(pos.x - it.x, pos.y - it.y);
        if (d < 56) {
          p.item = it;
          p.mode = it.category === 'divider' ? 'drag-divider' : 'grab-belt';
          Audio.playGrab();
          return;
        }
      }
    }

    // 2. Check active item in Scan Zone
    if (state.activeItem && inRect(pos.x, pos.y, zones.scan)) {
      const it = state.activeItem;
      if (it.scanned) {
        p.mode = 'drag-scanned';
        p.item = it;
      } else if (it.category !== 'produce') {
        // Double-tap check for crinkled items
        const now = performance.now();
        if (it.crinkled && now - p.lastTapTime < 340) {
          smoothCrinkledItem(it);
        }
        p.lastTapTime = now;
        p.mode = 'rotate';
        p.item = it;
        p.rubDir = 0;
        p.rubFlips = 0;
        p.rubTime = now;
        it.angVelX = 0;
        it.angVelY = 0;
      }
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    const p = state.pointer;
    if (!p.down || state.screen !== 'playing') return;
    const pos = getPointerPos(e);
    const dx = pos.x - p.lastX;
    const dy = pos.y - p.lastY;
    p.lastX = p.x;
    p.lastY = p.y;
    p.x = pos.x;
    p.y = pos.y;
    const now = performance.now();
    p.samples.push({ x: pos.x, y: pos.y, t: now });
    if (p.samples.length > 8) p.samples.shift();

    if (p.mode === 'gun-prep') {
      tryFlipAt(pos.x, pos.y);
      return;
    }
    if (p.mode === 'gun-paint' && state.gun.phase === 'blast') {
      // Interpolate along fast swipes so painting the laser beam NEVER skips an aligned barcode!
      const dist = Math.hypot(dx, dy);
      const steps = Math.max(1, Math.min(8, Math.ceil(dist / 16)));
      for (let s = 1; s <= steps; s++) {
        const ix = p.lastX + (dx * s) / steps;
        const iy = p.lastY + (dy * s) / steps;
        state.gun.laserTrail.push({ x: ix, y: iy, life: 0.28, maxLife: 0.28 });
        sweepLaserAt(ix, iy);
      }
      state.gun.paintX = pos.x;
      state.gun.paintY = pos.y;
      return;
    }

    if (p.mode === 'grab-belt' || p.mode === 'drag-divider') {
      p.item.x = pos.x;
      p.item.y = pos.y;

      // ⚡ DRIVE-BY SCAN TRICK SHOT: whipping an aligned item straight across the laser scans it mid-drag!
      if (
        p.mode === 'grab-belt' &&
        !state.activeItem &&
        state.jamTimer <= 0 &&
        p.item.category !== 'produce' &&
        p.item.category !== 'divider' &&
        !p.item.crinkled &&
        inRect(pos.x, pos.y, zones.scan) &&
        Math.hypot(pos.x - zones.scanCenter.x, pos.y - zones.scanCenter.y) < 115
      ) {
        const align = R3D.getBarcodeAlignment(p.item);
        const speedNow = computeReleaseSpeed();
        if (align.angleDeg <= (state.turboActive ? 54 : 44) && speedNow > 140) {
          const idx = state.beltItems.indexOf(p.item);
          if (idx >= 0) state.beltItems.splice(idx, 1);
          refillBelt();
          p.item.scanned = true;
          p.item.grabbedAt = performance.now();
          p.item.scannedAt = performance.now();
          state.activeItem = p.item;
          state.driveBys++;
          state.scanFlash = 1;
          Audio.playDriveBy();
          registerSuccessfulScan(p.item, '⚡ DRIVE-BY!', 200);
          setShopperReaction('hype', 'INSANE DRIVE-BY SCAN!! ⚡', 2.8);
          // Seamlessly transition into drag-scanned so the same swipe carries it right into the bag!
          p.mode = 'drag-scanned';
        }
      }
    } else if (p.mode === 'rotate' && p.item) {
      // Cleanup slowdown reduces spin speed slightly when spilled
      const slow = state.cleanupTimer > 0 ? 0.55 : 1.0;
      R3D.rotateItemByDrag(p.item, dx * slow, dy * slow);
      p.item.angVelY = dx * 0.28 * slow;
      p.item.angVelX = dy * 0.28 * slow;

      // Rub-to-smooth gesture detection for crinkled items
      if (p.item.crinkled && Math.abs(dx) > 4) {
        const dir = Math.sign(dx);
        if (p.rubDir !== 0 && dir !== p.rubDir && now - p.rubTime < 550) {
          p.rubFlips++;
          p.rubTime = now;
          if (p.rubFlips >= 2) {
            smoothCrinkledItem(p.item);
            p.rubFlips = 0;
          }
        }
        p.rubDir = dir;
      }
    } else if (p.mode === 'drag-scanned' && p.item) {
      p.item.x = pos.x;
      p.item.y = pos.y;
    }
  });

  function tryFlipAt(x, y) {
    if (state.gun.phase !== 'prep') return;
    if (state.activeItem && Math.hypot(x - state.activeItem.x, y - state.activeItem.y) < 88) {
      flipItemForGun(state.activeItem);
      return;
    }
    const hitR = state.mode === 'selfcheckout' ? Math.max(48, getCartItemScale() * 1.05) : 58;
    for (let i = state.beltItems.length - 1; i >= 0; i--) {
      const it = state.beltItems[i];
      if (Math.hypot(x - it.x, y - it.y) < hitR) {
        flipItemForGun(it);
        return;
      }
    }
  }

  function onPointerUp() {
    const p = state.pointer;
    if (!p.down) return;
    p.down = false;

    if (p.mode === 'gun-paint') {
      state.gun.painting = false;
      state.gun.sweepChain = 0;
      p.mode = null;
      p.item = null;
      return;
    }
    if (p.mode === 'gun-prep') {
      p.mode = null;
      p.item = null;
      return;
    }

    const speed = computeReleaseSpeed();
    const dxTotal = p.x - p.startX;
    const dyTotal = p.y - p.startY;

    if (p.mode === 'drag-divider' && p.item) {
      const idx = state.beltItems.indexOf(p.item);
      const swipedUp = dyTotal < -45 || inRect(p.x, p.y, zones.dividerTray);
      const droppedOnScan = inRect(p.x, p.y, zones.scan);
      if (swipedUp && idx >= 0) {
        state.beltItems.splice(idx, 1);
        clearDividerBar(p.item);
        refillBelt();
      } else if (droppedOnScan && idx >= 0) {
        state.beltItems.splice(idx, 1);
        activateItemOnScanner(p.item);
      }
    } else if (p.mode === 'grab-belt' && p.item) {
      const idx = state.beltItems.indexOf(p.item);
      // In Self Check-Out, dropping an UNSCANNED item directly into the bagging scale triggers the classic alert!
      if (state.mode === 'selfcheckout' && inRect(p.x, p.y, zones.bag)) {
        triggerScaleGlitch('UNSCANNED ITEM IN BAGGING AREA!');
        p.mode = null;
        p.item = null;
        return;
      }
      const quickTapOrSwipe =
        inRect(p.x, p.y, zones.scan) ||
        (!isPortrait && dxTotal > 38) ||
        (isPortrait && dyTotal > 34) ||
        (Math.hypot(dxTotal, dyTotal) < 16); // quick-tap grab convenience!

      if (quickTapOrSwipe && !state.activeItem && idx >= 0) {
        state.beltItems.splice(idx, 1);
        activateItemOnScanner(p.item);
        if (state.mode === 'selfcheckout') {
          setKioskPrompt(
            p.item.category === 'produce'
              ? `WEIGHING ${p.item.shortLabel} — ENTER PLU ${p.item.plu}`
              : `ORIENT ${p.item.shortLabel} BARCODE TOWARD LASER`,
            false
          );
        }
        refillBelt();
      } else if (quickTapOrSwipe && state.activeItem && state.mode === 'selfcheckout') {
        Audio.playError();
        setKioskPrompt('PLEASE PLACE CURRENT ITEM IN BAGGING AREA FIRST!', true);
      }
    } else if (p.mode === 'drag-scanned' && p.item) {
      const towardBag = isPortrait
        ? (inRect(p.x, p.y, zones.bag) || dyTotal > 48)
        : (inRect(p.x, p.y, zones.bag) || dxTotal > 52);

      if (towardBag) {
        launchItemToBag(p.item, speed, false);
      } else {
        // Snap smoothly back to scanner center
        p.item.x = zones.scanCenter.x;
        p.item.y = zones.scanCenter.y;
      }
    }

    p.mode = null;
    p.item = null;
  }

  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);

  // Mouse wheel rotation on desktop!
  canvas.addEventListener('wheel', (e) => {
    if (state.screen !== 'playing' || !state.activeItem || state.activeItem.scanned) return;
    if (state.activeItem.category === 'produce') return;
    e.preventDefault();
    const dx = e.shiftKey ? 0 : e.deltaY * 0.45;
    const dy = e.shiftKey ? e.deltaY * 0.45 : 0;
    R3D.rotateItemByDrag(state.activeItem, dx, dy);
  }, { passive: false });

  // Keyboard support (Rotation + PLU digits + Space smooth/bag)
  window.addEventListener('keydown', (e) => {
    state.keysDown[e.code] = true;
    if (state.screen !== 'playing') return;

    // Scan Gun & Bag Swap quick hotkeys
    if (e.code === 'KeyG' && (state.gun.ready || state.gun.phase === 'prep')) {
      activateScanGun();
      return;
    }
    if (e.code === 'Space' && state.gun.phase === 'prep') {
      e.preventDefault();
      startBlastPhase();
      return;
    }
    if (e.code === 'KeyB' && state.bag.full) {
      swapFullBag(false);
      return;
    }

    // Self Check-Out keyboard shortcuts for kiosk prompts (Space / Enter)
    if (e.code === 'Space' || e.code === 'Enter') {
      if (state.sc.awaitingPay) {
        e.preventDefault();
        completeTapToPay();
        return;
      }
      if (state.sc.scaleAlertActive) {
        e.preventDefault();
        resolveScaleGlitch();
        return;
      }
      if (state.sc.attendantPending) {
        e.preventDefault();
        handleWaveClerk();
        return;
      }
    }

    // Produce PLU numeric keys
    if (state.activeItem && state.activeItem.category === 'produce' && !state.activeItem.scanned) {
      if (e.key >= '0' && e.key <= '9') {
        handlePluDigit(e.key);
        return;
      }
      if (e.key === 'Backspace') {
        state.activeItem.pluEntered = state.activeItem.pluEntered.slice(0, -1);
        renderPluDigits(state.activeItem.pluEntered);
        return;
      }
      if (e.key === 'Escape') {
        state.activeItem.pluEntered = '';
        renderPluDigits('');
        return;
      }
    }

    if (e.code === 'Space' && state.activeItem) {
      e.preventDefault();
      if (state.activeItem.crinkled && !state.activeItem.scanned) {
        smoothCrinkledItem(state.activeItem);
      } else if (state.activeItem.scanned) {
        // Shift+Space = gentle bag for fragile, bare Space = fast flick!
        const speed = e.shiftKey ? 220 : (state.activeItem.fragile ? 320 : 620);
        launchItemToBag(state.activeItem, speed, false);
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    state.keysDown[e.code] = false;
  });

  // PLU keypad click buttons
  document.getElementById('plu-grid').addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn.dataset.digit !== undefined) {
      handlePluDigit(btn.dataset.digit);
    } else if (btn.dataset.action === 'clear' && state.activeItem) {
      state.activeItem.pluEntered = '';
      renderPluDigits('');
    } else if (btn.dataset.action === 'back' && state.activeItem) {
      state.activeItem.pluEntered = state.activeItem.pluEntered.slice(0, -1);
      renderPluDigits(state.activeItem.pluEntered);
    }
  });

  // ==================== UPDATE LOOP ====================
  function update(dt) {
    if (state.screen !== 'playing') return;

    // Hitstop micro-freeze on crisp SNAP / DRIVE-BY / ZAP hits (feels super punchy!)
    if (state.hitstopTimer > 0) {
      state.hitstopTimer = Math.max(0, state.hitstopTimer - dt);
      // Still animate shockwaves/beams smoothly during hitstop
      for (let i = state.shockwaves.length - 1; i >= 0; i--) {
        const sw = state.shockwaves[i];
        sw.life -= dt;
        sw.r = sw.maxR * (1 - Math.max(0, sw.life / sw.maxLife));
        if (sw.life <= 0) state.shockwaves.splice(i, 1);
      }
      return;
    }

    state.elapsed += dt;
    state.timeLeft = Math.max(0, state.timeLeft - dt);
    state.beltOffset = (state.beltOffset + dt * (state.turboActive ? 94 : 46)) % 36;

    // Adaptive funky music intensity driven live by combo & Turbo state!
    const musicLvl = state.turboActive || state.gun.active ? 3 : (state.multiplier >= 4 ? 2 : (state.multiplier >= 2 ? 1 : 0));
    Audio.setMusicIntensity(musicLvl);

    // Two-Phase Handheld Scan Gun countdown (Phase 1: Prep -> Phase 2: Blast!)
    if (state.gun.active) {
      state.gun.timer -= dt;
      if (state.gun.phase === 'prep' && state.gun.timer <= 0) {
        startBlastPhase();
      } else if (state.gun.phase === 'blast' && state.gun.timer <= 0) {
        endScanGun(true);
      } else {
        updateScanGunUI();
      }
    }

    // Decay painted laser trail points
    for (let i = state.gun.laserTrail.length - 1; i >= 0; i--) {
      state.gun.laserTrail[i].life -= dt;
      if (state.gun.laserTrail[i].life <= 0) state.gun.laserTrail.splice(i, 1);
    }

    // Animate 3D barcode-up flip transitions smoothly right inside cart/belt/scanner!
    for (const it of [...state.beltItems, ...(state.activeItem ? [state.activeItem] : [])]) {
      if (it.flipTargetQuat) {
        it.flipT = Math.min(1, (it.flipT || 0) + dt / 0.14);
        it.quat = R3D.quatNlerp(it.quat, it.flipTargetQuat, Math.min(1, dt * 22));
        if (it.flipT >= 1) {
          it.quat = it.flipTargetQuat;
          it.flipTargetQuat = null;
        }
      }
    }

    // Live Conveyor Pile-Up Pressure (in conveyor belt modes!)
    if (state.mode !== 'selfcheckout') {
      const backedUp = state.beltItems.length >= 4 && state.queue.length > 0;
      state.beltPressure = backedUp
        ? Math.min(1, state.beltPressure + dt * 0.65)
        : Math.max(0, state.beltPressure - dt * 1.4);
    } else {
      state.beltPressure = 0;
    }

    // Expressive Shopper animation & impatience check
    const sh = state.shopper;
    if (sh.data) {
      sh.bobPhase += dt * (state.turboActive ? 11 : (state.multiplier >= 2 ? 7 : 4.2));
      if (sh.moodTimer > 0) {
        sh.moodTimer -= dt;
        if (sh.moodTimer <= 0) sh.mood = 'idle';
      }
      if (sh.speechTimer > 0) sh.speechTimer -= dt;
      if (sh.mood === 'idle' && (state.timeLeft < 11 || state.beltPressure > 0.72)) {
        setShopperReaction('impatient', null, 2.2);
      }
    }

    // Decay shockwaves & zap laser beams
    for (let i = state.shockwaves.length - 1; i >= 0; i--) {
      const sw = state.shockwaves[i];
      sw.life -= dt;
      sw.r = sw.maxR * (1 - Math.max(0, sw.life / sw.maxLife));
      if (sw.life <= 0) state.shockwaves.splice(i, 1);
    }
    for (let i = state.zapBeams.length - 1; i >= 0; i--) {
      state.zapBeams[i].life -= dt;
      if (state.zapBeams[i].life <= 0) state.zapBeams.splice(i, 1);
    }

    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 42);
    if (state.bagBounce > 0) state.bagBounce = Math.max(0, state.bagBounce - dt * 5);
    if (state.scanFlash > 0) state.scanFlash = Math.max(0, state.scanFlash - dt * 3.5);
    if (state.sc.cartRattle > 0) state.sc.cartRattle = Math.max(0, state.sc.cartRattle - dt * 4.5);

    // Self Check-Out "Bring Your Own Bag?" pop-bonus window
    if (state.mode === 'selfcheckout' && !state.sc.awaitingPay) {
      if (!state.sc.ownBagOffered && state.elapsed >= 2.2) {
        state.sc.ownBagOffered = true;
        state.sc.ownBagTimer = 6.0;
        btnOwnBag.classList.remove('hidden');
      }
      if (state.sc.ownBagTimer > 0) {
        state.sc.ownBagTimer -= dt;
        if (state.sc.ownBagTimer <= 0) {
          btnOwnBag.classList.add('hidden');
        }
      }
    }

    if (state.cleanupTimer > 0) {
      state.cleanupTimer = Math.max(0, state.cleanupTimer - dt);
      if (state.cleanupTimer === 0) cleanupBanner.classList.add('hidden');
    }
    if (state.jamTimer > 0) {
      state.jamTimer = Math.max(0, state.jamTimer - dt);
    }

    // Turbo Lane countdown
    if (state.turboActive) {
      state.turboTimer -= dt;
      state.turboMeter = Math.max(0, (state.turboTimer / 8.0) * 100);
      if (state.turboTimer <= 0) {
        state.turboActive = false;
        state.turboMeter = 0;
        turboBanner.classList.add('hidden');
      }
    }

    // Combo decay timer
    if (state.streak > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) {
        breakCombo();
      }
    }

    // Rush Hour Coupon Clipper spawns
    if (state.mode === 'rush' && state.wave >= 2) {
      state.couponCooldown -= dt;
      if (state.couponCooldown <= 0 && state.beltItems.length < 4) {
        state.couponCooldown = 12 + Math.random() * 6;
        const coupon = Items.makeItemInstance('coupon');
        const pos = getBeltSlotPos(state.beltItems.length);
        coupon.x = pos.x;
        coupon.y = pos.y - 30;
        state.beltItems.push(coupon);
        addPopup('🎟️ BONUS COUPON!', pos.x, pos.y - 25, '#facc15', 15);
      }
    }

    // Smoothly glide belt or shopping cart items into their positions & tick coupon expiry
    for (let i = state.beltItems.length - 1; i >= 0; i--) {
      const it = state.beltItems[i];
      if (state.pointer.down && state.pointer.item === it) continue;
      if (state.mode === 'selfcheckout') {
        it.cartJostleX = (it.cartJostleX || 0) * Math.pow(0.84, dt * 60);
        it.cartJostleY = (it.cartJostleY || 0) * Math.pow(0.84, dt * 60);
        const target = getCartItemPos(it);
        it.x += (target.x - it.x) * Math.min(1, dt * 12);
        it.y += (target.y - it.y) * Math.min(1, dt * 12);
      } else {
        const target = getBeltSlotPos(i);
        // Live conveyor pile-up compression & rattle when belt backs up!
        const press = state.beltPressure;
        const jitterX = press > 0.25 ? Math.sin(state.elapsed * 28 + i * 2.1) * press * 3.5 : 0;
        const jitterY = press > 0.25 ? Math.cos(state.elapsed * 24 + i * 1.7) * press * 2.5 : 0;
        const pushForward = press * (isPortrait ? 8 : 10);
        const tx = target.x + (isPortrait ? pushForward : 0) + jitterX;
        const ty = target.y + (isPortrait ? 0 : pushForward) + jitterY;
        it.x += (tx - it.x) * Math.min(1, dt * 10);
        it.y += (ty - it.y) * Math.min(1, dt * 10);
      }

      if (it.couponLife !== null) {
        it.couponLife -= dt;
        if (it.couponLife <= 0) {
          state.beltItems.splice(i, 1);
          refillBelt();
        }
      }
    }

    // Active item rotation inertia, keyboard spin & laser barcode detection
    const active = state.activeItem;
    if (active) {
      // Smoothly return to scan center when not being dragged to bag
      if (!(state.pointer.down && state.pointer.mode === 'drag-scanned')) {
        active.x += (zones.scanCenter.x - active.x) * Math.min(1, dt * 14);
        active.y += (zones.scanCenter.y - active.y) * Math.min(1, dt * 14);
      }

      if (!active.scanned && active.category !== 'produce') {
        // Keyboard spin controls
        const spinSpd = 210 * dt * (state.cleanupTimer > 0 ? 0.6 : 1);
        let kx = 0, ky = 0;
        if (state.keysDown.KeyA || state.keysDown.ArrowLeft || state.keysDown.KeyQ) kx -= spinSpd;
        if (state.keysDown.KeyD || state.keysDown.ArrowRight || state.keysDown.KeyE) kx += spinSpd;
        if (state.keysDown.KeyW || state.keysDown.ArrowUp) ky -= spinSpd;
        if (state.keysDown.KeyS || state.keysDown.ArrowDown) ky += spinSpd;
        if (kx !== 0 || ky !== 0) {
          R3D.rotateItemByDrag(active, kx, ky);
        }

        const align = R3D.getBarcodeAlignment(active);
        const lockCone = state.turboActive ? 42 : 27;

        // Angular inertia + magnetic spin-and-catch damping near alignment sweet-spot
        if (!(state.pointer.down && state.pointer.mode === 'rotate')) {
          if (Math.abs(active.angVelX) > 0.02 || Math.abs(active.angVelY) > 0.02) {
            R3D.rotateItemByDrag(active, active.angVelY, active.angVelX);
            const damp = align.angleDeg < 44 ? 0.58 : 0.90;
            active.angVelX *= Math.pow(damp, dt * 60);
            active.angVelY *= Math.pow(damp, dt * 60);
          }
        }

        // Snappier Laser Lock Detection (55ms catch so flick-spinning feels electric!)
        if (state.jamTimer <= 0 && align.angleDeg <= lockCone) {
          if (active.crinkled) {
            // Buzz error if player tries to scan crinkled barcode before smoothing
            if (!active.hadFalseBuzz || active.alignHold === 0) {
              Audio.playError();
              active.hadFalseBuzz = true;
              addPopup('CRINKLED! RUB OR 2×TAP!', active.x, active.y - 68, '#f472b6', 15);
            }
            active.alignHold = 0.01;
          } else {
            active.alignHold += dt;
            if (active.alignHold >= 0.055) {
              active.scanned = true;
              active.scannedAt = performance.now();
              state.scanFlash = 1;
              Audio.playScanBeep(state.streak, state.turboActive);
              registerSuccessfulScan(active);
            }
          }
        } else {
          active.alignHold = 0;
        }
      }
    }

    // Update flying bagged items
    for (let i = state.flyingItems.length - 1; i >= 0; i--) {
      const f = state.flyingItems[i];
      f.t += dt / f.dur;
      const ease = 1 - Math.pow(1 - Math.min(1, f.t), 3);
      f.item.x = f.startX + (f.targetX - f.startX) * ease;
      f.item.y = f.startY + (f.targetY - f.startY) * ease - Math.sin(ease * Math.PI) * 34;
      f.item.scale = 1 - ease * 0.55;
      if (f.t >= 1) {
        state.flyingItems.splice(i, 1);
        onItemLandedInBag(f.item);
      }
    }

    // Update particles & floating popups
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 420 * dt;
      pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.popups.length - 1; i >= 0; i--) {
      const pop = state.popups[i];
      pop.y += pop.vy * dt;
      pop.life -= dt;
      if (pop.life <= 0) state.popups.splice(i, 1);
    }

    // Check timer expiry
    if (state.timeLeft <= 0) {
      finishRun(false);
    }

    updateHud();
  }

  function updateHud() {
    hudTimer.textContent = state.timeLeft.toFixed(1);
    timerBox.classList.toggle('urgent', state.timeLeft <= 10);

    if (state.mode === 'rush') {
      hudProgress.textContent = Math.max(0, state.wave - 1);
    } else {
      const left = Math.max(0, state.totalGoalItems - state.itemsProcessed);
      hudProgress.textContent = left;
    }

    hudScore.textContent = state.score.toLocaleString();
    const totalMult = state.multiplier * (state.turboActive ? 2 : 1);
    hudComboBadge.textContent = `${totalMult}×`;
    hudComboBadge.className = 'combo-badge';
    if (state.turboActive) hudComboBadge.classList.add('turbo');
    else if (state.multiplier >= 4) hudComboBadge.classList.add('fire');
    else if (state.multiplier >= 2) hudComboBadge.classList.add('hot');

    const comboPct = state.streak > 0 ? Math.max(0, (state.comboTimer / state.comboMax) * 100) : 0;
    comboBar.style.width = `${comboPct}%`;
    turboBar.style.width = `${state.turboMeter}%`;
    turboLabel.textContent = state.turboActive ? `TURBO ${state.turboTimer.toFixed(1)}s` : 'TURBO';
  }

  // ==================== RENDER PLAYFIELD ====================
  function render() {
    ctx.save();
    if (state.shake > 0.3) {
      ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    }

    // Countertop background
    ctx.fillStyle = '#141d29';
    ctx.fillRect(0, 0, W, H);

    // Subtle tile grid texture
    ctx.strokeStyle = 'rgba(255,255,255,0.03)';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 48) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 0; y < H; y += 48) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }

    if (state.mode === 'selfcheckout') {
      drawShoppingCartZone();
    } else {
      drawConveyorZone();
    }
    drawScannerZone();
    drawBaggingZone();
    drawDividerTray();
    drawShopperPortrait();

    // Draw items on conveyor belt OR piled inside shopping cart (with Barcode-Up visual shimmer!)
    if (state.mode === 'selfcheckout') {
      const cartItemScale = getCartItemScale();
      for (let i = 0; i < state.beltItems.length; i++) {
        const it = state.beltItems[i];
        if (state.pointer.down && state.pointer.item === it) continue;
        R3D.drawItem3D(ctx, it, it.x, it.y, cartItemScale, {
          showBadges: i >= state.beltItems.length - 3,
          showBarcodeShimmer: true,
          noShadow: true
        });
      }
    } else {
      for (let i = state.beltItems.length - 1; i >= 0; i--) {
        const it = state.beltItems[i];
        if (state.pointer.down && state.pointer.item === it) continue;
        R3D.drawItem3D(ctx, it, it.x, it.y, isPortrait ? 30 : 38, {
          showBadges: true,
          showBarcodeShimmer: true
        });
      }
    }

    // Draw active item in Scan Zone
    if (state.activeItem) {
      const it = state.activeItem;
      const align = R3D.getBarcodeAlignment(it);
      const lockCone = state.turboActive ? 42 : 27;
      let hl = null;
      if (!it.scanned && it.category !== 'produce') {
        if (align.angleDeg <= lockCone) hl = 'locked';
        else if (align.angleDeg <= 56) hl = 'near';
      }
      const itemScale = Math.min(zones.scan.w, zones.scan.h) * (isPortrait ? 0.23 : 0.22);
      drawLaserOverlay(it, align, hl, itemScale);
      R3D.drawItem3D(ctx, it, it.x, it.y, itemScale, { highlightState: hl, showBadges: true });

      // Fragile velocity meter ring while dragging a scanned fragile item!
      if (state.pointer.down && state.pointer.mode === 'drag-scanned' && it.fragile) {
        drawFragileSpeedGauge(it, computeReleaseSpeed());
      }

      // Scanned direction prompt
      if (it.scanned && !state.pointer.down) {
        const arrow = isPortrait ? '↓ FLICK DOWN TO BAG ↓' : '→ FLICK RIGHT TO BAG →';
        const label = it.fragile ? (isPortrait ? '↓ SLIDE GENTLY DOWN ↓' : '→ SLIDE GENTLY TO BAG →') : arrow;
        R3D.drawPill(ctx, it.x, it.y + itemScale * 1.18, label, it.fragile ? '#ffb830' : '#22e58b', '#06150e');
      }
    }

    // Draw currently dragged belt/divider item on top
    if (state.pointer.down && (state.pointer.mode === 'grab-belt' || state.pointer.mode === 'drag-divider') && state.pointer.item) {
      const dragScale = state.mode === 'selfcheckout' ? Math.max(54, getCartItemScale() * 1.08) : 48;
      R3D.drawItem3D(ctx, state.pointer.item, state.pointer.item.x, state.pointer.item.y, dragScale, { showBadges: true });
    }

    // Flying items entering bag
    for (const f of state.flyingItems) {
      R3D.drawItem3D(ctx, f.item, f.item.x, f.item.y, 52 * f.item.scale, { noShadow: true });
    }

    // Expanding radial laser shockwaves
    for (const sw of state.shockwaves) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, sw.life / sw.maxLife) * 0.85;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Handheld Scan Gun Zap Laser Beams!
    for (const zb of state.zapBeams) {
      ctx.save();
      const a = Math.max(0, zb.life / zb.maxLife);
      ctx.globalAlpha = a;
      ctx.strokeStyle = '#ff3b4e';
      ctx.lineWidth = 8 * a;
      ctx.shadowColor = '#ff3b4e';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.moveTo(zb.x1, zb.y1);
      ctx.lineTo(zb.x2, zb.y2);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5 * a;
      ctx.stroke();
      ctx.restore();
    }

    // Two-Phase Scan Gun overlays (Phase 1: Flip Reticles · Phase 2: Target Locks + Painted Laser Beam!)
    if (state.gun.active) {
      const targets = [...state.beltItems, ...(state.activeItem && !state.activeItem.scanned ? [state.activeItem] : [])];
      ctx.save();
      for (const it of targets) {
        if (it.category === 'divider') continue;
        const ready = R3D.isBarcodeUpForGun(it);
        const rPulse = (state.mode === 'selfcheckout' ? 30 : 28) + Math.sin(state.elapsed * 14) * 3;
        if (state.gun.phase === 'prep') {
          if (!ready) {
            ctx.strokeStyle = '#ffb830';
            ctx.lineWidth = 2.4;
            ctx.setLineDash([5, 4]);
            ctx.beginPath();
            ctx.arc(it.x, it.y, rPulse, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
            R3D.drawPill(ctx, it.x, it.y + rPulse + 9, it.crinkled ? '✨ RUB' : '↻ FLIP', '#ffb830', '#1c1102');
          } else {
            R3D.drawPill(ctx, it.x, it.y + rPulse + 9, 'UP ✓', '#22e58b', '#052014');
          }
        } else if (state.gun.phase === 'blast') {
          if (ready) {
            ctx.strokeStyle = '#ff4757';
            ctx.lineWidth = 2.8;
            ctx.setLineDash([6, 4]);
            ctx.beginPath();
            ctx.arc(it.x, it.y, rPulse, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
            R3D.drawPill(ctx, it.x, it.y + rPulse + 9, '🎯 ZAP!', '#ff4757', '#ffffff');
          } else {
            ctx.strokeStyle = 'rgba(148,163,184,0.45)';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(it.x, it.y, rPulse * 0.78, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      }

      // Painted glowing laser ribbon trail across the cart/belt!
      const trail = state.gun.laserTrail;
      if (trail.length > 1) {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 1; i < trail.length; i++) {
          const a = trail[i - 1];
          const b = trail[i];
          const alpha = Math.max(0, b.life / b.maxLife);
          ctx.strokeStyle = `rgba(255, 59, 78, ${alpha * 0.85})`;
          ctx.lineWidth = 12 * alpha;
          ctx.shadowColor = '#ff3b4e';
          ctx.shadowBlur = 16;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
          ctx.shadowBlur = 0;
          ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.9})`;
          ctx.lineWidth = 3.2 * alpha;
          ctx.stroke();
        }
      }

      // Live volumetric beam from handheld gun dock straight to pointer tip while painting!
      if (state.gun.phase === 'blast' && state.gun.painting) {
        const gx = zones.scan.x + zones.scan.w - 70;
        const gy = zones.scan.y + 32;
        ctx.strokeStyle = 'rgba(255, 59, 78, 0.92)';
        ctx.lineWidth = 6;
        ctx.shadowColor = '#ff3b4e';
        ctx.shadowBlur = 20;
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(state.gun.paintX, state.gun.paintY);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.shadowBlur = 0;

        // Blazing laser tip reticle
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(state.gun.paintX, state.gun.paintY, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ff3b4e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(state.gun.paintX, state.gun.paintY, 14, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Particles
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating score popups (solid readability for first 65% of life, then clean fade)
    for (const pop of state.popups) {
      ctx.save();
      const frac = pop.life / pop.maxLife;
      ctx.globalAlpha = frac > 0.35 ? 1 : Math.max(0, frac / 0.35);
      ctx.font = `900 ${pop.size}px Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const tw = ctx.measureText(pop.text).width;
      ctx.fillStyle = 'rgba(8, 14, 22, 0.86)';
      R3D.roundRect(ctx, pop.x - tw / 2 - 12, pop.y - pop.size * 0.72, tw + 24, pop.size * 1.44, 999);
      ctx.fill();
      ctx.strokeStyle = pop.color;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y + 0.5);
      ctx.restore();
    }

    ctx.restore();
  }

  function drawConveyorZone() {
    const b = zones.belt;
    ctx.save();
    // Chrome guard rail outer housing
    ctx.fillStyle = '#243244';
    R3D.roundRect(ctx, b.x, b.y, b.w, b.h, 16);
    ctx.fill();
    ctx.strokeStyle = '#3b4e68';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Inner dark rubber conveyor surface
    const pad = 8;
    ctx.save();
    R3D.roundRect(ctx, b.x + pad, b.y + pad, b.w - pad * 2, b.h - pad * 2, 11);
    ctx.clip();
    ctx.fillStyle = '#0f141c';
    ctx.fillRect(b.x + pad, b.y + pad, b.w - pad * 2, b.h - pad * 2);

    // Moving rubber belt slats
    ctx.strokeStyle = state.turboActive ? 'rgba(56,189,248,0.28)' : 'rgba(255,255,255,0.07)';
    ctx.lineWidth = 3;
    if (isPortrait) {
      for (let x = b.x - 36 + state.beltOffset; x < b.x + b.w + 36; x += 36) {
        ctx.beginPath();
        ctx.moveTo(x, b.y + pad);
        ctx.lineTo(x, b.y + b.h - pad);
        ctx.stroke();
      }
    } else {
      for (let y = b.y - 36 + state.beltOffset; y < b.y + b.h + 36; y += 36) {
        ctx.beginPath();
        ctx.moveTo(b.x + pad, y);
        ctx.lineTo(b.x + b.w - pad, y);
        ctx.stroke();
      }
    }
    ctx.restore();

    // Belt header badge + live pile-up bumper bar!
    const queued = state.queue.length + state.beltItems.length;
    ctx.fillStyle = state.beltPressure > 0.45 ? '#ffb830' : '#94a3b8';
    ctx.font = '800 11px JetBrains Mono, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(
      state.beltPressure > 0.55 ? `⚠ PILING UP! (${queued})` : `🛒 CART BELT (${queued})`,
      b.x + 14,
      b.y + 22
    );

    // Front metallic bumper stopper (pulses amber when items pile up against it)
    const bumperCol = state.beltPressure > 0.45 ? '#ffb830' : '#475569';
    ctx.fillStyle = bumperCol;
    if (isPortrait) {
      ctx.fillRect(b.x + b.w - 11, b.y + 10, 4, b.h - 20);
    } else {
      ctx.fillRect(b.x + 10, b.y + b.h - 11, b.w - 20, 4);
    }
    ctx.restore();
  }

  function drawShoppingCartZone() {
    const bay = zones.belt;
    const c = zones.cartRect || bay;
    ctx.save();

    // Subtle store floor parking bay around the shopping cart
    ctx.fillStyle = 'rgba(15, 23, 36, 0.55)';
    R3D.roundRect(ctx, bay.x, bay.y, bay.w, bay.h, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(71, 85, 105, 0.35)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.setLineDash([]);

    // Cart status header neatly above the cart on the floor bay
    const leftCount = state.beltItems.length;
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '900 11px JetBrains Mono, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`🛒 YOUR CART (${leftCount})`, bay.x + 14, bay.y + 18);
    ctx.fillStyle = '#38bdf8';
    ctx.font = '800 10px Inter, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(leftCount > 0 ? 'PICK ANY ITEM!' : 'EMPTY ✓', bay.x + bay.w - 14, bay.y + 18);

    // Subtle metallic rattle shake on the cart itself when pulling an item out!
    if (state.sc.cartRattle > 0.02) {
      const rx = Math.sin(state.sc.cartRattle * 38) * state.sc.cartRattle * 4.5;
      const ry = Math.cos(state.sc.cartRattle * 31) * state.sc.cartRattle * 3.0;
      ctx.translate(rx, ry);
    }

    // Soft cast shadow under rolling shopping cart
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    R3D.roundRect(ctx, c.x + 6, c.y + 10, c.w, c.h, 16);
    ctx.fill();

    // 4 rubber caster wheels peeking from cart corners
    ctx.fillStyle = '#090d14';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.5;
    for (const [wx, wy] of [
      [c.x + 10, c.y + 8],
      [c.x + c.w - 10, c.y + 8],
      [c.x + 10, c.y + c.h - 8],
      [c.x + c.w - 10, c.y + c.h - 8]
    ]) {
      ctx.beginPath();
      ctx.arc(wx, wy, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Metallic chrome basket bounds (leaving edge room for the ergonomic red push handle)
    const bx = isPortrait ? c.x + 16 : c.x + 4;
    const by = c.y + 4;
    const bw = isPortrait ? c.w - 20 : c.w - 8;
    const bh = isPortrait ? c.h - 8 : c.h - 20;

    // Basket dark base
    ctx.fillStyle = '#142030';
    R3D.roundRect(ctx, bx, by, bw, bh, 14);
    ctx.fill();

    // Fine wire-mesh basket lattice floor
    ctx.save();
    R3D.roundRect(ctx, bx + 3, by + 3, bw - 6, bh - 6, 11);
    ctx.clip();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.26)';
    ctx.lineWidth = 1.25;
    const step = 16;
    for (let x = bx; x < bx + bw; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, by);
      ctx.lineTo(x, by + bh);
      ctx.stroke();
    }
    for (let y = by; y < by + bh; y += step) {
      ctx.beginPath();
      ctx.moveTo(bx, y);
      ctx.lineTo(bx + bw, y);
      ctx.stroke();
    }
    // Inner basket depth shading
    const innerGrad = ctx.createRadialGradient(
      bx + bw * 0.5, by + bh * 0.5, Math.min(bw, bh) * 0.12,
      bx + bw * 0.5, by + bh * 0.5, Math.max(bw, bh) * 0.72
    );
    innerGrad.addColorStop(0, 'rgba(15,23,42,0)');
    innerGrad.addColorStop(1, 'rgba(5,10,18,0.58)');
    ctx.fillStyle = innerGrad;
    ctx.fillRect(bx, by, bw, bh);

    // Folding child-seat wire rail near the push handle
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.45)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    if (isPortrait) {
      ctx.moveTo(bx + 26, by + 4);
      ctx.lineTo(bx + 26, by + bh - 4);
    } else {
      ctx.moveTo(bx + 4, by + bh - 28);
      ctx.lineTo(bx + bw - 4, by + bh - 28);
    }
    ctx.stroke();
    ctx.restore();

    // Heavy brushed chrome basket rim
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 3.5;
    R3D.roundRect(ctx, bx, by, bw, bh, 14);
    ctx.stroke();

    // Bright red ergonomic cart push handle bar + end brackets
    ctx.fillStyle = '#dc2626';
    if (isPortrait) {
      R3D.roundRect(ctx, c.x + 2, c.y + 14, 13, c.h - 28, 6);
      ctx.fill();
      ctx.fillStyle = '#fca5a5';
      ctx.fillRect(c.x + 6, c.y + 24, 2, c.h - 48);
    } else {
      R3D.roundRect(ctx, c.x + 14, c.y + c.h - 14, c.w - 28, 13, 6);
      ctx.fill();
      ctx.fillStyle = '#fca5a5';
      ctx.fillRect(c.x + 26, c.y + c.h - 10, c.w - 52, 2);
    }

    ctx.restore();
  }

  function drawScannerZone() {
    const s = zones.scan;
    const sc = zones.scanCenter;
    ctx.save();

    // Stainless checkout deck
    ctx.fillStyle = state.turboActive ? '#112536' : '#1b2636';
    R3D.roundRect(ctx, s.x, s.y, s.w, s.h, 18);
    ctx.fill();
    ctx.strokeStyle = state.turboActive ? '#22e58b' : (state.jamTimer > 0 ? '#ff4757' : '#31435a');
    ctx.lineWidth = state.turboActive ? 3 : 2;
    ctx.stroke();

    // Bi-Optic Upright Laser Tower at top edge of scanner
    const towerW = Math.min(220, s.w * 0.58);
    const towerX = sc.x - towerW / 2;
    const towerY = s.y + 10;
    ctx.fillStyle = '#0d131c';
    R3D.roundRect(ctx, towerX, towerY, towerW, 30, 8);
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Glowing laser emitter slit
    const slitCol = state.jamTimer > 0 ? '#ff4757' : (state.scanFlash > 0.1 || state.turboActive ? '#22e58b' : '#ff3b4e');
    ctx.fillStyle = slitCol;
    ctx.shadowColor = slitCol;
    ctx.shadowBlur = 14;
    ctx.fillRect(towerX + 18, towerY + 12, towerW - 36, 5);
    ctx.shadowBlur = 0;

    // Flatbed optical glass window in center
    const glassR = Math.min(s.w, s.h) * 0.34;
    ctx.fillStyle = '#090e15';
    R3D.roundRect(ctx, sc.x - glassR, sc.y - glassR * 0.85, glassR * 2, glassR * 1.7, 16);
    ctx.fill();
    ctx.strokeStyle = state.scanFlash > 0.1 ? '#22e58b' : '#2b3c52';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Subtle glowing laser reticle lines on glass
    ctx.strokeStyle = state.scanFlash > 0.1 ? 'rgba(34,229,139,0.55)' : 'rgba(255,59,78,0.28)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(sc.x - glassR + 18, sc.y);
    ctx.lineTo(sc.x + glassR - 18, sc.y);
    ctx.moveTo(sc.x - glassR * 0.55, sc.y - glassR * 0.45);
    ctx.lineTo(sc.x + glassR * 0.55, sc.y + glassR * 0.45);
    ctx.moveTo(sc.x + glassR * 0.55, sc.y - glassR * 0.45);
    ctx.lineTo(sc.x - glassR * 0.55, sc.y + glassR * 0.45);
    ctx.stroke();

    // Idle callout when scanner is empty, OR active item nameplate at bottom of scanner deck
    if (!state.activeItem) {
      ctx.fillStyle = 'rgba(148,163,184,0.65)';
      ctx.font = '800 13px Inter, sans-serif';
      ctx.textAlign = 'center';
      const promptMsg =
        state.mode === 'selfcheckout'
          ? (isPortrait ? 'GRAB ANY ITEM FROM CART ABOVE' : 'GRAB ANY ITEM FROM YOUR CART')
          : (isPortrait ? 'SWIPE ITEM DOWN HERE TO SCAN' : 'SWIPE OR CLICK BELT ITEM TO SCAN');
      ctx.fillText(promptMsg, sc.x, sc.y + 4);
    } else {
      const it = state.activeItem;
      const plateY = s.y + 56;
      const tagPart = it.tagline ? ` · "${it.tagline}"` : '';
      const pricePart = it.price > 0 ? ` · $${it.price.toFixed(2)}` : '';
      const infoText = `${it.emoji} ${it.name}${tagPart}${pricePart}`;
      ctx.font = '800 11.5px JetBrains Mono, monospace';
      const tw = Math.min(s.w - 28, ctx.measureText(infoText).width + 24);
      ctx.fillStyle = 'rgba(9, 15, 24, 0.88)';
      R3D.roundRect(ctx, sc.x - tw / 2, plateY - 12, tw, 24, 999);
      ctx.fill();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#f1f5f9';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(infoText, sc.x, plateY + 0.5, s.w - 40);
    }

    ctx.restore();
  }

  function drawLaserOverlay(item, align, hl, itemScale) {
    if (item.category === 'produce' || item.scanned) return;
    const sc = zones.scanCenter;
    const ringR = itemScale * 1.24;

    ctx.save();
    // Alignment progress ring
    ctx.strokeStyle = 'rgba(148,163,184,0.16)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(sc.x, sc.y, ringR, 0, Math.PI * 2);
    ctx.stroke();

    const closeness = Math.max(0, 1 - align.angleDeg / 140);
    const ringCol = hl === 'locked' ? '#22e58b' : (hl === 'near' ? '#ffb830' : '#ff4757');
    ctx.strokeStyle = ringCol;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(sc.x, sc.y, ringR, -Math.PI / 2, -Math.PI / 2 + closeness * Math.PI * 2);
    ctx.stroke();

    // Volumetric laser beam cone from upright tower onto item when near/locked
    if (hl === 'near' || hl === 'locked') {
      const grad = ctx.createLinearGradient(sc.x, zones.scan.y + 30, item.x, item.y);
      grad.addColorStop(0, hl === 'locked' ? 'rgba(34,229,139,0.42)' : 'rgba(255,184,48,0.28)');
      grad.addColorStop(1, 'rgba(34,229,139,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(sc.x - 42, zones.scan.y + 34);
      ctx.lineTo(sc.x + 42, zones.scan.y + 34);
      ctx.lineTo(item.x + itemScale * 0.7, item.y + 10);
      ctx.lineTo(item.x - itemScale * 0.7, item.y + 10);
      ctx.closePath();
      ctx.fill();
    }

    // Barcode Finder Chevron when barcode is facing away (> 56°)
    if (align.angleDeg > 56) {
      const nx = align.worldNormal[0];
      const ny = align.worldNormal[1];
      const dirAngle = Math.atan2(ny, nx);
      const ax = sc.x + Math.cos(dirAngle) * (ringR + 14);
      const ay = sc.y + Math.sin(dirAngle) * (ringR + 14);
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(dirAngle);
      ctx.fillStyle = '#ffb830';
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(-6, -6);
      ctx.lineTo(-3, 0);
      ctx.lineTo(-6, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = 'rgba(255,184,48,0.85)';
      ctx.font = '800 11px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🔄 SPIN TO ALIGN BARCODE', sc.x, sc.y + ringR + 24);
    }
    ctx.restore();
  }

  function drawFragileSpeedGauge(item, speed) {
    const safe = item.maxSafeSpeed || 520;
    const ratio = Math.min(1.2, speed / safe);
    const col = ratio > 1 ? '#ff4757' : (ratio > 0.72 ? '#ffb830' : '#22e58b');
    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(item.x, item.y, 64, -Math.PI / 2, -Math.PI / 2 + Math.min(1, ratio) * Math.PI * 2);
    ctx.stroke();
    R3D.drawPill(ctx, item.x, item.y - 74, ratio > 1 ? 'TOO FAST! SLOW DOWN!' : 'GENTLE SPEED ✓', col, '#07111a');
    ctx.restore();
  }

  function drawBaggingZone() {
    const g = zones.bag;
    const gc = zones.bagCenter;
    ctx.save();
    ctx.fillStyle = '#16202e';
    R3D.roundRect(ctx, g.x, g.y, g.w, g.h, 16);
    ctx.fill();
    const isScaleAlert = state.mode === 'selfcheckout' && state.sc.scaleAlertActive;
    ctx.strokeStyle = isScaleAlert
      ? '#ffb830'
      : (state.activeItem && state.activeItem.scanned ? '#22e58b' : '#2c3d54');
    ctx.lineWidth = isScaleAlert || (state.activeItem && state.activeItem.scanned) ? 3 : 2;
    ctx.stroke();

    ctx.fillStyle = isScaleAlert ? '#ffb830' : '#94a3b8';
    ctx.font = '800 11px JetBrains Mono, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      state.mode === 'selfcheckout' ? '⚖️ BAGGING SCALE' : '🛍️ BAGGING CHUTE',
      gc.x,
      g.y + 22
    );

    // Kraft grocery bag OR green reusable Eco Tote (if Own Bag bonus claimed!)
    const bounce = Math.sin(state.bagBounce * Math.PI) * 0.14;
    ctx.save();
    ctx.translate(gc.x, gc.y + 6);
    ctx.scale(1 + bounce, 1 - bounce * 0.7);
    const bw = Math.min(130, g.w * 0.68);
    const bh = Math.min(115, g.h * 0.56);
    const eco = state.mode === 'selfcheckout' && state.sc.ownBagClaimed;

    // Bag handles
    ctx.strokeStyle = eco ? '#34d399' : '#d97706';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, -bh * 0.48, bw * 0.22, Math.PI, 0);
    ctx.stroke();

    // Bag body
    ctx.fillStyle = eco ? '#059669' : '#b47b44';
    R3D.roundRect(ctx, -bw / 2, -bh / 2, bw, bh, 10);
    ctx.fill();
    ctx.strokeStyle = eco ? '#064e3b' : '#784c23';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Bag opening rim
    ctx.fillStyle = eco ? '#064e3b' : '#5c3818';
    R3D.roundRect(ctx, -bw * 0.44, -bh * 0.44, bw * 0.88, bh * 0.24, 6);
    ctx.fill();

    // Peek of recently bagged items
    ctx.font = '20px sans-serif';
    ctx.textAlign = 'center';
    const peek = state.baggedIcons.slice(-4).join(' ');
    ctx.fillText(peek || (eco ? '♻️' : '🛒'), 0, bh * 0.08);

    // Live Bag Capacity Dots (0/4 -> 4/4 FULL!) right on bag front
    const cap = state.bag.capacity;
    const fillCount = state.bag.items.length;
    const dotSpan = bw * 0.58;
    for (let i = 0; i < cap; i++) {
      const dx = -dotSpan / 2 + (cap > 1 ? (i / (cap - 1)) * dotSpan : 0);
      ctx.fillStyle = i < fillCount ? (state.bag.full ? '#fde047' : '#22e58b') : 'rgba(15,23,42,0.45)';
      ctx.beginPath();
      ctx.arc(dx, bh * 0.34, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Bag status footer (scale weight OR bag capacity indicator)
    if (state.mode === 'selfcheckout') {
      ctx.fillStyle = isScaleAlert ? '#ffb830' : (state.bag.full ? '#fde047' : '#22e58b');
      ctx.font = '800 11px JetBrains Mono, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        isScaleAlert ? '⚠ SCALE ERROR' : (state.bag.full ? '🛍️ BAG FULL! TAP TO SWAP' : `SENSOR: ${state.sc.bagWeight.toFixed(2)} lb ✓`),
        gc.x,
        g.y + g.h - 14
      );
    } else {
      ctx.fillStyle = state.bag.full ? '#fde047' : '#94a3b8';
      ctx.font = '800 10.5px JetBrains Mono, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        state.bag.full ? '🛍️ FULL! CLICK TO SWAP [B]' : `BAG ${fillCount}/${cap} · PACKED: ${state.bag.packedCount}`,
        gc.x,
        g.y + g.h - 14
      );
    }

    ctx.restore();
  }

  // Expressive Animated Cartoon Shopper Avatar + Comic Speech Bubble (top-left of scanner deck!)
  function drawShopperPortrait() {
    const sh = state.shopper;
    if (!sh.data) return;
    const s = zones.scan;
    const px = s.x + 12;
    const py = s.y + 10;
    const avatarR = isPortrait ? 18 : 22;
    const cx = px + avatarR + 4;
    const cy = py + avatarR + 4 + Math.sin(sh.bobPhase) * 2.2;
    const d = sh.data;

    ctx.save();
    // Circular badge frame
    ctx.fillStyle = '#0e1726';
    ctx.beginPath();
    ctx.arc(cx, cy, avatarR + 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = sh.mood === 'shocked' ? '#ff4757' : (sh.mood === 'hype' ? '#22e58b' : d.accent);
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Head
    ctx.fillStyle = d.skin;
    ctx.beginPath();
    ctx.arc(cx, cy + 2, avatarR * 0.72, 0, Math.PI * 2);
    ctx.fill();

    // Hair / Hat accessory
    ctx.fillStyle = d.hair;
    ctx.beginPath();
    ctx.arc(cx, cy - 2, avatarR * 0.72, Math.PI, Math.PI * 2);
    ctx.fill();
    if (d.accessory === 'headband') {
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(cx - avatarR * 0.7, cy - 6, avatarR * 1.4, 4);
    } else if (d.accessory === 'visor') {
      ctx.fillStyle = '#facc15';
      ctx.fillRect(cx - avatarR * 0.72, cy - 8, avatarR * 1.45, 5);
    } else if (d.accessory === 'beret') {
      ctx.fillStyle = '#f472b6';
      ctx.beginPath();
      ctx.ellipse(cx + 2, cy - 11, avatarR * 0.72, 6, -0.15, 0, Math.PI * 2);
      ctx.fill();
    }

    // Expressive Eyes based on live mood!
    if (sh.mood === 'hype') {
      ctx.fillStyle = '#facc15';
      ctx.font = `900 ${Math.round(avatarR * 0.55)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★', cx - 6, cy + 1);
      ctx.fillText('★', cx + 6, cy + 1);
    } else if (sh.mood === 'shocked') {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx - 6, cy + 1, 4.2, 0, Math.PI * 2);
      ctx.arc(cx + 6, cy + 1, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(cx - 6, cy + 1, 1.8, 0, Math.PI * 2);
      ctx.arc(cx + 6, cy + 1, 1.8, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(cx - 5.5, cy + 1, 2.3, 0, Math.PI * 2);
      ctx.arc(cx + 5.5, cy + 1, 2.3, 0, Math.PI * 2);
      ctx.fill();
      if (d.accessory === 'glasses') {
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(cx - 10, cy - 2, 8, 6);
        ctx.strokeRect(cx + 2, cy - 2, 8, 6);
      }
    }

    // Expressive Mouth
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (sh.mood === 'hype') {
      ctx.fillStyle = '#991b1b';
      ctx.arc(cx, cy + 7, 5, 0, Math.PI);
      ctx.fill();
    } else if (sh.mood === 'shocked') {
      ctx.fillStyle = '#0f172a';
      ctx.ellipse(cx, cy + 9, 3.5, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (sh.mood === 'impatient') {
      ctx.moveTo(cx - 5, cy + 9);
      ctx.lineTo(cx + 5, cy + 8);
      ctx.stroke();
      // Blue sweat drop
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.ellipse(cx + avatarR * 0.72, cy - 3, 2.6, 4.5, 0.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.arc(cx, cy + 6, 4.5, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }

    // Shopper Nameplate tiny chip below avatar
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '800 9px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(d.name, cx, cy + avatarR + 11);

    // Speech bubble cleanly right below/beside avatar (only when speaking & enough room!)
    if (sh.speech && sh.speechTimer > 0 && !isPortrait) {
      const bx = px;
      const by = cy + avatarR + 18;
      ctx.font = '800 10.5px Inter, sans-serif';
      const maxW = Math.min(185, s.w * 0.34);
      const tw = Math.min(maxW, ctx.measureText(sh.speech).width + 16);
      ctx.fillStyle = 'rgba(248, 250, 252, 0.94)';
      R3D.roundRect(ctx, bx, by, tw, 22, 8);
      ctx.fill();
      ctx.strokeStyle = d.accent;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(sh.speech, bx + 8, by + 11, maxW - 14);
    }

    ctx.restore();
  }

  function drawDividerTray() {
    const hasDivider = state.beltItems.some((it) => it.category === 'divider');
    if (!hasDivider) return;
    const t = zones.dividerTray;
    ctx.save();
    ctx.fillStyle = 'rgba(250, 204, 21, 0.14)';
    R3D.roundRect(ctx, t.x, t.y, t.w, t.h, 10);
    ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#facc15';
    ctx.font = '900 11px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('↑ SWIPE DIVIDER HERE', t.x + t.w / 2, t.y + t.h / 2 + 4);
    ctx.restore();
  }

  // ==================== MENU & UI WIRING ====================
  function renderFoodSetPicker() {
    const wrap = document.getElementById('foodset-buttons');
    const descEl = document.getElementById('foodset-desc');
    if (!wrap) return;
    const active = Items.getActiveFoodSet();
    wrap.innerHTML = '';
    for (const fs of Items.listFoodSets()) {
      const btn = document.createElement('button');
      btn.className = 'foodset-btn' + (fs.id === active.id ? ' active' : '');
      btn.type = 'button';
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', String(fs.id === active.id));
      btn.textContent = fs.label;
      btn.addEventListener('click', () => {
        Items.setActiveFoodSet(fs.id);
        saveData.foodSet = fs.id;
        persistSave(saveData);
        renderFoodSetPicker();
      });
      wrap.appendChild(btn);
    }
    if (descEl) descEl.textContent = active.desc;
  }

  function renderMenuCards() {
    renderFoodSetPicker();
    const grid = document.getElementById('express-stage-list');
    grid.innerHTML = '';
    for (const st of Items.EXPRESS_STAGES) {
      const rec = saveData.express[st.id] || { stars: 0, score: 0 };
      const card = document.createElement('button');
      card.className = 'stage-card';
      card.innerHTML = `
        <div class="stage-top">
          <span class="stage-code">${st.id}</span>
          <span class="stage-stars">${'★'.repeat(rec.stars)}${'☆'.repeat(3 - rec.stars)}</span>
        </div>
        <div class="stage-title">${st.name}</div>
        <div class="stage-desc">${st.desc}</div>
        <div class="stage-meta">
          <span>${st.items.length} items · ${st.timeLimit}s</span>
          <span>${rec.score ? rec.score.toLocaleString() + ' pts' : '3★ ' + st.target3Star}</span>
        </div>
      `;
      card.addEventListener('click', () => startExpressStage(st));
      grid.appendChild(card);
    }

    // Self Check-Out Stage Cards
    const scGrid = document.getElementById('selfcheckout-stage-list');
    if (scGrid) {
      scGrid.innerHTML = '';
      for (const st of Items.SELF_CHECKOUT_STAGES) {
        const rec = saveData.selfcheckout[st.id] || { stars: 0, score: 0 };
        const card = document.createElement('button');
        card.className = 'stage-card';
        card.innerHTML = `
          <div class="stage-top">
            <span class="stage-code">${st.id}</span>
            <span class="stage-stars">${'★'.repeat(rec.stars)}${'☆'.repeat(3 - rec.stars)}</span>
          </div>
          <div class="stage-title">${st.name}</div>
          <div class="stage-desc">${st.desc}</div>
          <div class="stage-meta">
            <span>🛒 ${st.items.length} items · ${st.timeLimit}s</span>
            <span>${rec.score ? rec.score.toLocaleString() + ' pts' : '3★ ' + st.target3Star}</span>
          </div>
        `;
        card.addEventListener('click', () => startSelfCheckoutStage(st));
        scGrid.appendChild(card);
      }
    }

    document.getElementById('rush-best-score').textContent = (saveData.rush.score || 0).toLocaleString();
    document.getElementById('rush-best-wave').textContent = saveData.rush.wave || 0;

    const today = Items.getTodayKey();
    document.getElementById('daily-date-badge').textContent = today;
    const dRec = saveData.daily[today];
    document.getElementById('daily-best-score').textContent = dRec ? `${dRec.score.toLocaleString()} pts` : '—';
    document.getElementById('daily-best-time').textContent = dRec ? `${dRec.bestTime}s` : '—';
  }

  // Mode tabs
  document.querySelectorAll('.mode-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.mode-tab').forEach((t) => t.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
      tab.classList.add('active');
      document.getElementById('tab-' + tab.dataset.tab).classList.add('active');
    });
  });

  document.getElementById('btn-start-rush').addEventListener('click', startRushHour);
  document.getElementById('btn-start-daily').addEventListener('click', startDailyChallenge);

  // Self Check-Out Kiosk & Power-Up button listeners
  btnOwnBag.addEventListener('click', claimOwnBagBonus);
  btnRetareScale.addEventListener('click', resolveScaleGlitch);
  btnWaveClerk.addEventListener('click', handleWaveClerk);
  btnTapPay.addEventListener('click', completeTapToPay);
  btnScanGun.addEventListener('click', activateScanGun);
  btnBlastNow.addEventListener('click', startBlastPhase);
  btnSwapBag.addEventListener('click', () => swapFullBag(false));

  document.getElementById('btn-menu').addEventListener('click', () => {
    state.screen = 'menu';
    Audio.stopMusic();
    hudEl.classList.add('hidden');
    hidePluPanel();
    hideAllKioskOverlays();
    turboBanner.classList.add('hidden');
    cleanupBanner.classList.add('hidden');
    resultOverlay.classList.add('hidden');
    menuOverlay.classList.remove('hidden');
    renderMenuCards();
  });

  document.getElementById('btn-result-menu').addEventListener('click', () => {
    document.getElementById('btn-menu').click();
  });

  document.getElementById('btn-replay').addEventListener('click', () => {
    if (state.mode === 'express' && state.stage) startExpressStage(state.stage);
    else if (state.mode === 'selfcheckout' && state.stage) startSelfCheckoutStage(state.stage);
    else if (state.mode === 'daily') startDailyChallenge();
    else startRushHour();
  });

  btnMusic.addEventListener('click', (e) => {
    const off = Audio.toggleMusic();
    e.currentTarget.classList.toggle('muted-off', off);
  });

  document.getElementById('btn-mute').addEventListener('click', (e) => {
    const muted = Audio.toggleMute();
    e.currentTarget.textContent = muted ? '🔇' : '🔊';
  });

  // Main animation loop
  let lastTs = performance.now();
  function frame(ts) {
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    update(dt);
    if (state.screen !== 'menu') render();
    requestAnimationFrame(frame);
  }

  window.addEventListener('resize', computeLayout);
  computeLayout();
  renderMenuCards();
  requestAnimationFrame(frame);
})();
