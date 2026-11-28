/**
 * RailPulse - Driver Cab Cockpit HUD Simulator
 * First-person perspective with continuous seamless sleeper perspective projection,
 * live approaching block signals matching Kavach telemetry, and Day/Night Vanilla/Indigo modes.
 */

export class CabView {
  constructor(container) {
    this.container = container;
    this.canvas = document.createElement("canvas");
    this.ctx = this.canvas.getContext("2d");
    this.canvas.className = "w-full h-full block";
    this.container.appendChild(this.canvas);

    this.physics = null;
    this.sound = null;
    this.phase = 0;
    this.isNightMode = true;

    this.width = 800;
    this.height = 460;
    this.resize();
    window.addEventListener("resize", () => this.resize());
  }

  resize() {
    const rect = this.container.getBoundingClientRect();
    const w = Math.max(300, rect.width || this.container.parentElement?.clientWidth || 800);
    const h = Math.max(240, rect.height || this.container.parentElement?.clientHeight || 460);
    const dpr = window.devicePixelRatio || 1;

    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.width = w;
    this.height = h;
  }

  setPhysics(physics, sound) {
    this.physics = physics;
    this.sound = sound;
  }

  setTheme(isNight) {
    this.isNightMode = isNight;
  }

  render() {
    if (!this.physics) return;
    if (this.width < 10 || this.height < 10) this.resize();

    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const tele = this.physics.getTelemetry();
    const speed = tele.speedKmh;

    // Advance continuous seamless phase
    const speedFactor = speed > 0 ? (speed / 160) * 0.032 + 0.002 : 0;
    this.phase = (this.phase + speedFactor) % 1.0;

    ctx.save();
    ctx.clearRect(0, 0, w, h);

    // 1. Sky & Horizon
    const horizonY = h * 0.42;
    const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
    if (this.isNightMode) {
      skyGrad.addColorStop(0, "#15172B");
      skyGrad.addColorStop(1, "#282B4A");
    } else {
      skyGrad.addColorStop(0, "#D8E6F3");
      skyGrad.addColorStop(1, "#EEEBDA");
    }
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, horizonY);

    if (this.isNightMode) {
      ctx.fillStyle = "rgba(238, 235, 218, 0.45)";
      for (let i = 0; i < 24; i++) {
        const sx = (i * 97) % w;
        const sy = (i * 43) % (horizonY - 10);
        ctx.fillRect(sx, sy, 1.5, 1.5);
      }
    }

    // 2. Ground Terrain
    const groundGrad = ctx.createLinearGradient(0, horizonY, 0, h);
    if (this.isNightMode) {
      groundGrad.addColorStop(0, "#212440");
      groundGrad.addColorStop(1, "#16182C");
    } else {
      groundGrad.addColorStop(0, "#DDD7C3");
      groundGrad.addColorStop(1, "#C8C1AA");
    }
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, horizonY, w, h - horizonY);

    // 3. Vanishing Point Perspective Railway Track
    const vanishingX = w * 0.5;
    const vanishingY = horizonY;

    ctx.fillStyle = this.isNightMode ? "#1A1C33" : "#B9B29B";
    ctx.beginPath();
    ctx.moveTo(vanishingX - 10, vanishingY);
    ctx.lineTo(vanishingX + 10, vanishingY);
    ctx.lineTo(w * 0.84, h);
    ctx.lineTo(w * 0.16, h);
    ctx.closePath();
    ctx.fill();

    // Seamless Concrete Sleepers
    const totalSleepers = 24;
    for (let i = 0; i < totalSleepers; i++) {
      const normZ = (i / totalSleepers + this.phase) % 1.0;
      if (normZ < 0.04) continue;
      const depth = normZ ** 2.2;
      const y = vanishingY + (h - vanishingY) * depth;
      const halfWidth = 6 + w * 0.32 * depth;
      const alpha = Math.sin(normZ * Math.PI);

      ctx.strokeStyle = this.isNightMode
        ? `rgba(60, 65, 108, ${alpha})`
        : `rgba(110, 104, 88, ${alpha})`;
      ctx.lineWidth = 2 + depth * 4;
      ctx.beginPath();
      ctx.moveTo(vanishingX - halfWidth, y);
      ctx.lineTo(vanishingX + halfWidth, y);
      ctx.stroke();
    }

    // Warm Headlamp Beam in night mode
    if (this.isNightMode) {
      const beamGrad = ctx.createRadialGradient(vanishingX, h * 0.72, 20, vanishingX, vanishingY + 20, w * 0.45);
      beamGrad.addColorStop(0, "rgba(255, 244, 200, 0.18)");
      beamGrad.addColorStop(1, "rgba(242, 100, 25, 0)");
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(vanishingX - 18, horizonY);
      ctx.lineTo(vanishingX + 18, horizonY);
      ctx.lineTo(w * 0.74, h);
      ctx.lineTo(w * 0.26, h);
      ctx.closePath();
      ctx.fill();
    }

    // Steel Rails
    ctx.strokeStyle = this.isNightMode ? "#EEEBDA" : "#282B4A";
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(vanishingX - 6, vanishingY);
    ctx.lineTo(w * 0.30, h);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(vanishingX + 6, vanishingY);
    ctx.lineTo(w * 0.70, h);
    ctx.stroke();

    // 4. Overhead OHE Catenary Wire & Portals
    ctx.strokeStyle = this.isNightMode ? "rgba(238, 235, 218, 0.35)" : "rgba(40, 43, 74, 0.35)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(vanishingX, vanishingY - 10);
    ctx.lineTo(vanishingX, 0);
    ctx.stroke();

    for (let p = 0; p < 4; p++) {
      const pNorm = (p / 4 + this.phase * 0.5) % 1.0;
      if (pNorm < 0.05) continue;
      const pDepth = pNorm ** 2.0;
      const py = vanishingY - 10 - horizonY * 0.85 * pDepth;
      const pw = w * 0.38 * pDepth;

      ctx.strokeStyle = this.isNightMode
        ? `rgba(106, 213, 255, ${pNorm * 0.65})`
        : `rgba(40, 43, 74, ${pNorm * 0.45})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(vanishingX - pw, py);
      ctx.lineTo(vanishingX + pw, py);
      ctx.stroke();
    }

    // 5. Approaching Trackside Signal Gantry matching live Kavach signal aspect!
    const sigNorm = Math.max(0.12, Math.min(0.95, 1.0 - tele.distanceToSignalM / 2000));
    const sigDepth = sigNorm ** 1.8;
    const sigX = vanishingX + 22 + w * 0.25 * sigDepth;
    const sigBaseY = vanishingY + (h * 0.32) * sigDepth;
    const sigH = 18 + 65 * sigDepth;

    let sigColor = "#2EC4B6";
    if (tele.currentSignal === "RED") sigColor = "#E71D36";
    else if (tele.currentSignal === "YELLOW" || tele.currentSignal === "DOUBLE_YELLOW") sigColor = "#F6AE2D";

    ctx.strokeStyle = this.isNightMode ? "#656988" : "#282B4A";
    ctx.lineWidth = Math.max(1.5, 4 * sigDepth);
    ctx.beginPath();
    ctx.moveTo(sigX, sigBaseY);
    ctx.lineTo(sigX, sigBaseY - sigH);
    ctx.stroke();

    ctx.fillStyle = "#10121F";
    ctx.fillRect(sigX - 4 * sigDepth - 3, sigBaseY - sigH - 6, 8 * sigDepth + 6, 16 * sigDepth + 8);
    ctx.fillStyle = sigColor;
    ctx.shadowColor = sigColor;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(sigX, sigBaseY - sigH + 2, 2.5 + 4 * sigDepth, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // 6. Locomotive Windshield Frame & Dashboard (leaves room below for floating controls)
    const dashY = h * 0.67;
    ctx.fillStyle = "#1C1E34";
    ctx.fillRect(0, dashY, w, h - dashY);

    ctx.fillStyle = "#16182C";
    // Left A-pillar
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w * 0.11, 0);
    ctx.lineTo(w * 0.07, dashY);
    ctx.lineTo(0, dashY);
    ctx.closePath();
    ctx.fill();
    // Right A-pillar
    ctx.beginPath();
    ctx.moveTo(w, 0);
    ctx.lineTo(w * 0.89, 0);
    ctx.lineTo(w * 0.93, dashY);
    ctx.lineTo(w, dashY);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#121424";
    ctx.fillRect(0, 0, w, 20);

    ctx.strokeStyle = "#F26419";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, dashY);
    ctx.lineTo(w, dashY);
    ctx.stroke();

    this.drawCabTelemetry(ctx, w, h, dashY, tele);
    ctx.restore();
  }

  drawCabTelemetry(ctx, w, h, dashY, tele) {
    // Kavach Protection Indicator
    ctx.fillStyle = "rgba(46, 196, 182, 0.15)";
    ctx.strokeStyle = "#2EC4B6";
    ctx.lineWidth = 1;
    ctx.fillRect(18, dashY + 12, 148, 26);
    ctx.strokeRect(18, dashY + 12, 148, 26);
    ctx.fillStyle = "#2EC4B6";
    ctx.font = "bold 11px monospace";
    ctx.textAlign = "left";
    ctx.fillText("🛡️ KAVACH TCAS: ACTIVE", 24, dashY + 29);

    // Speed Limit Display
    if (w > 540) {
      ctx.fillStyle = "rgba(246, 174, 45, 0.15)";
      ctx.strokeStyle = "#F6AE2D";
      ctx.fillRect(174, dashY + 12, 122, 26);
      ctx.strokeRect(174, dashY + 12, 122, 26);
      ctx.fillStyle = "#F6AE2D";
      ctx.fillText(`LIMIT: ${tele.maxSpeedKmh} KM/H`, 183, dashY + 29);

      ctx.fillStyle = "rgba(238, 235, 218, 0.15)";
      ctx.strokeStyle = "#EEEBDA";
      ctx.fillRect(304, dashY + 12, 130, 26);
      ctx.strokeRect(304, dashY + 12, 130, 26);
      ctx.fillStyle = "#EEEBDA";
      ctx.fillText(`THROTTLE: ${tele.throttlePct}%`, 314, dashY + 29);
    }

    // Digital Speedometer
    ctx.fillStyle = "#EEEBDA";
    ctx.font = "bold 30px monospace";
    ctx.textAlign = "right";
    ctx.fillText(`${tele.speedKmh}`, w - 72, dashY + 35);
    ctx.font = "11px sans-serif";
    ctx.fillStyle = "#C8C5B4";
    ctx.fillText("KM/H", w - 34, dashY + 33);

    // Next station readout
    ctx.textAlign = "left";
    ctx.fillStyle = "#EEEBDA";
    ctx.font = "11.5px sans-serif";
    const statusMsg = tele.isStationDwell
      ? `HALTED AT ${tele.nextStation} (P${tele.nextStationPlatform}) — DEPARTS IN ${tele.dwellSecondsLeft}s`
      : `NEXT: ${tele.nextStation} (P${tele.nextStationPlatform}) in ${tele.remainingKmToNext} km • Signal ${tele.distanceToSignalM}m`;
    ctx.fillText(statusMsg, 20, dashY + 56);
  }
}
