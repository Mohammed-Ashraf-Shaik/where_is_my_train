/**
 * RailPulse - Advanced Locomotive Telemetry & Energy Dynamics
 * Cached DOM updates (zero SVG thrashing) + true SVG bezier curve evaluation for route elevation marker.
 */

export class AdvancedTelemetryComponent {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
    this.totalEnergySavedKwh = 142.8;
    this.isBuilt = false;
  }

  // Evaluate Y coordinate on the elevation curve M0,55 Q120,48 240,32 T380,18 T500,42 for any x in [0, 500]
  evalElevationCurveY(x) {
    if (x <= 240) {
      const t = x / 240;
      return (1 - t) * (1 - t) * 55 + 2 * (1 - t) * t * 48 + t * t * 32;
    } else if (x <= 380) {
      const t = (x - 240) / 140;
      // Reflected control point C1 = 2*240-120=360, Y = 2*32-48=16
      return (1 - t) * (1 - t) * 32 + 2 * (1 - t) * t * 16 + t * t * 18;
    } else {
      const t = Math.min(1, (x - 380) / 120);
      // Reflected control point Y = 2*18-16 = 20
      return (1 - t) * (1 - t) * 18 + 2 * (1 - t) * t * 20 + t * t * 42;
    }
  }

  buildSkeleton() {
    this.container.innerHTML = `
      <div class="transit-card p-4 mb-4">
        <div class="flex flex-wrap items-center justify-between gap-2 mb-3 border-b ui-border pb-2">
          <div class="flex items-center space-x-2">
            <span class="text-xl">⚡</span>
            <div>
              <h3 class="font-bold text-sm tracking-wide ui-text uppercase">Locomotive Energy Dynamics & Ride Comfort</h3>
              <p class="text-[11px] ui-muted">25kV AC Traction Inverter & Regenerative Braking Telemetry</p>
            </div>
          </div>
          <span class="badge-pill bg-[#2EC4B6]/15 text-[#2EC4B6] border border-[#2EC4B6]/35 text-[10px]">
            REGEN TRACTION ACTIVE
          </span>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs mb-4">
          <div class="p-3 rounded-xl ui-surface space-y-1">
            <div class="flex justify-between items-center text-[10px] ui-muted">
              <span>REGEN RECOVERED</span>
              <span class="text-[#2EC4B6]">♻️</span>
            </div>
            <div class="text-lg font-black font-mono text-[#2EC4B6]">
              <span id="advRegenVal">142.8</span> <span class="text-xs font-normal ui-muted">kWh</span>
            </div>
            <div id="advRegenSub" class="text-[10px] ui-dim">25kV Catenary Feedback</div>
          </div>

          <div class="p-3 rounded-xl ui-surface space-y-1">
            <div class="flex justify-between items-center text-[10px] ui-muted">
              <span>TRACTIVE EFFORT</span>
              <span class="text-[#F26419]">⚙️</span>
            </div>
            <div class="text-lg font-black font-mono ui-text">
              <span id="advEffortVal">240</span> <span class="text-xs font-normal ui-muted">kN</span>
            </div>
            <div class="text-[10px] ui-dim">Drawbar Pull Force</div>
          </div>

          <div class="p-3 rounded-xl ui-surface space-y-1">
            <div class="flex justify-between items-center text-[10px] ui-muted">
              <span>TRACTION POWER</span>
              <span class="text-[#F6AE2D]">⚡</span>
            </div>
            <div class="text-lg font-black font-mono text-[#F6AE2D]">
              <span id="advVoltageVal">25.0</span> <span class="text-xs font-normal ui-muted">kV</span>
            </div>
            <div class="text-[10px] ui-dim font-mono">Current: <span id="advCurrentVal">380</span> A</div>
          </div>

          <div class="p-3 rounded-xl ui-surface space-y-1">
            <div class="flex justify-between items-center text-[10px] ui-muted">
              <span>RIDE VIBRATION</span>
              <span>📊</span>
            </div>
            <div class="text-lg font-black font-mono ui-text">
              <span id="advGForceVal">0.08</span> <span class="text-xs font-normal ui-muted">G</span>
            </div>
            <div id="advRideLabel" class="text-[10px] text-[#2EC4B6] font-bold">Air Suspension Smooth</div>
          </div>
        </div>

        <div class="p-3 rounded-xl ui-surface">
          <div class="flex justify-between items-center text-[11px] ui-muted mb-2">
            <span>Route Elevation AMSL Profile</span>
            <span id="advElevLabel" class="font-mono text-[#F26419] font-bold">185m AMSL</span>
          </div>

          <div class="h-16 w-full relative">
            <svg class="w-full h-full" viewBox="0 0 500 60" preserveAspectRatio="none">
              <defs>
                <linearGradient id="elevationGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="rgba(242, 100, 25, 0.35)" />
                  <stop offset="100%" stop-color="rgba(242, 100, 25, 0.02)" />
                </linearGradient>
              </defs>
              <path d="M 0,55 Q 120,48 240,32 T 380,18 T 500,42 L 500,60 L 0,60 Z" fill="url(#elevationGrad)" />
              <path d="M 0,55 Q 120,48 240,32 T 380,18 T 500,42" fill="none" stroke="#F26419" stroke-width="2" />
              <circle id="advElevPin" cx="50" cy="48" r="4.5" fill="#2EC4B6" stroke="#EEEBDA" stroke-width="1.5" />
            </svg>
          </div>
        </div>
      </div>
    `;

    this.elRegen = this.container.querySelector("#advRegenVal");
    this.elRegenSub = this.container.querySelector("#advRegenSub");
    this.elEffort = this.container.querySelector("#advEffortVal");
    this.elVoltage = this.container.querySelector("#advVoltageVal");
    this.elCurrent = this.container.querySelector("#advCurrentVal");
    this.elGForce = this.container.querySelector("#advGForceVal");
    this.elElevLabel = this.container.querySelector("#advElevLabel");
    this.elElevPin = this.container.querySelector("#advElevPin");
    this.isBuilt = true;
  }

  render(telemetry) {
    if (!this.container || !telemetry) return;

    const isRegen = telemetry.isBraking && telemetry.speedKmh > 15;
    if (isRegen) {
      this.totalEnergySavedKwh += (telemetry.speedKmh / 3600) * 0.45;
    }

    if (!this.isBuilt) {
      this.buildSkeleton();
    }

    const tractiveEffortKn = isRegen || telemetry.isStationDwell ? 0 : Math.round(telemetry.throttlePct * 3.2);
    const catenaryVoltageKv = 24.9 + (Math.sin(performance.now() * 0.002) * 0.2);
    const tractionCurrentAmps = isRegen || telemetry.isStationDwell ? 18 : Math.round(telemetry.throttlePct * 4.8);
    const gForce = (0.02 + (telemetry.speedKmh / 160) * 0.11).toFixed(2);

    if (this.elRegen) this.elRegen.textContent = this.totalEnergySavedKwh.toFixed(1);
    if (this.elRegenSub) {
      this.elRegenSub.textContent = isRegen ? "⚡ Harvesting Kinetic Energy" : "25kV Catenary Feedback";
    }
    if (this.elEffort) this.elEffort.textContent = tractiveEffortKn;
    if (this.elVoltage) this.elVoltage.textContent = catenaryVoltageKv.toFixed(1);
    if (this.elCurrent) this.elCurrent.textContent = tractionCurrentAmps;
    if (this.elGForce) this.elGForce.textContent = gForce;
    if (this.elElevLabel) {
      this.elElevLabel.textContent = `Current: ${telemetry.gps.elevation}m AMSL (Gradient: ${telemetry.gps.gradient}%)`;
    }

    if (this.elElevPin) {
      const cx = Math.min(490, Math.max(10, telemetry.progress * 500));
      const cy = this.evalElevationCurveY(cx);
      this.elElevPin.setAttribute("cx", cx.toFixed(1));
      this.elElevPin.setAttribute("cy", cy.toFixed(1));
    }
  }
}
