# SCAN RACE

A casual, fast-paced web and mobile grocery checkout arcade game built with zero external dependencies (HTML5 Canvas 3D quaternion renderer + Web Audio API).

## Quick Start

Open `index.html` directly in your browser, or run a local server:

```bash
python3 -m http.server 8765
```

Then visit `http://localhost:8765/`.

## Features
- **Core Dexterity Loop:** Swipe/grab items from the virtual cart belt, rotate 3D packages to align barcodes with the bi-optic laser scanner, and flick them into the bagging chute.
- **Combos & Turbo Lane:** Ascending pentatonic beep streaks (`1×` → `8×`) and **Turbo Lane** fever mode with auto-bagging, auto-weighing, and `2×` stacked score.
- **Obstacles:** Velocity-sensitive **Fragile Goods** (eggs, glass marinara jars, cakes, bulbs), **Produce PLU Lookups** (4-digit keypad), **Crinkled Bags** (rub or double-tap to smooth), and **Customer Divider Bars**.
- **Modes:** 5 curated **Express Lane** challenges (`E-1`–`E-5`), **Self Check-Out** DIY shopping cart mode (`SC-1`–`SC-3`) with jumbled cart picking, flaky scale alerts, clerk checks & Tap-to-Pay, endless **Rush Hour** shift, and a date-seeded **Daily Express Cart**.
- **Swappable Food Label Packs:** Switch seamlessly on the menu between **🤪 Parody Mart** (funny parody names & cartoon vector graphics on 3D packages), **🏪 Classic Grocer** (realistic labels), and **✨ Artisanal Co-Op** (pretentious organic boutique labels), or register new packs via `ScanItems.registerFoodSet(id, def)`.

See [GAME_CONCEPT.md](GAME_CONCEPT.md) for the full Game Design Document.
