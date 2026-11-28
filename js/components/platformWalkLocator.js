/**
 * RailPulse - Platform Walk Distance & Foot Overbridge (FOB) Coach Locator
 * Uses actual active train rakeComposition and calculates precise walk times from platform landmarks.
 */

export class PlatformWalkLocatorComponent {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
    this.selectedOrigin = "fob1";
    this.selectedCoach = "EC-1";
    this.train = null;
  }

  setTrain(train) {
    if (!train) return;
    this.train = train;
    const rake = train.rakeComposition || [];
    if (rake.length > 0) {
      this.selectedCoach = rake[Math.floor(rake.length / 2)]?.code || rake[0].code;
    }
    this.render();
  }

  render() {
    if (!this.container) return;

    const rake = this.train?.rakeComposition || [];
    // Include leading Locomotive at index 0 followed by train rakeComposition
    const formation = [{ code: "LOCO", type: this.train?.locomotive || "Electric Locomotive" }, ...rake];
    const totalLengthM = formation.length * 24 + 40;

    const LANDMARKS = {
      main_gate: { name: "Main Station Porch", pos: Math.round(totalLengthM * 0.16), icon: "🏛️" },
      fob1: { name: "Central FOB 1 & Stairs", pos: Math.round(totalLengthM * 0.48), icon: "🪜" },
      escalator: { name: "Escalator & Lift Zone", pos: Math.round(totalLengthM * 0.62), icon: "🛗" },
      fob2: { name: "North FOB 2", pos: Math.round(totalLengthM * 0.86), icon: "🪜" }
    };

    const coachIdx = formation.findIndex((c) => c.code === this.selectedCoach);
    const validIdx = coachIdx >= 0 ? coachIdx : Math.floor(formation.length / 2);
    // Engine stops at far right (forward end); rear coaches stop near 0m buffer end
    const coachPlatformPos = 24 + (formation.length - 1 - validIdx) * 24;

    const originPos = LANDMARKS[this.selectedOrigin]?.pos || Math.round(totalLengthM * 0.48);
    const rawDistance = Math.round(coachPlatformPos - originPos);
    const absDistance = Math.abs(rawDistance);
    const direction = rawDistance >= 0 ? "Towards Engine / Front End" : "Towards Rear / Guard Car";
    const walkSeconds = Math.round(absDistance / 1.15);
    const walkMins = Math.floor(walkSeconds / 60);
    const walkSecRemainder = walkSeconds % 60;
    const luggageMins = Math.max(1, Math.ceil((walkSeconds * 1.45) / 60));

    this.container.innerHTML = `
      <div class="transit-card p-4 mb-4">
        <div class="flex flex-wrap items-center justify-between gap-3 mb-4 border-b ui-border pb-3">
          <div class="flex items-center space-x-2">
            <span class="text-xl">🚶</span>
            <div>
              <h3 class="font-bold text-sm tracking-wide ui-text uppercase">Platform Walk Distance & FOB Coach Finder</h3>
              <p class="text-[11px] ui-muted">Exact walking distance from stairs, elevators, or gates to your coach door (${formation.length}-Car Formation)</p>
            </div>
          </div>
          <span class="badge-pill bg-[#F26419]/15 text-[#F26419] border border-[#F26419]/40 text-[10px] font-bold">
            ${totalLengthM}M PLATFORM BAY
          </span>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
          <div class="p-3 rounded-xl ui-surface space-y-2">
            <label class="text-[11px] font-bold uppercase tracking-wider ui-muted block">
              1. Your Current Platform Location
            </label>
            <div class="grid grid-cols-2 gap-2 text-xs">
              ${Object.entries(LANDMARKS)
                .map(
                  ([id, info]) => `
                <button 
                  data-origin="${id}"
                  class="origin-selector-btn p-2 rounded-lg border text-left flex items-center space-x-2 transition ${this.selectedOrigin === id ? "ui-pill-active" : "ui-pill-inactive"}">
                  <span>${info.icon}</span>
                  <span class="truncate">${info.name}</span>
                </button>
              `
                )
                .join("")}
            </div>
          </div>

          <div class="p-3 rounded-xl ui-surface space-y-2">
            <label class="text-[11px] font-bold uppercase tracking-wider ui-muted block">
              2. Select Your Boarding Coach (${this.train?.number || "Active Rake"})
            </label>
            <div class="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto p-1">
              ${formation
                .map((c) => {
                  const isSelected = c.code === this.selectedCoach;
                  return `
                  <button 
                    data-coach="${c.code}"
                    class="coach-target-btn px-2.5 py-1.5 rounded-lg border text-xs font-mono font-bold transition ${isSelected ? "bg-[#F26419] text-white border-[#F26419] shadow-md" : "ui-pill-inactive"}">
                    ${c.code}
                  </button>
                `;
                })
                .join("")}
            </div>
          </div>
        </div>

        <div class="p-4 rounded-xl ui-surface mb-4 grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
          <div class="space-y-0.5">
            <span class="text-[10px] uppercase font-bold ui-muted">Distance to ${this.selectedCoach}</span>
            <div class="text-2xl font-black font-mono ui-text">
              ${absDistance} <span class="text-xs font-normal ui-muted">meters</span>
            </div>
            <div class="text-[11px] font-bold text-[#F26419]">
              ${absDistance <= 8 ? "✓ You are right at your coach!" : `➡️ Walk: ${direction}`}
            </div>
          </div>

          <div class="space-y-0.5">
            <span class="text-[10px] uppercase font-bold ui-muted">Estimated Walk Time</span>
            <div class="text-xl font-black font-mono text-[#2EC4B6]">
              ${walkMins > 0 ? `${walkMins}m ${walkSecRemainder}s` : `${walkSecRemainder}s`}
            </div>
            <div class="text-[10px] ui-muted">
              🧳 With luggage: ~${luggageMins} min${luggageMins > 1 ? "s" : ""}
            </div>
          </div>

          <div class="space-y-1 text-xs ui-text">
            <div class="flex items-center space-x-1.5">
              <span>🚪</span>
              <span><strong>Platform Face:</strong> ${(this.train?.stations?.[0]?.platform || 1) % 2 === 0 ? "Left Side Doors" : "Right Side Doors"}</span>
            </div>
            <div class="flex items-center space-x-1.5">
              <span>🚰</span>
              <span><strong>Water & Amenities:</strong> 15m from coach bay</span>
            </div>
            <div class="flex items-center space-x-1.5 text-[#2EC4B6]">
              <span>♿</span>
              <span><strong>Accessibility:</strong> Level boarding aligned</span>
            </div>
          </div>
        </div>

        <div class="p-3 rounded-xl ui-surface">
          <div class="flex justify-between items-center text-[11px] ui-muted mb-2">
            <span>Platform Schematic (Rear End ➔ Engine End)</span>
            <span class="font-mono text-xs ui-text">Coach ${this.selectedCoach} @ ${coachPlatformPos}m mark</span>
          </div>

          <div class="relative h-14 ui-card rounded-lg overflow-hidden flex items-center px-2">
            <div class="absolute bottom-0 left-0 right-0 h-1.5 bg-[#F6AE2D] opacity-85"></div>

            <div class="absolute top-1 text-[10px] font-bold" style="left: 14%;">🏛️ Gate</div>
            <div class="absolute top-1 text-[10px] font-bold" style="left: 46%;">🪜 FOB 1</div>
            <div class="absolute top-1 text-[10px] font-bold" style="left: 60%;">🛗 Lift</div>
            <div class="absolute top-1 text-[10px] font-bold" style="left: 84%;">🪜 FOB 2</div>

            <div 
              class="absolute bottom-2.5 transform -translate-x-1/2 flex flex-col items-center z-10 transition-all duration-300"
              style="left: ${Math.min(95, Math.max(5, (originPos / totalLengthM) * 100))}%;">
              <span class="ui-pill-active px-1.5 py-0.5 rounded font-black text-[9px] shadow">YOU</span>
              <span class="w-2 h-2 rounded-full ui-pill-active"></span>
            </div>

            <div 
              class="absolute bottom-2.5 transform -translate-x-1/2 flex flex-col items-center z-20 transition-all duration-300"
              style="left: ${Math.min(95, Math.max(5, (coachPlatformPos / totalLengthM) * 100))}%;">
              <span class="bg-[#F26419] text-white px-1.5 py-0.5 rounded font-black text-[9px] shadow animate-pulse">${this.selectedCoach}</span>
              <span class="w-2.5 h-2.5 rounded-full bg-[#F26419] ring-2 ring-white"></span>
            </div>
          </div>
        </div>
      </div>
    `;

    this.container.querySelectorAll(".origin-selector-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        this.selectedOrigin = e.currentTarget.getAttribute("data-origin");
        this.render();
      });
    });

    this.container.querySelectorAll(".coach-target-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        this.selectedCoach = e.currentTarget.getAttribute("data-coach");
        this.render();
      });
    });
  }
}
