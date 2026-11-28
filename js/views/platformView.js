/**
 * RailPulse - Station Platform 2.5D View
 * Dynamic platform perspective showing authentic coach guidance LED boards,
 * articulated rake coaches with bogies/doors/windows, and live active train number.
 * Supports Midnight Indigo Night & Vanilla Daylight themes.
 */

export class PlatformView {
  constructor(container) {
    this.container = container;
    this.canvas = document.createElement("canvas");
    this.ctx = this.canvas.getContext("2d");
    this.canvas.className = "w-full h-full block";
    this.container.appendChild(this.canvas);

    this.physics = null;
    this.train = null;
    this.throughRunX = -500;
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

  setPhysics(physics, train) {
    this.physics = physics;
    this.train = train;
  }

  setTheme(isNight) {
    this.isNightMode = isNight;
  }

  render() {
    if (!this.physics || !this.train) return;
    if (this.width < 10 || this.height < 10) this.resize();

    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const tele = this.physics.getTelemetry();

    ctx.save();
    ctx.clearRect(0, 0, w, h);

    // 1. Station Roof & Sky
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.44);
    if (this.isNightMode) {
      skyGrad.addColorStop(0, "#15172B");
      skyGrad.addColorStop(1, "#282B4A");
    } else {
      skyGrad.addColorStop(0, "#D8E6F3");
      skyGrad.addColorStop(1, "#EEEBDA");
    }
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h * 0.44);

    // Overhead Steel Truss Canopy
    ctx.fillStyle = this.isNightMode ? "#1E2138" : "#3E4370";
    ctx.fillRect(0, 0, w, 26);
    for (let x = 40; x < w; x += 130) {
      ctx.strokeStyle = this.isNightMode ? "#383C66" : "#626792";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x, 26);
      ctx.lineTo(x + 28, h * 0.46);
      ctx.stroke();

      // Warm platform canopy lamps
      ctx.fillStyle = "#FFF5C0";
      ctx.fillRect(x + 36, 26, 24, 3);
    }

    // 2. Track bed & Platform
    const platY = h * 0.58;
    ctx.fillStyle = this.isNightMode ? "#141626" : "#BDB69E";
    ctx.fillRect(0, platY + 10, w, h - (platY + 10));

    // Concrete Platform Apron
    ctx.fillStyle = this.isNightMode ? "#282B4A" : "#E4E0CE";
    ctx.fillRect(0, platY - 56, w, 66);
    ctx.fillStyle = this.isNightMode ? "#1C1E34" : "#CCC6AF";
    ctx.fillRect(0, platY + 10, w, 20);

    // Tactile Yellow Boarding Strip
    ctx.fillStyle = "#F6AE2D";
    ctx.fillRect(0, platY + 5, w, 5);

    // Digital LED Coach Position Indicators hanging neatly along platform edge
    const coaches = this.train.rakeComposition || [];
    for (let i = 0; i < Math.min(5, coaches.length); i++) {
      const bx = 95 + i * 145;
      if (bx > w - 80) break;
      ctx.fillStyle = "#141626";
      ctx.fillRect(bx - 24, platY - 46, 48, 18);
      ctx.strokeStyle = "#EEEBDA";
      ctx.lineWidth = 1;
      ctx.strokeRect(bx - 24, platY - 46, 48, 18);
      ctx.fillStyle = "#F26419";
      ctx.font = "bold 9px monospace";
      ctx.textAlign = "center";
      ctx.fillText(coaches[i].code, bx, platY - 34);
    }

    // Sleepers
    ctx.strokeStyle = this.isNightMode ? "#32365C" : "#9E9783";
    ctx.lineWidth = 5;
    for (let x = 10; x < w; x += 26) {
      ctx.beginPath();
      ctx.moveTo(x, platY + 32);
      ctx.lineTo(x, h - 8);
      ctx.stroke();
    }

    // Running Steel Rails
    ctx.strokeStyle = this.isNightMode ? "#EEEBDA" : "#282B4A";
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(0, platY + 42);
    ctx.lineTo(w, platY + 42);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, platY + 72);
    ctx.lineTo(w, platY + 72);
    ctx.stroke();

    // 3. Train Positioning
    let trainX = 0;
    const isDocked = tele.isStationDwell;
    const remKm = parseFloat(tele.remainingKmToNext);
    const isApproaching = !isDocked && remKm < 4.5;

    if (isDocked) {
      trainX = w * 0.62;
      this.throughRunX = trainX;
    } else if (isApproaching) {
      const approachFactor = 1.0 - remKm / 4.5;
      trainX = w * 0.62 * approachFactor;
      this.throughRunX = trainX;
    } else {
      const passSpeed = Math.max(8, (tele.speedKmh / 160) * 26);
      this.throughRunX += passSpeed;
      if (this.throughRunX > w + 750) {
        this.throughRunX = -150;
      }
      trainX = this.throughRunX;
    }

    // 4. Articulated Platform Train Rake
    this.drawArticulatedRake(ctx, trainX, platY + 52, isDocked);

    // 5. Overhead Junction Board
    this.drawStationBoard(ctx, w, platY, tele, isDocked, isApproaching);

    ctx.restore();
  }

  drawArticulatedRake(ctx, noseX, trackY, isDocked) {
    const isVandeBharat = this.train.name.includes("Vande Bharat");
    const coaches = this.train.rakeComposition || [];
    const coachW = 148;
    const gap = 8;

    ctx.save();
    ctx.translate(noseX, trackY);

    // Aerodynamic Loco / Engine (120px)
    const locoW = 110;
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(-locoW - 5, 10, locoW + 52, 18);

    // Loco body + aerodynamic slant nose
    ctx.fillStyle = isVandeBharat ? "#EEEBDA" : "#8A1C1C";
    ctx.strokeStyle = isVandeBharat ? "#282B4A" : "#4A1111";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-locoW, -42);
    ctx.lineTo(0, -42);
    ctx.lineTo(54, -12);
    ctx.lineTo(48, 10);
    ctx.lineTo(-locoW, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Livery stripe
    ctx.fillStyle = isVandeBharat ? "#282B4A" : "#F6AE2D";
    ctx.beginPath();
    ctx.moveTo(-locoW, -15);
    ctx.lineTo(2, -15);
    ctx.lineTo(45, -3);
    ctx.lineTo(40, 5);
    ctx.lineTo(-locoW, 5);
    ctx.closePath();
    ctx.fill();

    // Windshield & Headlight
    ctx.fillStyle = "#16182C";
    ctx.beginPath();
    ctx.moveTo(4, -38);
    ctx.lineTo(36, -16);
    ctx.lineTo(12, -16);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#FFF9E6";
    ctx.shadowColor = "#F26419";
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(46, -4, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Draw Passenger Coaches (skip DTC-1 lead car on EMU since lead car is already drawn as the aerodynamic cab)
    const startIdx = isVandeBharat ? 1 : 0;
    const passengerCars = coaches.slice(startIdx, startIdx + 5);
    passengerCars.forEach((coach, i) => {
      const cx = -locoW - gap - i * (coachW + gap) - coachW;
      // Vestibule
      ctx.fillStyle = "#141626";
      ctx.fillRect(cx + coachW, -38, gap, 46);

      // Coach shadow & bogies
      ctx.fillStyle = "rgba(0,0,0,0.3)";
      ctx.fillRect(cx, 10, coachW, 16);
      ctx.fillStyle = "#181A2D";
      ctx.fillRect(cx + 16, 10, 26, 12);
      ctx.fillRect(cx + coachW - 42, 10, 26, 12);

      // Coach Shell
      ctx.fillStyle = isVandeBharat ? "#EEEBDA" : "#8A1C1C";
      ctx.fillRect(cx, -42, coachW, 52);
      ctx.strokeRect(cx, -42, coachW, 52);

      // Livery band
      ctx.fillStyle = isVandeBharat ? "#282B4A" : "#F6AE2D";
      ctx.fillRect(cx, -15, coachW, 11);

      // Passenger windows & Coach Code
      ctx.fillStyle = this.isNightMode ? "#FFF5C0" : "#282B4A";
      for (let wx = cx + 18; wx < cx + coachW - 24; wx += 22) {
        ctx.fillRect(wx, -35, 14, 14);
      }

      // Boarding Door (highlights green when docked!)
      ctx.fillStyle = isDocked ? "#2EC4B6" : "#3E4370";
      ctx.fillRect(cx + 4, -36, 10, 42);

      // Coach Code Label
      ctx.fillStyle = isVandeBharat ? "#EEEBDA" : "#181A2D";
      ctx.font = "bold 9px monospace";
      ctx.textAlign = "center";
      ctx.fillText(coach?.code || `C${i + 1}`, cx + coachW / 2, -6);
    });

    ctx.restore();
  }

  drawStationBoard(ctx, w, platY, tele, isDocked, isApproaching) {
    const boardW = Math.min(430, w - 40);
    const boardH = 54;
    const bx = (w - boardW) / 2;
    const by = 42;

    ctx.fillStyle = "#181A2D";
    ctx.fillRect(bx, by, boardW, boardH);
    ctx.strokeStyle = "#EEEBDA";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx, by, boardW, boardH);

    ctx.fillStyle = "#FFDD00";
    ctx.font = "bold 12.5px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`${tele.nextStation.toUpperCase()} — PLATFORM ${tele.nextStationPlatform}`, w / 2, by + 21);

    let statusText = "";
    if (isDocked) {
      ctx.fillStyle = "#2EC4B6";
      statusText = `${this.train.number} HALTED AT DOCK • DEPARTS IN ${tele.dwellSecondsLeft}s`;
    } else if (isApproaching) {
      ctx.fillStyle = "#F6AE2D";
      statusText = `${this.train.number} APPROACHING PF ${tele.nextStationPlatform}: ${tele.speedKmh} KM/H`;
    } else {
      ctx.fillStyle = "#6AD5FF";
      statusText = `${this.train.number} EXPRESS THROUGH-RUN • ${tele.speedKmh} KM/H`;
    }

    ctx.font = "bold 11px monospace";
    ctx.fillText(statusText, w / 2, by + 40);
  }
}
