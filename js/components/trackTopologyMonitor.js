/**
 * RailPulse - Track Topology, Neutral Section & Caution Order Monitor
 * Cached DOM updates using accurate active train route distance & section limits.
 */

export class TrackTopologyMonitorComponent {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
    this.isBuilt = false;
  }

  buildSkeleton() {
    this.container.innerHTML = `
      <div class="transit-card p-4 mb-4">
        <div class="flex flex-wrap items-center justify-between gap-3 mb-4 border-b ui-border pb-3">
          <div class="flex items-center space-x-2">
            <span class="text-xl">🛤️</span>
            <div>
              <h3 class="font-bold text-sm tracking-wide ui-text uppercase">Track Topology, Caution Orders & Neutral Zones</h3>
              <p class="text-[11px] ui-muted">Civil Engineering Track Geometry & 25kV Electrification Phase Breaks</p>
            </div>
          </div>
          <span id="topoKmBadge" class="badge-pill ui-surface font-mono text-[10px]">KM 0 / 750</span>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4 text-xs">
          <div id="topoNeutralCard" class="p-3 rounded-xl ui-surface space-y-1">
            <div class="flex justify-between items-center text-[10px] ui-muted">
              <span>NEXT 25kV NEUTRAL SECTION</span>
              <span class="text-[#F6AE2D]">⚡</span>
            </div>
            <div class="text-lg font-black font-mono text-[#F6AE2D]">
              <span id="topoNeutralDist">3.8</span> <span class="text-xs font-normal ui-muted">km ahead</span>
            </div>
            <div class="text-[10px] flex items-center justify-between">
              <span class="ui-muted">VCB State:</span>
              <strong id="topoVcbState" class="text-[#2EC4B6]">CLOSED (POWERING)</strong>
            </div>
          </div>

          <div class="p-3 rounded-xl ui-surface space-y-1">
            <div class="flex justify-between items-center text-[10px] ui-muted">
              <span>SECTION SPEED PERMISSIBILITY</span>
              <span>🚦</span>
            </div>
            <div class="text-lg font-black font-mono ui-text">
              <span id="topoMaxSpeed">160</span> <span class="text-xs font-normal ui-muted">km/h</span>
            </div>
            <div id="topoTrackClass" class="text-[10px] text-[#2EC4B6]">
              Section: Group A Trunk Route
            </div>
          </div>

          <div class="p-3 rounded-xl ui-surface space-y-1">
            <div class="flex justify-between items-center text-[10px] ui-muted">
              <span>TRACK RULING GRADIENT</span>
              <span>📐</span>
            </div>
            <div class="text-lg font-black font-mono text-[#F26419]">
              <span id="topoSlopeRatio">1 in 250</span> <span id="topoGradPct" class="text-xs font-normal ui-muted">(0.2%)</span>
            </div>
            <div id="topoElevSub" class="text-[10px] ui-muted">Elevation: 185m AMSL</div>
          </div>
        </div>

        <div class="space-y-2">
          <span class="text-[10px] uppercase font-bold tracking-wider ui-muted block">
            Upcoming Track Caution Orders & Engineering Waypoints
          </span>
          <div id="topoWaypointsGrid" class="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs"></div>
        </div>

        <div class="mt-3 p-2.5 rounded-lg ui-elevated flex items-center justify-between text-xs ui-text">
          <div class="flex items-center space-x-2">
            <span>🛡️</span>
            <span><strong>IR General Rules 4.41:</strong> Locomotive pilot complies with W/L boards, neutral sections, and speed cautions via Kavach TCAS supervision.</span>
          </div>
        </div>
      </div>
    `;

    this.elKmBadge = this.container.querySelector("#topoKmBadge");
    this.elNeutralCard = this.container.querySelector("#topoNeutralCard");
    this.elNeutralDist = this.container.querySelector("#topoNeutralDist");
    this.elVcbState = this.container.querySelector("#topoVcbState");
    this.elMaxSpeed = this.container.querySelector("#topoMaxSpeed");
    this.elTrackClass = this.container.querySelector("#topoTrackClass");
    this.elSlopeRatio = this.container.querySelector("#topoSlopeRatio");
    this.elGradPct = this.container.querySelector("#topoGradPct");
    this.elElevSub = this.container.querySelector("#topoElevSub");
    this.elWaypointsGrid = this.container.querySelector("#topoWaypointsGrid");
    this.lastWaypointsKm = -99;
    this.isBuilt = true;
  }

  render(telemetry, train) {
    if (!this.container || !telemetry) return;
    if (!this.isBuilt) this.buildSkeleton();

    const totalKm = telemetry.totalRouteKm || 750;
    const currentKm = telemetry.traveledKm || 0;
    const exactKm = telemetry.progress * totalKm;

    const neutralCycle = exactKm % 40;
    const distToNeutral = Math.max(0.1, 40 - neutralCycle).toFixed(1);
    const isApproachingNeutral = parseFloat(distToNeutral) < 1.5;
    const isInsideNeutral = parseFloat(distToNeutral) < 0.25;

    if (this.elKmBadge) this.elKmBadge.textContent = `KM ${currentKm} / ${totalKm}`;
    if (this.elNeutralDist) this.elNeutralDist.textContent = distToNeutral;
    if (this.elVcbState) {
      this.elVcbState.textContent = isInsideNeutral ? "OPEN (COASTING)" : "CLOSED (POWERING)";
      this.elVcbState.style.color = isInsideNeutral ? "#F6AE2D" : "#2EC4B6";
    }
    if (this.elNeutralCard) {
      this.elNeutralCard.style.borderColor = isApproachingNeutral ? "#F6AE2D" : "";
    }

    if (this.elMaxSpeed) this.elMaxSpeed.textContent = telemetry.maxSpeedKmh;
    if (this.elTrackClass) {
      this.elTrackClass.textContent =
        telemetry.maxSpeedKmh >= 150
          ? "Group A High-Speed Trunk Corridor"
          : telemetry.maxSpeedKmh >= 130
          ? "Group A Electrified Broad Gauge"
          : "Ghat & Intercity Mountain Grade";
    }

    const gradNum = Math.abs(parseFloat(telemetry.gps?.gradient || 0));
    const slopeLabel = gradNum >= 0.4 ? "1 in 37 (Steep)" : gradNum >= 0.1 ? "1 in 150" : "Level / Gentle";
    if (this.elSlopeRatio) this.elSlopeRatio.textContent = slopeLabel;
    if (this.elGradPct) this.elGradPct.textContent = `(${telemetry.gps?.gradient || "0.0"}%)`;
    if (this.elElevSub) this.elElevSub.textContent = `Elevation: ${telemetry.gps?.elevation || 185}m AMSL`;

    // Re-render waypoints cards only when kilometer shifts cleanly
    if (Math.abs(currentKm - this.lastWaypointsKm) >= 1 && this.elWaypointsGrid) {
      this.lastWaypointsKm = currentKm;
      const maxLim = telemetry.maxSpeedKmh || 130;
      const waypoints = [
        {
          name: "Major River Steel Girder Bridge",
          kmMarker: currentKm + 2.4,
          speedLimit: Math.min(maxLim, 110),
          warning: "Ballastless Steel Span • Continuous Whistle Zone",
          icon: "🌉"
        },
        {
          name: "25kV AC Neutral Section (Phase Break)",
          kmMarker: exactKm + parseFloat(distToNeutral),
          speedLimit: maxLim,
          warning: "Open VCB (Vacuum Circuit Breaker) • Coast 41 Meters",
          icon: "⚡"
        },
        {
          name: "Interlocked Level Crossing Gate",
          kmMarker: currentKm + 5.1,
          speedLimit: maxLim,
          warning: "W/L Whistle Board • Signal Interlocked Barrier",
          icon: "🚸"
        },
        {
          name: `Transition Curve (2.4° Cant Deficiency)`,
          kmMarker: currentKm + 8.7,
          speedLimit: Math.min(maxLim, 110),
          warning: "Permanent Speed Restriction (PSR) Spiral",
          icon: "🔄"
        }
      ];

      this.elWaypointsGrid.innerHTML = waypoints
        .map(
          (w) => `
          <div class="p-2.5 rounded-lg ui-surface flex items-start space-x-2.5">
            <span class="text-xl p-1 ui-card rounded-lg">${w.icon}</span>
            <div class="flex-1 min-w-0">
              <div class="flex items-center justify-between gap-2">
                <strong class="text-xs ui-text truncate">${w.name}</strong>
                <span class="font-mono text-[10px] text-[#F26419] font-bold whitespace-nowrap">KM ${w.kmMarker.toFixed(1)}</span>
              </div>
              <p class="text-[10px] ui-muted mt-0.5">${w.warning}</p>
              <div class="flex items-center space-x-2 mt-1 text-[9px] font-mono ui-dim">
                <span>Permissible: <strong>${w.speedLimit} km/h</strong></span>
                <span>•</span>
                <span>Ahead: <strong>${Math.max(0.1, w.kmMarker - exactKm).toFixed(1)} km</strong></span>
              </div>
            </div>
          </div>
        `
        )
        .join("");
    }
  }
}
