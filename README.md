HI GUYS THIS IS SIDE PROJECT BUILT COMPLETELY WITH ANTIGRAVITY DONT TAKE IT SERIOUSLY, IT DOSN'T WORK PROPERLY ALSO UI IS NOT THAT MUCH GOOD 




# RailPulse - Where Is My Train: Live Reality Tracker 🚆⚡

[![Live on Vercel](https://img.shields.io/badge/Live%20Website-Vercel-282B4A?style=for-the-badge&logo=vercel)](https://whereismytrain-seven.vercel.app/)
[![GitHub Pages](https://img.shields.io/badge/Live%20Mirror-GitHub%20Pages-32365C?style=for-the-badge&logo=github)](https://mohammed-ashraf-shaik.github.io/where_is_my_train/)
[![GitHub Repo](https://img.shields.io/badge/GitHub-Repository-F26419?style=for-the-badge&logo=github)](https://github.com/Mohammed-Ashraf-Shaik/where_is_my_train)
[![License](https://img.shields.io/badge/License-MIT-EEEBDA?style=for-the-badge)](LICENSE)

> 🌐 **Live Production Website (Vercel)**: **[https://whereismytrain-seven.vercel.app/](https://whereismytrain-seven.vercel.app/)**  
> 🪞 **GitHub Pages Mirror**: [https://mohammed-ashraf-shaik.github.io/where_is_my_train/](https://mohammed-ashraf-shaik.github.io/where_is_my_train/)

**RailPulse** is a real-time railway tracking engine designed with a dual-theme **Midnight Indigo (`#282B4A`)** and **Cream Vanilla (`#EEEBDA`)** editorial aesthetic. Powered by sweep-tested kinematic physics, station-aligned Catmull-Rom track geometry, driver cockpit & 2.5D platform views, procedural Web Audio synthesis, offline PWA caching, and a 9-module Indian Railways travel suite inspired by *Where is my Train*.

---

## 🎨 Dual-Theme Editorial Design System (`🌙 Indigo` / `☀️ Vanilla`)
- **Midnight Indigo Mode (`dark`)**: Deep indigo track bed (`#17192D`), Midnight Indigo panels (`#282B4A`), inverted Cream Vanilla (`#EEEBDA`) active contrast pills, and warm transit orange (`#F26419`) CTAs.
- **Cream Vanilla Mode (`light`)**: Interactive header theme switch transforms all cards, controls, forms, and all three canvas views (`Track Reality`, `Cab Cockpit`, `Station 2.5D`) into Warm Cream Vanilla (`#EEEBDA` / `#FAF8F0`) with deep Midnight Indigo (`#282B4A`) ink.
- **ISO Railway Signal Palette**: Line Clear Green (`#2EC4B6`), Caution Amber (`#F6AE2D`), and Danger Red (`#E71D36`).

---

## 🌟 Key Features & Engineering Architecture

### 🚅 1. Reality-Synced Track Geometry & Multi-Perspective Stage
- **Station-Aligned Arc-Length Spline**: Distance calculation maps every track waypoint (`NDLS`, `CNB`, `PRYJ`, `BSB`, `KOTA`, `MMCT`, `LNL`, `PUNE`) directly to physical kilometer progression with articulated bogies, accordion rubber vestibules, twin headlights, and red blinking LV tail lamps.
- **Scenic Corridor Landmarks**: Renders flowing rivers under steel girder bridges (`Mirzapur Riverview`, `Chambal Bridge`, `Thane Viaduct`, `Bhor Ghat Viaduct`), Indian Railways kilometer milestones (`KM 150`, `KM 300`), OHE masts, and automated block signals.
- **Follow vs Full Route Overview Camera**: Switch seamlessly between close-up **Follow** mode (with mouse wheel / button zoom) and full-corridor **Route Map** overview.
- **Interactive Views**:
  - 🛰️ **Track Reality**: Overhead 2.5D corridor tracker with real-time weather FX (`Clear`, `Rain`, `Fog`, `Storm`).
  - 🚆 **Cab Cockpit**: Seamless perspective windshield HUD with approaching trackside signals matching live Kavach telemetry.
  - 🚉 **Station 2.5D**: Digital LED coach guidance boards, articulated arrival/through-run rake visuals, and dynamic boarding doors.

### 📊 2. Live Telemetry HUD & Clickable Running Status Stepper
- **Zero-Thrash Cached DOM Engine**: Updates speed gauge, throttle slider, GPS latitude/longitude, altitude AMSL, gradient, and Kavach signal aspects at 60 FPS with zero layout flicker.
- **Clickable Station Stepper**: Live progress bar and station milestone pills — click any station pill (`CNB`, `PRYJ`, `KOTA`, `LNL`) to preview approach deceleration, chime/brake acoustics, and platform docking.

### 📶 3. Progressive Web App (PWA) & Offline In-Train Mode
- **Offline Service Worker (`sw.js`)**: Pre-caches core assets and timetables with network/offline detection banner for uninterrupted tracking inside steel passenger coaches.
- **Geofenced Wake-Up Alarm**: Cell-tower ID triangulator paired with station arrival lead alerts (`10m` / `15m` / `25m`).

### 🛠️ 4. Modular State Store & 9-Module Travel Suite
- **Reactive Event Architecture ([appStore.js](js/core/appStore.js))**: Synchronized subsystem updates and non-blocking in-app toast notifications across all actions.
- **Modules Included**:
  1. 🧠 **Route Intelligence Concierge**: Voice mic input & Hindi/English TTS answers on live speed, arrival sides, delays, and emergency contacts.
  2. ⏱️ **Delay Predictor**: Atmospheric & section congestion slider modeling recovery confidence and slack buffers.
  3. 👥 **Platform Rush Heatmap**: Zone density breakdown (Engine / FOB / Rear) and coach-by-coach boarding crowd scores.
  4. 📡 **Cell-Tower & Wake-Up Alarm**: Offline GSM BTS signal telemetry and destination wake-up alarms.
  5. 🚃 **Coach & PNR Suite**: Full rake formation, Foot Overbridge walking distance calculator ([platformWalkLocator.js](js/components/platformWalkLocator.js)), 10-digit PNR lookup, and WhatsApp Live Trip Sharing.
  6. 🚉 **Live Station Board**: Station arrival/departure signboard with station-to-station direct train search.
  7. 🪑 **Berth Map & Seat Inspector**: Interactive layouts for `CC`, `EC`, `3A`, and `2A` with seat amenities.
  8. 🍱 **IRCTC e-Catering**: Regional food explorer with **All / Pure Veg / Non-Veg** filters and coach seat delivery ordering.
  9. ⚡ **Traction & Track Topology**: 25kV regenerative energy meter, elevation AMSL bezier profile, neutral section VCB monitor, and caution orders.

---

## 🚀 Live Deployment & Local Setup

### Production Hosting
- **Vercel (Primary Live Site)**: **[https://whereismytrain-seven.vercel.app/](https://whereismytrain-seven.vercel.app/)** *(configured via [vercel.json](vercel.json), auto-deployed from `main`)*
- **GitHub Pages (Mirror)**: Configured via [.github/workflows/deploy.yml](.github/workflows/deploy.yml) and `gh-pages` branch at **[https://mohammed-ashraf-shaik.github.io/where_is_my_train/](https://mohammed-ashraf-shaik.github.io/where_is_my_train/)**

### Local Development Preview
```powershell
python server.py
# Opens automatically at http://localhost:8000
```

---

## 🎮 Keyboard Controls & Shortcuts
- `Space` — Sound Locomotive Horn
- `W` — Accelerate Throttle
- `S` — Toggle Emergency Brake
- `C` — Cycle Camera Views (`Track Reality` ➔ `Cab Cockpit` ➔ `Station 2.5D`)
- `M` — Mute / Unmute Audio Engine

---

Designed with ❤️ for Indian Railways travelers and commuters worldwide.
