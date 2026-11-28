/**
 * RailPulse - Live Telemetry HUD, Speedometer Gauge & Clickable Running Route Stepper
 * Zero 60FPS DOM thrashing; updates dynamic elements & station progress states live.
 */

export class TelemetryHUD {
  constructor(containerId, physics, sound) {
    this.container = document.getElementById(containerId);
    this.physics = physics;
    this.sound = sound;
    this.isInitialized = false;
    this.currentTrainId = null;
    this.isDraggingSlider = false;
    this.circumference = 2 * Math.PI * 45;
  }

  render(telemetry, train) {
    if (!this.container || !telemetry) return;

    if (!this.isInitialized || this.currentTrainId !== train.id) {
      this.currentTrainId = train.id;
      this.buildSkeleton(telemetry, train);
      this.isInitialized = true;
    }

    this.updateValues(telemetry, train);
  }

  buildSkeleton(telemetry, train) {
    const c = this.circumference;

    this.container.innerHTML = `
      <div class="transit-card p-4">
        <!-- Top Telemetry Instruments Grid -->
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5 items-stretch">
          
          <!-- 1. Radial Speedometer Instrument -->
          <div class="flex items-center space-x-3 ui-surface p-3 rounded-xl">
            <div class="relative w-20 h-20 flex items-center justify-center flex-shrink-0">
              <svg class="w-full h-full -rotate-90" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="45" fill="none" stroke="var(--bg-elevated)" stroke-width="8" stroke-dasharray="${c * 0.75} ${c * 0.25}" stroke-linecap="round" />
                <circle 
                  id="hudSpeedArc"
                  cx="50" cy="50" r="45" fill="none" 
                  stroke="#F26419" 
                  stroke-width="8" 
                  stroke-dasharray="${c * 0.75} ${c * 0.25}" 
                  stroke-dashoffset="${c * 0.75}" 
                  stroke-linecap="round" 
                  class="speed-gauge-circle" 
                />
              </svg>
              <div class="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span id="hudSpeedNumber" class="text-xl font-black font-mono ui-text leading-none">120</span>
                <span class="text-[8px] ui-muted font-bold uppercase mt-0.5">KM/H</span>
              </div>
            </div>

            <div class="flex-1 space-y-1 min-w-0">
              <div class="text-[11px] ui-muted">Line Max: <strong id="hudSpeedLimit" class="ui-text font-mono">160 km/h</strong></div>
              <div class="text-[11px] ui-muted">Throttle: <strong id="hudThrottleText" class="text-[#F26419] font-mono">85%</strong></div>
              <div class="text-[10px] truncate">
                <span id="hudStatusBadge" class="font-bold text-[#2EC4B6]">⚡ LINE SPEED</span>
              </div>
            </div>
          </div>

          <!-- 2. Kavach Signal Aspect HUD -->
          <div class="ui-surface p-3 rounded-xl flex items-center space-x-3">
            <div id="hudSignalGlowBox" class="w-11 h-11 rounded-full flex items-center justify-center shadow relative flex-shrink-0" style="background-color: rgba(46, 196, 182, 0.15); border: 2px solid #2EC4B6;">
              <span id="hudSignalPing" class="w-4 h-4 rounded-full animate-ping absolute" style="background-color: #2EC4B6; opacity: 0.2;"></span>
              <span id="hudSignalBulb" class="w-4 h-4 rounded-full" style="background-color: #2EC4B6; box-shadow: 0 0 12px #2EC4B6;"></span>
            </div>
            <div class="min-w-0">
              <div class="text-[10px] uppercase font-bold ui-muted">Kavach Signal Aspect</div>
              <div id="hudSignalAspectText" class="text-xs font-bold font-mono text-[#2EC4B6] truncate">GREEN</div>
              <div id="hudSignalDistText" class="text-[10px] ui-muted font-mono">Ahead: 1450m</div>
            </div>
          </div>

          <!-- 3. Live GPS Coordinates & Altitude -->
          <div class="ui-surface p-3 rounded-xl flex flex-col justify-between space-y-1">
            <div class="flex justify-between items-center">
              <span class="text-[10px] ui-muted uppercase font-bold">Live GPS & Altitude</span>
              <span class="text-[9px] px-1.5 py-0.5 rounded ui-elevated font-mono">10Hz SAT</span>
            </div>
            <div id="hudGpsCoordinates" class="text-xs font-mono ui-text font-semibold">
              28.64270° N, 77.21980° E
            </div>
            <div class="flex justify-between text-[11px] ui-muted">
              <span>AMSL: <strong id="hudElevation" class="ui-text">216m</strong></span>
              <span>Grade: <strong id="hudGradient" class="ui-text">0.00%</strong></span>
            </div>
          </div>

          <!-- 4. Throttle & Brake Cockpit Deck -->
          <div class="ui-surface p-3 rounded-xl flex flex-col justify-between space-y-2">
            <div class="flex items-center justify-between">
              <span class="text-[10px] ui-muted uppercase font-bold">Driver Deck</span>
              <span class="text-[9px] ui-dim font-mono">Space / W / S</span>
            </div>
            <div class="grid grid-cols-2 gap-1.5">
              <button 
                id="btnHonkHorn" 
                class="px-2 py-1.5 rounded-lg bg-[#F26419] hover:bg-[#D95511] text-white text-xs font-bold transition flex items-center justify-center space-x-1 shadow-sm">
                <span>📢</span><span>HONK</span>
              </button>
              <button 
                id="btnEmergencyBrake" 
                class="px-2 py-1.5 rounded-lg bg-[#E71D36]/15 hover:bg-[#E71D36]/30 border border-[#E71D36]/50 ui-text text-xs font-bold transition flex items-center justify-center space-x-1">
                <span>🛑</span><span id="brakeBtnLabel">E-BRAKE</span>
              </button>
            </div>
            <div class="flex items-center space-x-2">
              <span class="text-[10px] ui-muted font-mono">PWR</span>
              <input 
                id="throttleSlider" 
                type="range" min="0" max="100" 
                value="${telemetry.throttlePct}" 
                class="w-full accent-[#F26419] cursor-pointer h-1.5 rounded-lg"
              />
            </div>
          </div>

        </div>

        <!-- Live Running Route Strip ("Where is my Train" Classic Stepper) -->
        <div class="mt-4 pt-3.5 border-t ui-border">
          <div class="flex flex-wrap items-center justify-between gap-2 text-xs mb-2.5">
            <span class="ui-muted">
              Covered: <strong id="hudTraveledKm" class="ui-text font-mono">${telemetry.traveledKm} km</strong> / ${telemetry.totalRouteKm} km
            </span>
            <div class="flex items-center space-x-2">
              <span class="ui-muted font-medium">
                Next: <strong id="hudNextStation" class="text-[#F26419]">${telemetry.nextStation} (PF ${telemetry.nextStationPlatform})</strong>
                in <strong id="hudRemainingKm" class="ui-text font-mono">${telemetry.remainingKmToNext} km</strong>
                (ETA: <strong id="hudEta" class="ui-text">${telemetry.etaMinutes}m</strong>)
              </span>
            </div>
          </div>

          <!-- Track Progress Bar + Moving Train Pin -->
          <div class="relative py-2">
            <div class="relative w-full h-2.5 ui-surface rounded-full overflow-hidden">
              <div 
                id="hudRouteProgressBar"
                class="h-full bg-gradient-to-r from-[#282B4A] via-[#F26419] to-[#2EC4B6]"
                style="width: ${(telemetry.progress * 100).toFixed(1)}%;">
              </div>
            </div>
            <div 
              id="hudLiveTrainPin"
              class="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-[#F26419] border-2 border-[#EEEBDA] shadow-md flex items-center justify-center text-[10px] pointer-events-none"
              style="left: ${(telemetry.progress * 100).toFixed(1)}%;">
              🚆
            </div>
          </div>

          <!-- Clickable Station Milestones -->
          <div id="hudStationNodesList" class="grid gap-1.5 mt-2 text-[11px]" style="grid-template-columns: repeat(${train.stations.length}, minmax(0, 1fr));">
            ${train.stations.map((st, idx) => `
              <button 
                data-station-idx="${idx}"
                title="Jump train approach to ${st.name}"
                class="station-jump-btn flex flex-col items-center p-1.5 rounded-lg ui-surface hover:ui-elevated transition cursor-pointer group text-center">
                <span class="station-node-dot w-2.5 h-2.5 rounded-full mb-1 bg-[#32365C] transition"></span>
                <span class="station-node-code font-mono font-bold text-[11px] ui-text">${st.code}</span>
                <span class="text-[9px] ui-dim truncate w-full">${st.distanceKm}km · PF ${st.platform}</span>
              </button>
            `).join("")}
          </div>
          <div class="text-[10px] ui-dim text-center mt-1.5">Tip: Click any station pill above to preview train approach & platform docking.</div>
        </div>

      </div>
    `;

    this.elSpeedArc = this.container.querySelector("#hudSpeedArc");
    this.elSpeedNumber = this.container.querySelector("#hudSpeedNumber");
    this.elSpeedLimit = this.container.querySelector("#hudSpeedLimit");
    this.elThrottleText = this.container.querySelector("#hudThrottleText");
    this.elStatusBadge = this.container.querySelector("#hudStatusBadge");
    this.elSignalGlowBox = this.container.querySelector("#hudSignalGlowBox");
    this.elSignalPing = this.container.querySelector("#hudSignalPing");
    this.elSignalBulb = this.container.querySelector("#hudSignalBulb");
    this.elSignalAspectText = this.container.querySelector("#hudSignalAspectText");
    this.elSignalDistText = this.container.querySelector("#hudSignalDistText");
    this.elGpsCoordinates = this.container.querySelector("#hudGpsCoordinates");
    this.elElevation = this.container.querySelector("#hudElevation");
    this.elGradient = this.container.querySelector("#hudGradient");
    this.elTraveledKm = this.container.querySelector("#hudTraveledKm");
    this.elNextStation = this.container.querySelector("#hudNextStation");
    this.elRemainingKm = this.container.querySelector("#hudRemainingKm");
    this.elEta = this.container.querySelector("#hudEta");
    this.elRouteProgressBar = this.container.querySelector("#hudRouteProgressBar");
    this.elLiveTrainPin = this.container.querySelector("#hudLiveTrainPin");
    this.elBrakeBtnLabel = this.container.querySelector("#brakeBtnLabel");
    this.elEmergencyBrakeBtn = this.container.querySelector("#btnEmergencyBrake");
    this.slider = this.container.querySelector("#throttleSlider");
    this.stationNodes = Array.from(this.container.querySelectorAll(".station-jump-btn"));

    this.container.querySelector("#btnHonkHorn")?.addEventListener("click", () => this.sound.playHorn());
    this.elEmergencyBrakeBtn?.addEventListener("click", () => this.physics.applyEmergencyBrake());

    if (this.slider) {
      this.slider.onmousedown = () => { this.isDraggingSlider = true; };
      this.slider.ontouchstart = () => { this.isDraggingSlider = true; };
      window.addEventListener("mouseup", () => { this.isDraggingSlider = false; });
      window.addEventListener("touchend", () => { this.isDraggingSlider = false; });
      this.slider.oninput = (e) => {
        this.physics.setThrottle(parseFloat(e.target.value) / 100);
      };
    }

    this.stationNodes.forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = parseInt(btn.getAttribute("data-station-idx"), 10);
        this.physics.jumpToStation(idx);
      });
    });
  }

  updateValues(telemetry, train) {
    const speedRatio = Math.min(1.0, telemetry.speedKmh / 160);
    const strokeOffset = this.circumference - speedRatio * this.circumference * 0.75;

    if (this.elSpeedArc) {
      this.elSpeedArc.style.strokeDashoffset = strokeOffset;
      this.elSpeedArc.setAttribute("stroke", speedRatio > 0.85 ? "#E71D36" : "#F26419");
    }
    if (this.elSpeedNumber) this.elSpeedNumber.textContent = telemetry.speedKmh;
    if (this.elSpeedLimit) this.elSpeedLimit.textContent = `${telemetry.maxSpeedKmh} km/h`;
    if (this.elThrottleText) this.elThrottleText.textContent = `${telemetry.throttlePct}%`;

    if (this.slider && !this.isDraggingSlider) {
      this.slider.value = telemetry.throttlePct;
    }

    if (this.elStatusBadge) {
      if (telemetry.isStationDwell) {
        this.elStatusBadge.className = "font-bold text-[#F6AE2D]";
        this.elStatusBadge.textContent = `🚉 DOCKED (${telemetry.dwellSecondsLeft}s)`;
      } else if (telemetry.emergencyBrake) {
        this.elStatusBadge.className = "font-bold text-[#E71D36] animate-pulse";
        this.elStatusBadge.textContent = "🛑 E-BRAKE ON";
      } else if (telemetry.isBraking) {
        this.elStatusBadge.className = "font-bold text-[#F6AE2D]";
        this.elStatusBadge.textContent = "⏬ DECELERATING";
      } else {
        this.elStatusBadge.className = "font-bold text-[#2EC4B6]";
        this.elStatusBadge.textContent = "⚡ LINE SPEED";
      }
    }

    let sigColor = "#2EC4B6";
    if (telemetry.currentSignal === "RED") sigColor = "#E71D36";
    else if (telemetry.currentSignal === "YELLOW" || telemetry.currentSignal === "DOUBLE_YELLOW") sigColor = "#F6AE2D";

    if (this.elSignalGlowBox) {
      this.elSignalGlowBox.style.backgroundColor = `${sigColor}22`;
      this.elSignalGlowBox.style.borderColor = sigColor;
    }
    if (this.elSignalPing) this.elSignalPing.style.backgroundColor = sigColor;
    if (this.elSignalBulb) {
      this.elSignalBulb.style.backgroundColor = sigColor;
      this.elSignalBulb.style.boxShadow = `0 0 12px ${sigColor}`;
    }
    if (this.elSignalAspectText) {
      this.elSignalAspectText.style.color = sigColor;
      this.elSignalAspectText.textContent = telemetry.currentSignal.replace("_", " ");
    }
    if (this.elSignalDistText) {
      this.elSignalDistText.textContent = `Ahead: ${telemetry.distanceToSignalM}m`;
    }

    if (this.elGpsCoordinates && telemetry.gps) {
      this.elGpsCoordinates.textContent = `${telemetry.gps.lat}° N, ${telemetry.gps.lon}° E`;
    }
    if (this.elElevation && telemetry.gps) this.elElevation.textContent = `${telemetry.gps.elevation}m`;
    if (this.elGradient && telemetry.gps) this.elGradient.textContent = `${telemetry.gps.gradient}%`;

    const pct = Math.min(100, Math.max(0, telemetry.progress * 100)).toFixed(1);
    if (this.elTraveledKm) this.elTraveledKm.textContent = `${telemetry.traveledKm} km`;
    if (this.elNextStation) {
      this.elNextStation.textContent = `${telemetry.nextStation} (PF ${telemetry.nextStationPlatform})`;
    }
    if (this.elRemainingKm) {
      this.elRemainingKm.textContent = telemetry.isStationDwell ? "0.0 km" : `${telemetry.remainingKmToNext} km`;
    }
    if (this.elEta) {
      this.elEta.textContent = telemetry.isStationDwell ? "Arrived" : `${telemetry.etaMinutes}m`;
    }
    if (this.elRouteProgressBar) this.elRouteProgressBar.style.width = `${pct}%`;
    if (this.elLiveTrainPin) this.elLiveTrainPin.style.left = `${pct}%`;

    if (this.elBrakeBtnLabel) {
      this.elBrakeBtnLabel.textContent = telemetry.emergencyBrake ? "RELEASE" : "E-BRAKE";
    }
    if (this.elEmergencyBrakeBtn) {
      this.elEmergencyBrakeBtn.className = `px-2 py-1.5 rounded-lg ${
        telemetry.emergencyBrake
          ? "bg-[#E71D36] text-white animate-pulse"
          : "bg-[#E71D36]/15 hover:bg-[#E71D36]/30 border border-[#E71D36]/50 ui-text"
      } text-xs font-bold transition flex items-center justify-center space-x-1`;
    }

    // Live Update Station Stepper Nodes
    if (this.stationNodes && train?.stations) {
      train.stations.forEach((st, idx) => {
        const node = this.stationNodes[idx];
        if (!node) return;
        const dot = node.querySelector(".station-node-dot");
        const codeEl = node.querySelector(".station-node-code");
        const isPassed = telemetry.traveledKm >= st.distanceKm;
        const isCurrent = telemetry.nextStation === st.name;

        if (dot) {
          dot.className = `station-node-dot w-2.5 h-2.5 rounded-full mb-1 ${
            isCurrent
              ? "bg-[#F26419] ring-2 ring-[#F26419]/40 animate-pulse"
              : isPassed
              ? "bg-[#2EC4B6]"
              : "bg-[#656988]"
          }`;
        }
        if (codeEl) {
          codeEl.className = `station-node-code font-mono font-bold text-[11px] ${
            isCurrent ? "text-[#F26419]" : isPassed ? "text-[#2EC4B6]" : "ui-text"
          }`;
        }
      });
    }
  }
}
