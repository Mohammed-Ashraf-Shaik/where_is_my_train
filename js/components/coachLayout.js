/**
 * RailPulse - Coach Position Locator & Interactive Seat Matrix
 * Visualizes rake composition, exact Foot Overbridge proximity & seat configuration
 */

export class CoachLayoutComponent {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
    this.selectedCoachIndex = 0;
  }

  render(train) {
    if (!this.container || !train) return;
    const coaches = train.rakeComposition || [];
    if (this.selectedCoachIndex >= coaches.length) this.selectedCoachIndex = 0;
    const selectedCoach = coaches[this.selectedCoachIndex] || coaches[0];

    const metersFromEngine = (this.selectedCoachIndex + 1) * 24;
    const ratio = coaches.length > 1 ? this.selectedCoachIndex / (coaches.length - 1) : 0.5;
    const nearestFOB = ratio < 0.3 ? "North Foot Overbridge (FOB 2)" : ratio > 0.7 ? "Main Entrance Porch & Gates" : "Central FOB #1 & Escalator";

    this.container.innerHTML = `
      <div class="transit-card p-4 mb-4">
        <div class="flex items-center justify-between mb-3 border-b ui-border pb-2">
          <div class="flex items-center space-x-2">
            <span class="text-xl">🚃</span>
            <h3 class="font-bold text-sm tracking-wide ui-text uppercase">Live Coach Formation & Platform Position</h3>
          </div>
          <span class="text-xs px-2.5 py-0.5 rounded-full ui-surface font-bold font-mono">
            Total Coaches: ${coaches.length}
          </span>
        </div>

        <div class="relative py-3 overflow-x-auto select-none">
          <div class="flex items-center space-x-2 min-w-max px-2">
            <div class="flex flex-col items-center ui-pill-active rounded-lg p-2.5">
              <span class="text-xs font-black">LOCO</span>
              <span class="text-lg">🚅</span>
              <span class="text-[10px] font-bold font-mono">Engine</span>
            </div>

            ${coaches
              .map((c, idx) => {
                const isSelected = idx === this.selectedCoachIndex;
                const styleCls = isSelected ? "ui-pill-active" : "ui-surface hover:ui-elevated ui-text";
                return `
                <button 
                  data-coach-idx="${idx}"
                  class="coach-btn flex flex-col items-center border rounded-lg px-3 py-2 min-w-[70px] transition-all cursor-pointer ${styleCls}">
                  <span class="text-xs font-bold">${c.code}</span>
                  <span class="text-[10px] font-mono opacity-80">${c.class}</span>
                  <span class="text-[9px] opacity-65 mt-1">${c.seats} Berths</span>
                </button>
              `;
              })
              .join("")}
          </div>
        </div>

        <div class="mt-4 p-3.5 rounded-xl ui-surface grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
          <div>
            <div class="flex items-center space-x-2">
              <span class="px-2 py-0.5 rounded ui-pill-active font-black text-sm">${selectedCoach.code}</span>
              <span class="text-sm font-semibold ui-text">${selectedCoach.type}</span>
            </div>
            <p class="text-xs ui-muted mt-1">Class: <strong class="ui-text">${selectedCoach.class}</strong> | Capacity: <strong class="ui-text">${selectedCoach.seats} passengers</strong></p>
          </div>

          <div class="text-xs ui-muted space-y-1">
            <div class="flex justify-between">
              <span>Distance from Engine:</span>
              <span class="font-mono ui-text font-bold">${metersFromEngine} meters</span>
            </div>
            <div class="flex justify-between">
              <span>Nearest Access:</span>
              <span class="text-[#2EC4B6] font-bold">${nearestFOB}</span>
            </div>
          </div>

          <div class="flex items-center justify-end space-x-1.5">
            <div class="text-[10px] ui-muted text-right mr-2">
              <div>Cabin Configuration</div>
              <div class="ui-text font-mono">${selectedCoach.class === "EC" || selectedCoach.class === "2A" ? "2x2 Wide Layout" : "3x2 / 3-Tier Layout"}</div>
            </div>
            <div class="grid grid-cols-4 gap-1 p-1.5 ui-card">
              <span class="w-4 h-4 rounded ui-elevated text-[8px] flex items-center justify-center font-bold">W</span>
              <span class="w-4 h-4 rounded ui-elevated text-[8px] flex items-center justify-center ui-muted">M</span>
              <span class="w-4 h-4 rounded ui-elevated text-[8px] flex items-center justify-center ui-muted">A</span>
              <span class="w-4 h-4 rounded bg-[#F26419] text-[8px] flex items-center justify-center font-bold text-white">SL</span>
            </div>
          </div>
        </div>
      </div>
    `;

    this.container.querySelectorAll(".coach-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        this.selectedCoachIndex = parseInt(e.currentTarget.getAttribute("data-coach-idx"), 10);
        this.render(train);
      });
    });
  }
}
