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
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || { express: {}, rush: { score: 0, wave: 0 }, daily: {} };
    } catch {
      return { express: {}, rush: { score: 0, wave: 0 }, daily: {} };
    }
  }
  function persistSave(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {}
  }
  let saveData = loadSave();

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
    if (isPortrait) {
      const beltH = Math.round(H * 0.25);
      const bagH = Math.round(H * 0.23);
      zones = {
        belt: { x: 10, y: 10, w: W - 20, h: beltH - 14 },
        scan: { x: 10, y: beltH + 4, w: W - 20, h: H - beltH - bagH - 12 },
        bag: { x: 10, y: H - bagH + 2, w: W - 20, h: bagH - 12 },
        dividerTray: { x: W - 128, y: 12, w: 116, h: 36 }
      };
    } else {
      const beltW = Math.round(W * 0.27);
      const bagW = Math.round(W * 0.25);
      zones = {
        belt: { x: 12, y: 12, w: beltW - 14, h: H - 24 },
        scan: { x: beltW + 6, y: 12, w: W - beltW - bagW - 12, h: H - 24 },
        bag: { x: W - bagW + 2, y: 12, w: bagW - 14, h: H - 24 },
        dividerTray: { x: beltW + 22, y: 18, w: 158, h: 40 }
      };
    }
    zones.scanCenter = { x: zones.scan.x + zones.scan.w * 0.5, y: zones.scan.y + zones.scan.h * 0.52 };
    zones.bagCenter = { x: zones.bag.x + zones.bag.w * 0.5, y: zones.bag.y + zones.bag.h * 0.54 };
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
    couponCooldown: 9,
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
    hidePluPanel();
    turboBanner.classList.add('hidden');
    cleanupBanner.classList.add('hidden');
  }

  function enterPlayScreen() {
    state.screen = 'playing';
    menuOverlay.classList.add('hidden');
    resultOverlay.classList.add('hidden');
    hudEl.classList.remove('hidden');
    controlsHint.classList.remove('hidden');
    computeLayout();
    refillBelt();
    updateHud();
  }

  function refillBelt() {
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

    // Spawn next Rush Hour wave!
    state.wave++;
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

    if (item.category === 'coupon') {
      state.timeLeft += 2.5;
      addPopup(`COUPON! +${pts} · +2.5s`, item.x, item.y - 96, '#fde047', 20);
    } else {
      const tag = labelOverride ? `${labelOverride} +${pts}` : (isLaserLock ? `SNAP! +${pts}` : `BEEP! +${pts}`);
      const popColor = labelOverride === 'FAST PLU!' ? '#fde047' : (isLaserLock ? '#38bdf8' : '#34f5a0');
      addPopup(tag, item.x, item.y - 96, popColor, isLaserLock ? 20 : 18);
    }

    spawnParticles(item.x, item.y, '#22e58b', 14, 190);

    // Charge Turbo Meter (if not already active)
    if (!state.turboActive) {
      state.turboMeter = Math.min(100, state.turboMeter + (isLaserLock ? 20 : 14));
      if (state.turboMeter >= 100) {
        triggerTurboLane();
      }
    }

    if (state.itemsProcessed >= 2) {
      controlsHint.classList.add('hidden');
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
    checkStageCompletion();
  }

  function checkStageCompletion() {
    if (state.mode === 'express' || state.mode === 'daily') {
      const remaining = state.queue.length + state.beltItems.length + (state.activeItem ? 1 : 0) + state.flyingItems.length;
      if (remaining === 0) {
        finishRun(true);
      }
    }
  }

  function finishRun(cleared) {
    state.screen = 'result';
    hidePluPanel();
    turboBanner.classList.add('hidden');
    cleanupBanner.classList.add('hidden');

    const timeBonus = cleared ? Math.round(state.timeLeft * 40) : 0;
    state.score += timeBonus;

    let stars = 0;
    if (state.mode === 'express' || state.mode === 'daily') {
      const target3 = state.mode === 'express' ? state.stage.target3Star : state.dailyMeta.target3Star;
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
      badge.textContent = state.mode === 'daily' ? 'DAILY CLEARED' : `EXPRESS ${state.stage.id} CLEARED`;
      badge.className = 'result-badge';
      title.textContent = stars === 3 ? 'Checkout Legend!' : (stars === 2 ? 'Clean Sweep!' : 'Order Complete!');
      starsEl.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);

      // Show Next Stage button if more Express stages remain
      if (state.mode === 'express') {
        const idx = Items.EXPRESS_STAGES.findIndex((s) => s.id === state.stage.id);
        if (idx >= 0 && idx < Items.EXPRESS_STAGES.length - 1) {
          nextBtn.classList.remove('hidden');
          nextBtn.onclick = () => startExpressStage(Items.EXPRESS_STAGES[idx + 1]);
        } else {
          nextBtn.classList.add('hidden');
        }
      } else {
        nextBtn.classList.add('hidden');
      }
    } else {
      badge.textContent = 'TIME EXPIRED';
      badge.className = 'result-badge fail';
      title.textContent = 'Lane Backed Up!';
      starsEl.textContent = '☆☆☆';
      nextBtn.classList.add('hidden');
    }

    document.getElementById('res-items').textContent = state.itemsProcessed;
    document.getElementById('res-streak').textContent = `${state.maxStreak}×`;
    document.getElementById('res-snaps').textContent = state.laserLocks;
    document.getElementById('res-broken').textContent = state.brokenCount;
    document.getElementById('res-time-bonus').textContent = `+${timeBonus}`;
    document.getElementById('res-score').textContent = state.score.toLocaleString();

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

    // 1. Check belt items (nearest hit within generous radius)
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

    if (p.mode === 'grab-belt' || p.mode === 'drag-divider') {
      p.item.x = pos.x;
      p.item.y = pos.y;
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

  function onPointerUp() {
    const p = state.pointer;
    if (!p.down) return;
    p.down = false;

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
      const quickTapOrSwipe =
        inRect(p.x, p.y, zones.scan) ||
        (!isPortrait && dxTotal > 38) ||
        (isPortrait && dyTotal > 34) ||
        (Math.hypot(dxTotal, dyTotal) < 16); // quick-tap grab convenience!

      if (quickTapOrSwipe && !state.activeItem && idx >= 0) {
        state.beltItems.splice(idx, 1);
        activateItemOnScanner(p.item);
        refillBelt();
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

    state.elapsed += dt;
    state.timeLeft = Math.max(0, state.timeLeft - dt);
    state.beltOffset = (state.beltOffset + dt * (state.turboActive ? 88 : 42)) % 36;

    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 42);
    if (state.bagBounce > 0) state.bagBounce = Math.max(0, state.bagBounce - dt * 5);
    if (state.scanFlash > 0) state.scanFlash = Math.max(0, state.scanFlash - dt * 3.5);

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

    // Smoothly glide belt items into their conveyor slots & tick coupon expiry
    for (let i = state.beltItems.length - 1; i >= 0; i--) {
      const it = state.beltItems[i];
      if (state.pointer.down && state.pointer.item === it) continue;
      const target = getBeltSlotPos(i);
      it.x += (target.x - it.x) * Math.min(1, dt * 10);
      it.y += (target.y - it.y) * Math.min(1, dt * 10);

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

        // Angular inertia + magnetic damping near alignment sweet-spot
        if (!(state.pointer.down && state.pointer.mode === 'rotate')) {
          if (Math.abs(active.angVelX) > 0.02 || Math.abs(active.angVelY) > 0.02) {
            R3D.rotateItemByDrag(active, active.angVelY, active.angVelX);
            const damp = align.angleDeg < 44 ? 0.66 : 0.87;
            active.angVelX *= Math.pow(damp, dt * 60);
            active.angVelY *= Math.pow(damp, dt * 60);
          }
        }

        // Laser Lock Detection!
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
            if (active.alignHold >= 0.085) {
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

    drawConveyorZone();
    drawScannerZone();
    drawBaggingZone();
    drawDividerTray();

    // Draw items on conveyor belt (skip currently dragged one so we draw it on top)
    for (let i = state.beltItems.length - 1; i >= 0; i--) {
      const it = state.beltItems[i];
      if (state.pointer.down && state.pointer.item === it) continue;
      R3D.drawItem3D(ctx, it, it.x, it.y, isPortrait ? 30 : 38, { showBadges: true });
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
      R3D.drawItem3D(ctx, state.pointer.item, state.pointer.item.x, state.pointer.item.y, 48, { showBadges: true });
    }

    // Flying items entering bag
    for (const f of state.flyingItems) {
      R3D.drawItem3D(ctx, f.item, f.item.x, f.item.y, 52 * f.item.scale, { noShadow: true });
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

    // Belt header badge
    const queued = state.queue.length + state.beltItems.length;
    ctx.fillStyle = '#94a3b8';
    ctx.font = '800 11px JetBrains Mono, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`🛒 CART BELT (${queued})`, b.x + 14, b.y + 22);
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

    // Idle callout when scanner is empty
    if (!state.activeItem) {
      ctx.fillStyle = 'rgba(148,163,184,0.65)';
      ctx.font = '800 13px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(isPortrait ? 'SWIPE ITEM DOWN HERE TO SCAN' : 'SWIPE OR CLICK BELT ITEM TO SCAN', sc.x, sc.y + 4);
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
    ctx.strokeStyle = state.activeItem && state.activeItem.scanned ? '#22e58b' : '#2c3d54';
    ctx.lineWidth = state.activeItem && state.activeItem.scanned ? 3 : 2;
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = '800 11px JetBrains Mono, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('🛍️ BAGGING CHUTE', gc.x, g.y + 22);

    // Kraft grocery bag visual with juicy squash-and-stretch bounce!
    const bounce = Math.sin(state.bagBounce * Math.PI) * 0.14;
    ctx.save();
    ctx.translate(gc.x, gc.y + 6);
    ctx.scale(1 + bounce, 1 - bounce * 0.7);
    const bw = Math.min(130, g.w * 0.68);
    const bh = Math.min(115, g.h * 0.56);

    // Bag handles
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, -bh * 0.48, bw * 0.22, Math.PI, 0);
    ctx.stroke();

    // Bag body
    ctx.fillStyle = '#b47b44';
    R3D.roundRect(ctx, -bw / 2, -bh / 2, bw, bh, 10);
    ctx.fill();
    ctx.strokeStyle = '#784c23';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Bag opening rim
    ctx.fillStyle = '#5c3818';
    R3D.roundRect(ctx, -bw * 0.44, -bh * 0.44, bw * 0.88, bh * 0.24, 6);
    ctx.fill();

    // Peek of recently bagged items
    ctx.font = '20px sans-serif';
    ctx.textAlign = 'center';
    const peek = state.baggedIcons.slice(-4).join(' ');
    ctx.fillText(peek || '🛒', 0, bh * 0.16);
    ctx.restore();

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
  function renderMenuCards() {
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

  document.getElementById('btn-menu').addEventListener('click', () => {
    state.screen = 'menu';
    hudEl.classList.add('hidden');
    hidePluPanel();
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
    else if (state.mode === 'daily') startDailyChallenge();
    else startRushHour();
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
