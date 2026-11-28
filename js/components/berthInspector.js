/**
 * RailPulse - Interactive Coach Berth Map & Seat Inspector
 * Dual-theme Vanilla/Midnight Indigo UI with accurate seat/berth location attributes.
 */

export class BerthInspectorComponent {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
    this.selectedClass = "CC";
    this.selectedSeat = 18;
  }

  generateSeats(coachClass) {
    const seats = [];
    if (coachClass === "CC") {
      for (let i = 1; i <= 78; i++) {
        const mod = i % 5;
        let type = "Aisle";
        let note = "Quick corridor access (3x2 row)";
        if (mod === 1 || mod === 0) {
          type = "Window";
          note = "Direct panoramic window view";
        } else if (mod === 2) {
          type = "Middle";
          note = "Center seat in 3-seat bench";
        }
        seats.push({
          number: i,
          type,
          note,
          amenities: ["Universal 230V Socket", "USB Fast Charge", "LED Reading Lamp", "Bottle Holder"]
        });
      }
    } else if (coachClass === "EC") {
      for (let i = 1; i <= 52; i++) {
        const mod = i % 4;
        const isWin = mod === 1 || mod === 0;
        seats.push({
          number: i,
          type: isWin ? "Window" : "Aisle",
          note: isWin ? "180° rotating window seat" : "Spacious executive 2x2 aisle seat",
          amenities: ["180° Rotating Seat", "Recline Angle 125°", "Retractable Meal Tray", "Footrest"]
        });
      }
    } else if (coachClass === "3A") {
      for (let i = 1; i <= 72; i++) {
        const mod = i % 8;
        let type = "Lower (LB)";
        let note = "Lower cabin berth • Easy boarding access";
        if (mod === 2 || mod === 5) {
          type = "Middle (MB)";
          note = "Middle cabin tier • Folded during daytime";
        } else if (mod === 3 || mod === 6) {
          type = "Upper (UB)";
          note = "Upper quiet bunk • Uninterrupted sleep";
        } else if (mod === 7) {
          type = "Side Lower (SL)";
          note = "Large scenic side window + 2-seat lounge";
        } else if (mod === 0) {
          type = "Side Upper (SU)";
          note = "Private upper side corridor bunk";
        }
        seats.push({
          number: i,
          type,
          note,
          amenities: ["Fresh Linen Set", "Blanket", "Individual Reading Light"]
        });
      }
    } else {
      for (let i = 1; i <= 54; i++) {
        const mod = i % 6;
        let type = "Lower (LB)";
        let note = "Wide lower 2AC berth with privacy curtain";
        if (mod === 2 || mod === 4) {
          type = "Upper (UB)";
          note = "Spacious upper 2AC berth";
        } else if (mod === 5) {
          type = "Side Lower (SL)";
          note = "Wide side lower window berth";
        } else if (mod === 0) {
          type = "Side Upper (SU)";
          note = "Quiet upper corridor bunk";
        }
        seats.push({
          number: i,
          type,
          note,
          amenities: ["Wide Berth (70cm)", "Full Privacy Curtains", "Personal Reading Lamp"]
        });
      }
    }
    return seats;
  }

  render() {
    if (!this.container) return;
    const seats = this.generateSeats(this.selectedClass);
    const selectedSeatObj = seats.find((s) => s.number === this.selectedSeat) || seats[0];

    this.container.innerHTML = `
      <div class="transit-card p-4 mb-4">
        <div class="flex flex-wrap items-center justify-between gap-3 mb-4 border-b ui-border pb-3">
          <div class="flex items-center space-x-2">
            <span class="text-xl">🪑</span>
            <div>
              <h3 class="font-bold text-sm tracking-wide ui-text uppercase">Coach Berth Map & Seat Inspector</h3>
              <p class="text-[11px] ui-muted">Interactive Berth Allocation & Passenger Comfort Guide</p>
            </div>
          </div>

          <div class="flex items-center space-x-1.5 ui-surface p-1 rounded-xl text-xs">
            ${["CC", "EC", "3A", "2A"]
              .map(
                (cls) => `
              <button 
                data-class="${cls}"
                class="class-pill px-3 py-1 rounded-lg font-bold transition ${cls === this.selectedClass ? "ui-pill-active" : "ui-muted hover:ui-text"}">
                ${cls}
              </button>
            `
              )
              .join("")}
          </div>
        </div>

        <div class="p-4 rounded-xl ui-surface mb-4 select-none">
          <div class="flex items-center justify-between text-xs ui-muted mb-3 px-2">
            <span>🚪 Washroom & Vestibule</span>
            <span class="font-bold ui-text uppercase">Coach Center Corridor</span>
            <span>Emergency Window 🚪</span>
          </div>

          <div class="max-h-56 overflow-y-auto pr-1">
            <div class="grid grid-cols-6 sm:grid-cols-8 md:grid-cols-12 gap-1.5 text-center">
              ${seats
                .map((s) => {
                  const isSelected = s.number === this.selectedSeat;
                  const isWindow = s.type.includes("Window") || s.type.includes("SL");
                  const cls = isSelected
                    ? "ui-pill-active"
                    : isWindow
                    ? "ui-elevated ui-text"
                    : "ui-card ui-muted hover:ui-text";
                  return `
                  <button 
                    data-seat-num="${s.number}"
                    class="seat-btn p-2 rounded-lg border text-xs flex flex-col items-center justify-center transition cursor-pointer ${cls}">
                    <span class="font-bold font-mono">${s.number}</span>
                    <span class="text-[8px] opacity-75">${s.type.split(" ")[0]}</span>
                  </button>
                `;
                })
                .join("")}
            </div>
          </div>
        </div>

        <div class="p-3.5 rounded-xl ui-surface grid grid-cols-1 sm:grid-cols-3 gap-3 items-center text-xs">
          <div>
            <div class="flex items-center space-x-2">
              <span class="w-7 h-7 rounded-lg ui-pill-active flex items-center justify-center font-bold font-mono">
                ${selectedSeatObj.number}
              </span>
              <div>
                <strong class="ui-text">Seat #${selectedSeatObj.number}</strong>
                <span class="text-[11px] text-[#F26419] font-bold block">${selectedSeatObj.type}</span>
              </div>
            </div>
          </div>

          <div>
            <span class="ui-muted text-[10px] uppercase font-semibold block mb-0.5">Berth Amenities</span>
            <ul class="text-[11px] ui-text space-y-0.5 list-disc list-inside">
              ${selectedSeatObj.amenities.slice(0, 3).map((a) => `<li>${a}</li>`).join("")}
            </ul>
          </div>

          <div class="sm:text-right">
            <span class="badge-pill bg-[#2EC4B6]/15 text-[#2EC4B6] border border-[#2EC4B6]/40">
              CONFIRMED BERTH
            </span>
            <div class="text-[10px] ui-muted mt-1 font-mono">${selectedSeatObj.note}</div>
          </div>
        </div>
      </div>
    `;

    this.container.querySelectorAll(".class-pill").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        this.selectedClass = e.currentTarget.getAttribute("data-class");
        this.selectedSeat = 1;
        this.render();
      });
    });

    this.container.querySelectorAll(".seat-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        this.selectedSeat = parseInt(e.currentTarget.getAttribute("data-seat-num"), 10);
        this.render();
      });
    });
  }
}
