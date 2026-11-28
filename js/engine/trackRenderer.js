/**
 * RailPulse - High-Fidelity 2.5D Canvas Track & Train Renderer
 * Features:
 * - Arc-length & station-distance synchronized Catmull-Rom track spline (zero teleportation or station overlap)
 * - Scenic reality landmarks: river truss bridges, viaduct gorges, KM stones, level crossings & OHE masts
 * - Switchable "Follow Train" vs "Full Route Overview" camera with smooth zoom & drag/click support
 * - Dual-theme support: Midnight Indigo Night (#282B4A) & Cream Vanilla Daylight (#EEEBDA)
 */

import { WeatherFXEngine } from "./weatherFX.js";

export class TrackRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.train = null;
    this.physics = null;
    this.weatherFX = new WeatherFXEngine(canvas);

    this.cameraX = 0;
    this.cameraY = 0;
    this.zoom = 1.25;
    this.viewMode = "follow"; // "follow" | "overview"
    this.isNightMode = true;
    this.snapCamera = true;

    this.samples = [];
    this.stationMarkers = [];
    this.riverZones = [];
    this.totalArcPx = 1;
    this.sparks = [];

    this.displayWidth = 800;
    this.displayHeight = 460;
    this.resize();
    window.addEventListener("resize", () => this.resize());

    this.canvas.addEventListener(
      "wheel",
      (e) => {
        if (this.viewMode === "overview") return;
        e.preventDefault();
        const zoomDelta = e.deltaY * -0.001;
        this.zoom = Math.min(2.2, Math.max(0.75, this.zoom + zoomDelta));
      },
      { passive: false }
    );
  }

  resize() {
    const rect = this.canvas.parentElement?.getBoundingClientRect();
    const w = Math.max(300, rect?.width || 800);
    const h = Math.max(240, rect?.height || 460);
    const dpr = window.devicePixelRatio || 1;

    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.displayWidth = w;
    this.displayHeight = h;
  }

  setTrain(trainData, physicsEngine) {
    this.train = trainData;
    this.physics = physicsEngine;
    this.sparks = [];
    this.buildRouteGeometry();
    this.snapCamera = true;
  }

  setTheme(isNight) {
    this.isNightMode = isNight;
  }

  setViewMode(mode) {
    this.viewMode = mode === "overview" ? "overview" : "follow";
    this.snapCamera = true;
  }

  setZoom(val) {
    this.zoom = Math.min(2.2, Math.max(0.75, val));
  }

  /**
   * Builds a station-aligned Catmull-Rom LUT so kilometer progression matches trackPath station nodes 1:1
   */
  buildRouteGeometry() {
    const pts = this.train.trackPath;
    const stations = this.train.stations;
    const totalRouteKm = stations[stations.length - 1].distanceKm || 1;

    // 1. Assign exact distanceKm to every point in trackPath
    const nodeKm = new Array(pts.length).fill(null);
    pts.forEach((p, idx) => {
      if (p.code) {
        const st = stations.find((s) => s.code === p.code);
        if (st) nodeKm[idx] = st.distanceKm;
      }
    });
    if (nodeKm[0] === null) nodeKm[0] = 0;
    if (nodeKm[pts.length - 1] === null) nodeKm[pts.length - 1] = totalRouteKm;

    // Fill intermediate non-station nodes by linear interpolation between anchor stations
    let lastAnchor = 0;
    for (let i = 1; i < pts.length; i++) {
      if (nodeKm[i] !== null) {
        const span = i - lastAnchor;
        const startKm = nodeKm[lastAnchor];
        const endKm = nodeKm[i];
        for (let k = 1; k < span; k++) {
          nodeKm[lastAnchor + k] = startKm + ((endKm - startKm) * k) / span;
        }
        lastAnchor = i;
      }
    }

    // 2. Sample dense LUT (480 steps) with arc-length and exact routeKm
    const totalSegments = pts.length - 1;
    const steps = 480;
    this.samples = [];
    let cumArc = 0;

    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const scaled = Math.min(totalSegments - 0.0001, u * totalSegments);
      const segIdx = Math.floor(scaled);
      const segT = scaled - segIdx;

      const pt = this.evalCatmullRom(pts, segIdx, segT);
      const kmStart = nodeKm[segIdx];
      const kmEnd = nodeKm[Math.min(pts.length - 1, segIdx + 1)];
      const routeKm = kmStart + (kmEnd - kmStart) * segT;

      if (i > 0) {
        const prev = this.samples[i - 1];
        cumArc += Math.hypot(pt.x - prev.x, pt.y - prev.y);
      }

      this.samples.push({
        u,
        x: pt.x,
        y: pt.y,
        angle: pt.angle,
        arcPx: cumArc,
        routeKm
      });
    }
    this.totalArcPx = Math.max(1, cumArc);

    // 3. Cache exact station render anchors from trackPath station nodes
    this.stationMarkers = stations.map((st, stIdx) => {
      const pathIdx = pts.findIndex((p) => p.code === st.code);
      const u = pathIdx >= 0 ? pathIdx / totalSegments : st.distanceKm / totalRouteKm;
      const sample = this.getSampleAtU(u);
      // Alternate label placement side on crowded terminal approaches (like SVJR vs PUNE)
      const labelSide = stIdx === stations.length - 2 && stations.length > 4 ? -1 : 1;
      return { ...st, ...sample, labelSide };
    });

    // 4. Identify scenic bridges / rivers / viaducts from waypoint labels
    this.riverZones = [];
    pts.forEach((p, idx) => {
      const lbl = (p.label || "").toLowerCase();
      if (lbl.includes("bridge") || lbl.includes("river") || lbl.includes("viaduct") || lbl.includes("ghat")) {
        const sample = this.getSampleAtU(idx / totalSegments);
        this.riverZones.push({ label: p.label, ...sample });
      }
    });
  }

  evalCatmullRom(pts, index, segT) {
    const p0 = pts[Math.max(0, index - 1)];
    const p1 = pts[index];
    const p2 = pts[Math.min(pts.length - 1, index + 1)];
    const p3 = pts[Math.min(pts.length - 1, index + 2)];

    const t2 = segT * segT;
    const t3 = t2 * segT;

    const x =
      0.5 *
      (2 * p1.x +
        (-p0.x + p2.x) * segT +
        (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
        (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);

    const y =
      0.5 *
      (2 * p1.y +
        (-p0.y + p2.y) * segT +
        (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
        (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);

    const dx =
      0.5 *
      ((-p0.x + p2.x) +
        2 * (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * segT +
        3 * (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t2);

    const dy =
      0.5 *
      ((-p0.y + p2.y) +
        2 * (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * segT +
        3 * (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t2);

    return { x, y, angle: Math.atan2(dy, dx) };
  }

  getSampleAtU(u) {
    if (!this.samples.length) return { x: 100, y: 300, angle: 0, arcPx: 0, routeKm: 0 };
    const idx = Math.min(this.samples.length - 1, Math.max(0, Math.round(u * (this.samples.length - 1))));
    return this.samples[idx];
  }

  getSampleAtKm(km) {
    if (!this.samples.length) return { x: 100, y: 300, angle: 0, arcPx: 0, routeKm: 0 };
    for (let i = 0; i < this.samples.length - 1; i++) {
      const a = this.samples[i];
      const b = this.samples[i + 1];
      if (km <= b.routeKm) {
        const span = b.routeKm - a.routeKm || 1;
        const frac = Math.max(0, Math.min(1, (km - a.routeKm) / span));
        return {
          x: a.x + (b.x - a.x) * frac,
          y: a.y + (b.y - a.y) * frac,
          angle: a.angle + (b.angle - a.angle) * frac,
          arcPx: a.arcPx + (b.arcPx - a.arcPx) * frac,
          routeKm: km
        };
      }
    }
    return this.samples[this.samples.length - 1];
  }

  /**
   * Returns exact world position offset backwards along track in pixels (never wraps around the map!)
   */
  getPointAtArcBehind(headArcPx, behindPx) {
    const targetArc = headArcPx - behindPx;
    if (targetArc <= 0) {
      // Extend cleanly along initial entry tangent before origin station
      const first = this.samples[0];
      return {
        x: first.x + Math.cos(first.angle) * targetArc,
        y: first.y + Math.sin(first.angle) * targetArc,
        angle: first.angle
      };
    }

    for (let i = 0; i < this.samples.length - 1; i++) {
      const a = this.samples[i];
      const b = this.samples[i + 1];
      if (targetArc <= b.arcPx) {
        const span = b.arcPx - a.arcPx || 1;
        const frac = Math.max(0, Math.min(1, (targetArc - a.arcPx) / span));
        return {
          x: a.x + (b.x - a.x) * frac,
          y: a.y + (b.y - a.y) * frac,
          angle: a.angle + (b.angle - a.angle) * frac
        };
      }
    }
    return this.samples[this.samples.length - 1];
  }

  render() {
    if (!this.train || !this.physics || !this.samples.length) return;

    const ctx = this.ctx;
    const width = this.displayWidth;
    const height = this.displayHeight;

    const trainSample = this.getSampleAtKm(this.physics.traveledKm);

    // Camera calculation ("follow" vs full-route "overview")
    let activeZoom = this.zoom;
    let targetCamX = trainSample.x - width / (2 * activeZoom);
    let targetCamY = trainSample.y - height / (2 * activeZoom);

    if (this.viewMode === "overview") {
      const xs = this.samples.map((s) => s.x);
      const ys = this.samples.map((s) => s.y);
      const minX = Math.min(...xs) - 100;
      const maxX = Math.max(...xs) + 100;
      const minY = Math.min(...ys) - 90;
      const maxY = Math.max(...ys) + 110;

      activeZoom = Math.min(width / (maxX - minX), height / (maxY - minY));
      targetCamX = (minX + maxX) / 2 - width / (2 * activeZoom);
      targetCamY = (minY + maxY) / 2 - height / (2 * activeZoom);
    }

    if (this.snapCamera) {
      this.cameraX = targetCamX;
      this.cameraY = targetCamY;
      this.snapCamera = false;
    } else {
      this.cameraX += (targetCamX - this.cameraX) * 0.1;
      this.cameraY += (targetCamY - this.cameraY) * 0.1;
    }

    ctx.save();
    ctx.clearRect(0, 0, width, height);

    this.drawTerrain(width, height);

    ctx.scale(activeZoom, activeZoom);
    ctx.translate(-this.cameraX, -this.cameraY);

    // 1. Scenic River Crossings & Truss Bridges
    this.drawBridgesAndWater();

    // 2. Track Ballast Bed, Sleepers & Steel Rails
    this.drawBallast();
    this.drawSleepers();
    this.drawSteelRails();

    // 3. Intermediate Track Landmarks & Mileposts
    this.drawMileposts();

    // 4. Station Platforms & IR Signboards
    this.drawStations(trainSample);

    // 5. Automated Signals & Catenary OHE Poles
    this.drawSignals();
    this.drawCatenaryPoles();

    // 6. Articulated Moving Train Rake + Live Callout Badge
    this.drawTrainRake(trainSample);

    // 7. Pantograph Sparks
    this.drawSparks(trainSample);

    ctx.restore();

    // 8. Dynamic Weather Atmospheric Overlay
    this.weatherFX.render(width, height);
  }

  drawTerrain(width, height) {
    const ctx = this.ctx;
    const grad = ctx.createRadialGradient(width / 2, height / 2, 60, width / 2, height / 2, width * 0.9);
    if (this.isNightMode) {
      grad.addColorStop(0, "#282B4A");
      grad.addColorStop(1, "#16182C");
    } else {
      grad.addColorStop(0, "#FAF8F0");
      grad.addColorStop(1, "#EAE6D3");
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Subtle railway survey coordinate grid
    ctx.strokeStyle = this.isNightMode ? "rgba(238, 235, 218, 0.04)" : "rgba(40, 43, 74, 0.05)";
    ctx.lineWidth = 1;
    const gridSize = 48;
    const startX = -(((this.cameraX % gridSize) + gridSize) % gridSize);
    const startY = -(((this.cameraY % gridSize) + gridSize) % gridSize);
    ctx.beginPath();
    for (let x = startX; x < width; x += gridSize) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = startY; y < height; y += gridSize) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();
  }

  drawBridgesAndWater() {
    const ctx = this.ctx;
    this.riverZones.forEach((rz) => {
      ctx.save();
      ctx.translate(rz.x, rz.y);
      ctx.rotate(rz.angle);

      // Scenic river water channel flowing perpendicular beneath the track
      ctx.fillStyle = this.isNightMode ? "rgba(46, 108, 164, 0.28)" : "rgba(56, 149, 211, 0.25)";
      ctx.fillRect(-35, -180, 70, 360);

      // Ripples
      ctx.strokeStyle = this.isNightMode ? "rgba(106, 213, 255, 0.22)" : "rgba(255, 255, 255, 0.55)";
      ctx.lineWidth = 1.2;
      for (let ry = -130; ry <= 130; ry += 35) {
        ctx.beginPath();
        ctx.moveTo(-22, ry);
        ctx.lineTo(22, ry + 8);
        ctx.stroke();
      }

      // Steel Girder Bridge Truss Sides
      ctx.fillStyle = this.isNightMode ? "#383D68" : "#656988";
      ctx.fillRect(-52, -26, 104, 5);
      ctx.fillRect(-52, 21, 104, 5);

      // Landmark Tag
      ctx.fillStyle = this.isNightMode ? "rgba(238,235,218,0.55)" : "rgba(40,43,74,0.7)";
      ctx.font = "600 9px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(rz.label, 0, -34);

      ctx.restore();
    });
  }

  drawBallast() {
    const ctx = this.ctx;
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    const leadPts = this.getLeadInPoints(160);
    const drawFullCurve = () => {
      ctx.beginPath();
      leadPts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      this.samples.forEach((s) => ctx.lineTo(s.x, s.y));
      ctx.stroke();
    };

    ctx.strokeStyle = this.isNightMode ? "#141626" : "#CFC9B4";
    ctx.lineWidth = 40;
    drawFullCurve();

    ctx.strokeStyle = this.isNightMode ? "#1E2138" : "#DDD7C3";
    ctx.lineWidth = 30;
    drawFullCurve();

    ctx.restore();
  }

  getLeadInPoints(leadPx = 160) {
    if (!this.samples.length) return [];
    const first = this.samples[0];
    const pts = [];
    for (let d = leadPx; d > 0; d -= 20) {
      pts.push({
        x: first.x - Math.cos(first.angle) * d,
        y: first.y - Math.sin(first.angle) * d,
        angle: first.angle
      });
    }
    return pts;
  }

  drawSleepers() {
    const ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = this.isNightMode ? "#3B3F68" : "#9E9783";
    ctx.lineWidth = 4.2;

    const stepPx = 10;
    for (let arc = -160; arc <= this.totalArcPx; arc += stepPx) {
      const pt = arc < 0 ? this.getPointAtArcBehind(0, -arc) : this.getPointAtArcBehind(arc, 0);
      const perp = pt.angle + Math.PI / 2;
      const len = 15;
      ctx.beginPath();
      ctx.moveTo(pt.x + Math.cos(perp) * len, pt.y + Math.sin(perp) * len);
      ctx.lineTo(pt.x - Math.cos(perp) * len, pt.y - Math.sin(perp) * len);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawSteelRails() {
    const ctx = this.ctx;
    ctx.save();
    const gaugeHalf = 7.5;
    const allPts = [...this.getLeadInPoints(160), ...this.samples];

    for (let side = -1; side <= 1; side += 2) {
      ctx.strokeStyle = this.isNightMode ? "#0F111E" : "#6E695B";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      allPts.forEach((pt, i) => {
        const perp = pt.angle + Math.PI / 2;
        const rx = pt.x + Math.cos(perp) * (gaugeHalf * side);
        const ry = pt.y + Math.sin(perp) * (gaugeHalf * side);
        if (i === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      });
      ctx.stroke();

      ctx.strokeStyle = this.isNightMode ? "#EEEBDA" : "#282B4A";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      allPts.forEach((pt, i) => {
        const perp = pt.angle + Math.PI / 2;
        const rx = pt.x + Math.cos(perp) * (gaugeHalf * side);
        const ry = pt.y + Math.sin(perp) * (gaugeHalf * side);
        if (i === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      });
      ctx.stroke();
    }
    ctx.restore();
  }

  drawMileposts() {
    const ctx = this.ctx;
    const totalKm = this.physics.totalRouteKm || 750;
    const stepKm = totalKm > 400 ? 150 : 50;

    for (let km = stepKm; km < totalKm - 20; km += stepKm) {
      const pt = this.getSampleAtKm(km);
      const perp = pt.angle - Math.PI / 2;
      const mx = pt.x + Math.cos(perp) * 32;
      const my = pt.y + Math.sin(perp) * 32;

      ctx.save();
      ctx.fillStyle = "#F6AE2D";
      ctx.fillRect(mx - 14, my - 7, 28, 13);
      ctx.strokeStyle = "#181A2D";
      ctx.lineWidth = 1;
      ctx.strokeRect(mx - 14, my - 7, 28, 13);
      ctx.fillStyle = "#181A2D";
      ctx.font = "bold 7.5px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`KM ${km}`, mx, my);
      ctx.restore();
    }
  }

  drawStations(trainSample) {
    const ctx = this.ctx;
    const currentKm = this.physics.traveledKm;

    this.stationMarkers.forEach((st) => {
      const isPassed = currentKm >= st.distanceKm;
      const isApproaching = !isPassed && st.distanceKm - currentKm < 25;
      const side = st.labelSide || 1;

      ctx.save();
      ctx.translate(st.x, st.y);
      ctx.rotate(st.angle);

      // Platform slab
      const platY = side > 0 ? 18 : -44;
      ctx.fillStyle = this.isNightMode ? "#212442" : "#D6D1BF";
      ctx.strokeStyle = isApproaching
        ? "#F26419"
        : isPassed
        ? "#2EC4B6"
        : this.isNightMode
        ? "#EEEBDA"
        : "#282B4A";
      ctx.lineWidth = 1.6;
      ctx.fillRect(-68, platY, 136, 26);
      ctx.strokeRect(-68, platY, 136, 26);

      // Tactile Yellow Edge Strip
      ctx.fillStyle = "#F6AE2D";
      ctx.fillRect(-66, side > 0 ? platY + 1 : platY + 22, 132, 3);

      // Authentic Yellow-Black IR Nameboard (dynamically sized so names never clip)
      const boardY = side > 0 ? 48 : -68;
      ctx.font = "bold 9px sans-serif";
      const labelTxt = `${st.code} · ${st.name.toUpperCase()}`;
      const boardW = Math.max(106, ctx.measureText(labelTxt).width + 18);
      ctx.fillStyle = "#FFDD00";
      ctx.fillRect(-boardW / 2, boardY, boardW, 20);
      ctx.strokeStyle = "#181A2D";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-boardW / 2, boardY, boardW, 20);

      ctx.fillStyle = "#181A2D";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(labelTxt, 0, boardY + 10.5);

      // Platform Badge
      ctx.fillStyle = isPassed ? "#2EC4B6" : "#F26419";
      ctx.beginPath();
      ctx.arc(52, platY + 13, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#181A2D";
      ctx.font = "bold 8px sans-serif";
      ctx.fillText(`P${st.platform}`, 52, platY + 13.5);

      ctx.restore();
    });
  }

  drawSignals() {
    const ctx = this.ctx;
    const signalAspect = this.physics.currentSignal;

    for (let t = 0.16; t < 0.92; t += 0.24) {
      const pt = this.getSampleAtU(t);
      const perp = pt.angle - Math.PI / 2;
      const sx = pt.x + Math.cos(perp) * 24;
      const sy = pt.y + Math.sin(perp) * 24;

      ctx.save();
      ctx.strokeStyle = "#4E537A";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx, sy - 18);
      ctx.stroke();

      ctx.fillStyle = "#10121F";
      ctx.fillRect(sx - 5, sy - 32, 10, 18);
      ctx.strokeStyle = "#EEEBDA";
      ctx.lineWidth = 1;
      ctx.strokeRect(sx - 5, sy - 32, 10, 18);

      let color = "#2EC4B6";
      if (signalAspect === "RED") color = "#E71D36";
      else if (signalAspect === "YELLOW" || signalAspect === "DOUBLE_YELLOW") color = "#F6AE2D";

      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(sx, sy - 23, 3.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  drawCatenaryPoles() {
    const ctx = this.ctx;
    const poleCount = 40;
    for (let i = 0; i < poleCount; i++) {
      const pt = this.getSampleAtU(i / poleCount);
      const perp = pt.angle + Math.PI / 2;
      const px = pt.x + Math.cos(perp) * 25;
      const py = pt.y + Math.sin(perp) * 25;

      ctx.save();
      ctx.fillStyle = this.isNightMode ? "#454B7A" : "#7F7A6A";
      ctx.beginPath();
      ctx.arc(px, py, 2.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = this.isNightMode ? "rgba(238,235,218,0.16)" : "rgba(40,43,74,0.22)";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawTrainRake(trainSample) {
    const ctx = this.ctx;
    const coaches = this.train.rakeComposition || [];
    const coachLength = 42;
    const coachGap = 5;
    const totalCoaches = Math.min(8, coaches.length);

    for (let c = totalCoaches - 1; c >= 0; c--) {
      const behindPx = c * (coachLength + coachGap);
      const cPos = this.getPointAtArcBehind(trainSample.arcPx, behindPx);

      ctx.save();
      ctx.translate(cPos.x, cPos.y);
      ctx.rotate(cPos.angle);

      // Accordion vestibule gangway linking to preceding coach
      if (c > 0) {
        ctx.fillStyle = "#121422";
        ctx.fillRect(coachLength / 2 - 1, -5.5, coachGap + 2, 11);
        ctx.strokeStyle = "#3B406B";
        ctx.lineWidth = 0.8;
        ctx.strokeRect(coachLength / 2 - 1, -5.5, coachGap + 2, 11);
      }

      // Bogies
      this.drawBogieTruck(ctx, -coachLength / 2 + 9);
      this.drawBogieTruck(ctx, coachLength / 2 - 9);

      if (c === 0) {
        this.drawLocomotive(ctx, coachLength);
      } else {
        this.drawPassengerCoach(ctx, coachLength, coaches[c], c === totalCoaches - 1);
      }

      ctx.restore();
    }

    // Crisp Floating Reality Tracker Marker over Locomotive
    if (this.viewMode === "overview") {
      ctx.save();
      const pulse = 10 + Math.sin(performance.now() * 0.006) * 4;
      ctx.strokeStyle = "#F26419";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(trainSample.x, trainSample.y, pulse + 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(trainSample.x, trainSample.y - 28);
    ctx.fillStyle = this.isNightMode ? "#EEEBDA" : "#282B4A";
    ctx.beginPath();
    ctx.roundRect(-48, -12, 96, 20, 6);
    ctx.fill();
    ctx.fillStyle = this.isNightMode ? "#282B4A" : "#EEEBDA";
    ctx.font = "bold 9.5px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`${this.train.number} · ${Math.round(this.physics.speedKmh)} km/h`, 0, -2);
    ctx.restore();
  }

  drawBogieTruck(ctx, offsetX) {
    ctx.save();
    ctx.fillStyle = "#181A2D";
    ctx.fillRect(offsetX - 5.5, -7.5, 11, 15);
    ctx.fillStyle = "#C8C5B4";
    ctx.fillRect(offsetX - 4.5, -8.5, 3.5, 1.8);
    ctx.fillRect(offsetX + 1, -8.5, 3.5, 1.8);
    ctx.fillRect(offsetX - 4.5, 6.7, 3.5, 1.8);
    ctx.fillRect(offsetX + 1, 6.7, 3.5, 1.8);
    ctx.restore();
  }

  drawLocomotive(ctx, len) {
    const isVandeBharat = this.train.number.includes("22436") || this.train.name.includes("Vande Bharat");

    if (this.isNightMode) {
      const coneGrad = ctx.createRadialGradient(len / 2 + 12, 0, 4, len / 2 + 165, 0, 65);
      coneGrad.addColorStop(0, "rgba(255, 248, 220, 0.9)");
      coneGrad.addColorStop(0.35, "rgba(242, 100, 25, 0.3)");
      coneGrad.addColorStop(1, "rgba(40, 43, 74, 0)");

      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(len / 2 + 12, -5);
      ctx.lineTo(len / 2 + 165, -62);
      ctx.lineTo(len / 2 + 165, 62);
      ctx.lineTo(len / 2 + 12, 5);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = isVandeBharat ? "#EEEBDA" : "#991B1B";
    ctx.strokeStyle = isVandeBharat ? "#282B4A" : "#4A1111";
    ctx.lineWidth = 1.6;

    ctx.beginPath();
    ctx.moveTo(-len / 2, -8.5);
    ctx.lineTo(len / 2 - 7, -8.5);
    ctx.quadraticCurveTo(len / 2 + 16, 0, len / 2 - 7, 8.5);
    ctx.lineTo(-len / 2, 8.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Livery stripe
    ctx.fillStyle = isVandeBharat ? "#282B4A" : "#F6AE2D";
    ctx.fillRect(-len / 2, -3, len - 5, 6);

    // Glazed Cockpit Windshield
    ctx.fillStyle = "#121422";
    ctx.beginPath();
    ctx.moveTo(len / 2 - 7, -6);
    ctx.lineTo(len / 2 + 5, -2.5);
    ctx.lineTo(len / 2 + 5, 2.5);
    ctx.lineTo(len / 2 - 7, 6);
    ctx.closePath();
    ctx.fill();

    // Twin Headlights
    ctx.fillStyle = "#FFF9E6";
    ctx.shadowColor = "#F26419";
    ctx.shadowBlur = 10;
    ctx.fillRect(len / 2 + 7, -5, 3.5, 3);
    ctx.fillRect(len / 2 + 7, 2, 3.5, 3);
    ctx.shadowBlur = 0;

    // Pantograph arm
    ctx.strokeStyle = "#F26419";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-len / 2 + 7, -2);
    ctx.lineTo(-len / 2 + 13, -5.5);
    ctx.lineTo(-len / 2 + 19, 0);
    ctx.stroke();

    ctx.fillStyle = isVandeBharat ? "#EEEBDA" : "#181A2D";
    ctx.font = "bold 7.5px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("LOCO", -3, 0);
  }

  drawPassengerCoach(ctx, len, coachInfo, isTailCar) {
    const isVandeBharat = this.train.name.includes("Vande Bharat");

    ctx.fillStyle = isVandeBharat ? "#EEEBDA" : "#8A1C1C";
    ctx.strokeStyle = isVandeBharat ? "#282B4A" : "#4A1111";
    ctx.lineWidth = 1.3;

    ctx.fillRect(-len / 2, -8, len, 16);
    ctx.strokeRect(-len / 2, -8, len, 16);

    ctx.fillStyle = isVandeBharat ? "#282B4A" : "#F6AE2D";
    ctx.fillRect(-len / 2, -2.2, len, 4.4);

    ctx.fillStyle = this.isNightMode ? "#FFF5C0" : "#282B4A";
    const winW = 4;
    const winGap = 2.6;
    for (let w = -len / 2 + 5; w < len / 2 - 5; w += winW + winGap) {
      ctx.fillRect(w, -7, winW, 2.5);
      ctx.fillRect(w, 4.5, winW, 2.5);
    }

    // Rooftop AC + Coach code
    ctx.fillStyle = "#32365C";
    ctx.fillRect(-10, -3.5, 20, 7);
    ctx.fillStyle = "#EEEBDA";
    ctx.font = "bold 7px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(coachInfo?.code || "C1", 0, 0);

    // Blinking Red LV Tail Lamp on rear guard car
    if (isTailCar && Math.floor(performance.now() / 500) % 2 === 0) {
      ctx.fillStyle = "#E71D36";
      ctx.shadowColor = "#E71D36";
      ctx.shadowBlur = 8;
      ctx.fillRect(-len / 2 - 2, -2, 2.5, 4);
      ctx.shadowBlur = 0;
    }
  }

  drawSparks(trainSample) {
    const ctx = this.ctx;
    if (this.physics.speedKmh > 70 && Math.random() < 0.14) {
      this.sparks.push({
        x: trainSample.x + (Math.random() - 0.5) * 6,
        y: trainSample.y + (Math.random() - 0.5) * 6,
        vx: (Math.random() - 0.5) * 3.5,
        vy: (Math.random() - 0.5) * 3.5,
        life: 1.0
      });
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.x += s.vx;
      s.y += s.vy;
      s.life -= 0.08;
      if (s.life <= 0) {
        this.sparks.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.fillStyle = `rgba(246, 174, 45, ${s.life})`;
      ctx.shadowColor = "#F26419";
      ctx.shadowBlur = 7;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}
