# SCAN RACE — Game Design Document (GDD)

> **Tagline:** *Grab. Spin. Beep. Bag.*  
> **Genre:** Casual Arcade Dexterity / Time-Management  
> **Target Platforms:** Mobile Web & Native (Touch, Portrait) · Desktop Web (Mouse/Keyboard, Landscape)  
> **Target Session Length:** 30–90 seconds per run  

---

## 1. High-Level Concept

**Scan Race** transforms the everyday grocery store checkout into a kinetic, high-tempo dexterity arcade game. Playing from a top-down angled first-person perspective behind the register, players rapidly pull items from an incoming virtual cart/conveyor belt, rotate 3D grocery packages to line up their barcodes with a glowing bi-optic laser scanner, and flick scanned goods into the bagging chute before time runs out.

The game thrives on **rhythm and contrast**: fast, snappy swipes and spins build a musical escalating combo multiplier, while fragile glass jars, crinkled bags, and barcode-less produce requiring manual PLU entry inject sudden moments of precision and split-second decision-making.

### Design Pillars
1. **Immediate Tactile Flow:** One glance tells you what to do—swipe from the belt, spin until the barcode catches the laser, flick to bag.
2. **Readable 3D Dexterity:** Chunky, high-contrast packaging with crisp white-and-black barcodes and clear laser lock-on feedback (`Red → Amber → Green`).
3. **Speed vs. Care Tension:** Pure speed earns combos and time bonuses, but reckless velocity shatters fragile items and mis-aligns barcodes.
4. **Snackable Replayability:** Bite-sized Express Lane sprints, an escalating Endless Rush Hour shift, and a globally seeded Daily Express Challenge.

---

## 2. Core Gameplay Loop & Controls

Every item moves through a 4-stage pipeline: **Cart/Belt → Scan Zone → Laser Lock → Bagging Chute**.

```
[ Virtual Cart / Belt ] --(Swipe Grab)--> [ 3D Scan Zone ] --(Rotate to Laser)--> [ BEEP! ] --(Flick to Bag)--> [ Bagging Chute ]
                                                 │
                                     (If Produce: No Barcode)
                                                 ▼
                                    [ Scale + Express PLU Pad ] --(4-Digit Entry)--> [ WEIGHED! ]
```

### Control Mapping

| Interaction | Mobile (Touch) | Desktop Web (Mouse + Keyboard) |
| :--- | :--- | :--- |
| **Grab from Cart / Belt** | Quick swipe toward scanner or drag item onto scanner | Click & drag item to scanner (or click to quick-pull) |
| **Rotate 3D Item** | Drag/spin directly on active item in Scan Zone | Drag directly on active item, scroll wheel, or `W/A/S/D` / `Q/E` / Arrow keys |
| **Smooth Crinkled Barcode** | Double-tap item or brisk rub back-and-forth | Double-click item, press `Space`, or brisk rub |
| **Bag / Toss Scanned Item** | Flick right/down into bagging chute (flick speed = throw force) | Drag & flick toward bagging chute (release speed = throw force) |
| **Enter Produce PLU** | Tap on-screen 0–9 Express PLU keypad | Press keyboard digits `0–9` or click keypad buttons |
| **Clear Divider Bar** | Swipe divider bar up into side tray | Drag divider bar up into side tray (or click tray button) |

### Ergonomic Assist Tuning
- **Scanner Lock Cone:** Base alignment tolerance is **26°** from the laser normal vector; expands to **40°** during **Turbo Lane**.
- **Magnetic Damping:** When a barcode rotates within **42°** of alignment, rotational inertia damps smoothly by 35% to prevent frustrating overshoots while preserving snappy manual feel.
- **Laser Lock Hold:** 90 ms dwell inside the lock cone confirms the scan (prevents accidental frame-1 grazing, feels crisp and intentional).

---

## 3. Scoring, Combos & Turbo Lane

### Base Scoring & Bonuses

| Event | Points | Notes |
| :--- | :---: | :--- |
| Standard Packaged Scan | `+100` | Multiplied by current Streak Multiplier |
| Fragile Item (Bagged Safely) | `+175` | Rewards careful low-velocity placement |
| Crinkled Item (Smoothed & Scanned) | `+150` | Rewards clean unwrinkle execution |
| Produce PLU Lookup | `+200` | Scaled by entry speed (`+50` Speed Bonus under 2.5s) |
| **Laser Lock** (First-Pass Snap) | `+50%` | Scanned cleanly within 1.4s of grab without false buzzes |
| **Fast Bag** Bonus | `+25` | Non-fragile item flicked cleanly within 0.8s of beep |
| **Order Complete** (Receipt Rip) | `+300` | Clearing a full customer order + time bonus (`+40 / sec` left) |
| **Bonus Coupon Scan** | `+250` | Time-limited fluttering coupon in Rush Hour |

### Combo Multiplier & Decay Curve

Every consecutive clean scan + bag increments the **Streak Count** and refills the **Combo Timer**.

| Tier | Streak Required | Score Multiplier | Combo Decay Window | Beep Pitch Scale |
| :--- | :---: | :---: | :---: | :--- |
| **Base** | 0–2 | `1×` | 4.5 s | C5 (523 Hz) |
| **Warming Up** | 3–5 | `2×` | 4.0 s | D5 → E5 |
| **In The Zone** | 6–9 | `4×` | 3.6 s | G5 → A5 |
| **Checkout Pro** | 10+ | `8×` | 3.2 s | C6 (1046 Hz) |
| **TURBO LANE** | Meter 100% | `2×` stacked (up to `16×`) | 8.0 s duration | Sparkling chord chime |

### Turbo Lane (Fever Mode)
- Filling the **Turbo Meter** (approx. 7 clean scans, faster with Laser Lock bonuses) triggers **8 seconds of Turbo Lane**:
  - Wider laser acceptance cone (`40°`).
  - **Auto-Bagging:** Scanned items rocket automatically into the chute (even fragile items land softly on air cushions!).
  - **Auto-Weigh Produce:** Placing produce on the scale bypasses manual PLU entry for instant weighing.
  - Visual overdrive: Neon scanner glow, energized conveyor lines, and `2×` Fever multiplier stacked onto streak.

### Combo Breakers & Penalties
- **Shattered Fragile Item:** Resets multiplier to `1×`, deducts `-150 pts`, and triggers a `1.6s` *"Cleanup on Lane 4!"* sticky slowdown.
- **Wrong PLU Digit:** Plays error buzz, shakes keypad, cuts 25% of current combo timer (3 wrong digits resets combo).
- **Scanner Jam (Divider Bar on Glass):** `1.0s` laser stall and resets multiplier.
- **Combo Timer Expiry:** Multiplier steps down cleanly to `1×` (does not penalize score).

---

## 4. Item Catalog & Obstacle Specifications

### Packaged Goods (Barcode Rotation)
| Item | 3D Shape | Weight / Feel | Obstacle Tag | Base Points |
| :--- | :--- | :--- | :--- | :---: |
| **Crunch-O's Cereal** | Tall slim box | Light, snappy spin | Standard | 100 |
| **FizzPop Soda Can** | Cylinder | Fast axial roll | Standard | 100 |
| **Farm Fresh Milk** | Gable carton | Medium weight | Standard | 100 |
| **Tomato Soup Tin** | Short cylinder | Compact, tight spin | Standard | 100 |
| **Pasta Box** | Flat wide box | Broad faces | Standard | 100 |
| **Kettle Chips Bag** | Pillow pack | Bouncy | **Crinkled** (Double-tap / rub first) | 150 |
| **Frozen Peas Bag** | Flat frost pack | Slippery | **Crinkled / Frosted** | 150 |

### Fragile Goods (Velocity-Sensitive Bagging)
| Item | 3D Shape | Max Safe Bag Speed | Visual Tell | Base Points |
| :--- | :--- | :---: | :--- | :---: |
| **Farm Eggs (12-Pack)** | Wide low carton | Gentle (`≤ 420 px/s`) | Amber `FRAGILE` badge + crack icon | 175 |
| **Marinara Glass Jar** | Glass cylinder | Gentle (`≤ 420 px/s`) | Specular glass glint + amber ring | 175 |
| **Artisan Berry Cake** | Clear bakery dome | Very gentle (`≤ 360 px/s`) | Pink frosting dome + wobble | 200 |
| **LED Bulb 2-Pack** | Delicate box | Gentle (`≤ 420 px/s`) | Bulb icon + glass glint | 175 |

### Produce Items (Manual PLU Lookup)
| Item | PLU Code | Scale Weight Display | Visual Silhouette | Base Points |
| :--- | :---: | :---: | :--- | :---: |
| **Organic Bananas** | `4011` | `1.42 lb` | Bright yellow bunch | 200 |
| **Hass Avocados** | `4225` | `0.85 lb` | Dark green bumpy oval | 200 |
| **Honeycrisp Apples** | `3283` | `1.15 lb` | Red-gold glossy apple | 200 |
| **Navel Oranges** | `4012` | `1.60 lb` | Dimpled bright orange | 200 |
| **Dragonfruit** | `3040` | `0.95 lb` | Magenta spiked exotic fruit | 225 |

---

## 5. Game Modes & Express Lane Challenges

### 1. Express Lane Challenges ("10 Items or Less")
Curated, high-tension sprints with strict countdowns and 3-Star ratings:
- **1★:** Clear all items before time expires.
- **2★:** Zero broken fragile items and zero scanner jams.
- **3★:** Beat target score threshold (requires chaining combos & fast scans).

| Stage | Name | Items | Time Limit | Obstacle Mix | Target 3★ Score |
| :---: | :--- | :---: | :---: | :--- | :---: |
| **E-1** | **Quick Lunch** | 6 | 30 s | Standard boxes & cans (tutorial pace) | 1,400 |
| **E-2** | **Handle With Care** | 8 | 38 s | Heavy fragile eggs, glass jars & cakes | 2,400 |
| **E-3** | **Farmers Market** | 8 | 42 s | Produce PLU lookups mixed with packaged goods | 2,800 |
| **E-4** | **Midnight Snack Run** | 10 | 42 s | Crinkled chip/frozen bags + tight timer | 3,600 |
| **E-5** | **10 Items Express!** | 10 | 38 s | Full mix: standard, fragile, crinkled, & PLU | 4,200 |

### 2. Rush Hour (Endless Shift)
- Start with **45 seconds** on the shift clock.
- Shoppers arrive continuously in 4–7 item orders separated by a **Customer Divider Bar**.
- Clearing each order (scanning all items + swiping the divider bar away) awards **+12 seconds** (scaling down gently to +7s at wave 8+) and an escalating wave bonus.
- **Dynamic Escalation:**
  - *Waves 1–2:* Packaged items + occasional fragile.
  - *Waves 3–4:* Produce PLU + crinkled bags enter rotation; belt speed rises.
  - *Waves 5+:* **Coupon Clipper** golden coupons flutter onto the belt (scan within 6s for `+250` + `+2s` time).

### 3. Daily Express Challenge
- Uses a deterministic date-seeded PRNG (`YYYY-MM-DD`) so every player worldwide faces the exact same **12-item Express Cart**, item order, and starting 3D barcode rotations.
- Tracks personal best **Clear Time** and **Best Score** locally (ready for leaderboard API hookup).

### 4. Self Check-Out Mode ("Shopper DIY")
- Replaces the single-file conveyor belt with a **jumbled wire-mesh shopping cart** holding all trip items at once (`SC-1 Quick Basket`, `SC-2 Sunday Cart`, `SC-3 Holiday Mega-Cart`).
- **Strategic Cart Picking:** Players pick items out of the pile in any order they want—e.g. chaining easy packaged boxes to build Turbo Lane before pulling out produce PLUs or fragile cakes.
- **Self-Checkout Kiosk Quirks:**
  - **Live POS Kiosk Ticker & Itemized Receipt** displaying subtotal and robotic prompts.
  - **Flaky Bagging Scale ("UNEXPECTED ITEM IN BAGGING AREA!"):** Triggered if you drop an unscanned item in the bag or during periodic scale hiccups—slam the **RE-TARE SCALE** button to clear it for `+100`.
  - **Flashing Clerk Light ("ATTENDANT NEEDED!"):** Special items (`Sparkling Cider 4-Pk`, `Manager Clearance Box`) trigger a flashing red/blue lane beacon—rapidly tap/wave 3× to get clerk approval (`+150`).
  - **Bring Your Own Bag Pop-Bonus:** Quick-tap eco bonus (`+150 pts`, `+2.5s`) at trip start.
  - **Contactless "TAP TO PAY!" Finale:** Once the cart is empty, tap the glowing card terminal to finalize the order and collect your time bonus.

---

## 6. Audio, Visuals & Game Feel ("Juice")

- **Visual Direction:** Clean, tactile stylized retail arcade aesthetic—warm supermarket laminate counters, charcoal conveyor slats with moving chevron stripes, glowing crimson/emerald optical scanner deck, and bold packaging colors so barcodes pop immediately.
- **Procedural Retail ASMR (Web Audio API):**
  - **Scanner Beep:** Pure dual-oscillator square/sine retail beep that ascends a pentatonic scale with streak count.
  - **Laser Hum / Lock Tick:** Subtle high-frequency shimmer when barcode enters amber proximity.
  - **Bag Thud / Rustle:** Filtered noise burst on clean bagging; bubbly celebratory chime on Turbo activation.
  - **Fragile Shatter:** Layered metallic glass transient + descending failure tone.
  - **PLU Keypad:** Crisp POS terminal tactile pips + confirmation register *ka-ching!*
  - **Receipt Tear:** Bandpass-filtered serrated paper *zzzzip-rip!* on customer completion.
- **Micro-Feedback:** Subtle camera punch on Turbo Lane, floating score popups (`SNAP! +150`, `GENTLE! +175`), speed-arc gauge around fragile items during bagging, and pulsing directional edge hints showing which direction to spin a hidden barcode.

---

## 7. Technical Architecture (Playable Vertical Slice)

The vertical slice is engineered as a **zero-dependency, offline-capable HTML5 web & mobile application**:
- `index.html` — Responsive viewport shell supporting both desktop landscape and mobile portrait touch play.
- `css/styles.css` — Adaptive arcade HUD, Express Lane stage cards, tactile PLU keypad overlay, and summary modals.
- `js/audio.js` — Synthesized Web Audio API retail sound engine (zero external audio files required).
- `js/items.js` — Complete grocery item definitions, procedural packaging textures, Express Lane stage configs, and seeded Daily Challenge generator.
- `js/renderer3d.js` — Custom 60fps 3D quaternion projection engine on `<canvas>` rendering rotatable 3D boxes, cylinders, jars, cartons, produce, perspective-mapped live barcodes, laser sweep effects, and particles.
- `js/game.js` — Input gesture recognizer (swipe grab, 3D trackball rotation, velocity-checked bagging, double-tap unwrinkle), combo/Turbo engine, Rush Hour & Express Lane loop, and `localStorage` persistence.
