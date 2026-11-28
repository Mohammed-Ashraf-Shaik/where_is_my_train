/**
 * RailPulse - Live Station Board & Station-to-Station Train Finder
 * Dual-theme support & non-blocking toast notifications
 */

import { TRAIN_DATABASE } from "../data/trainData.js";
import { showToast } from "../core/appStore.js";

export class LiveStationBoardComponent {
  constructor(containerId, onSelectTrain) {
    this.container = document.getElementById(containerId);
    this.onSelectTrain = onSelectTrain;
    this.selectedStationCode = "NDLS";
  }

  getAllStations() {
    const stationMap = new Map();
    TRAIN_DATABASE.forEach((train) => {
      train.stations.forEach((st) => {
        if (!stationMap.has(st.code)) {
          stationMap.set(st.code, { code: st.code, name: st.name, lat: st.lat, lon: st.lon });
        }
      });
    });
    return Array.from(stationMap.values());
  }

  getStationTimetable(stationCode) {
    const items = [];
    TRAIN_DATABASE.forEach((train) => {
      const idx = train.stations.findIndex((s) => s.code === stationCode);
      if (idx !== -1) {
        const st = train.stations[idx];
        items.push({
          trainId: train.id,
          trainNumber: train.number,
          trainName: train.name,
          origin: train.origin,
          destination: train.destination,
          platform: st.platform,
          schArr: st.schArr,
          schDep: st.schDep,
          actArr: st.actArr,
          actDep: st.actDep,
          delayMinutes: train.delayMinutes,
          delayStatus: train.delayStatus,
          type: train.type
        });
      }
    });
    return items;
  }

  render() {
    if (!this.container) return;
    const stations = this.getAllStations();
    const timetable = this.getStationTimetable(this.selectedStationCode);

    this.container.innerHTML = `
      <div class="transit-card p-4 mb-4">
        <div class="flex flex-wrap items-center justify-between gap-3 mb-4 border-b ui-border pb-3">
          <div class="flex items-center space-x-2">
            <span class="text-xl">🚉</span>
            <div>
              <h3 class="font-bold text-sm tracking-wide ui-text uppercase">Live Station Board & Train Search</h3>
              <p class="text-[11px] ui-muted">Electronic Arrival & Departure Signboards</p>
            </div>
          </div>

          <div class="flex items-center space-x-2">
            <span class="text-xs ui-muted">Station:</span>
            <select 
              id="stationSelectDropdown" 
              class="ui-input rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer">
              ${stations
                .map(
                  (s) => `
                <option value="${s.code}" ${s.code === this.selectedStationCode ? "selected" : ""}>
                  ${s.code} - ${s.name}
                </option>
              `
                )
                .join("")}
            </select>
          </div>
        </div>

        <div class="p-3 rounded-xl ui-surface mb-4 grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
          <div>
            <label class="text-[10px] ui-muted block mb-0.5">From Station</label>
            <select id="routeFromSelect" class="w-full ui-input rounded-lg p-2 text-xs">
              ${stations.map((s) => `<option value="${s.code}">${s.name} (${s.code})</option>`).join("")}
            </select>
          </div>
          <div>
            <label class="text-[10px] ui-muted block mb-0.5">To Station</label>
            <select id="routeToSelect" class="w-full ui-input rounded-lg p-2 text-xs">
              ${stations.map((s, i) => `<option value="${s.code}" ${i === 3 ? "selected" : ""}>${s.name} (${s.code})</option>`).join("")}
            </select>
          </div>
          <div class="sm:self-end">
            <button 
              id="btnFindRouteTrains" 
              class="w-full py-2 bg-[#F26419] hover:bg-[#D95511] text-white text-xs font-bold rounded-lg shadow-md transition flex items-center justify-center space-x-1.5">
              <span>🔍</span><span>FIND TRAINS</span>
            </button>
          </div>
        </div>

        <div class="overflow-x-auto select-none rounded-xl ui-surface">
          <table class="w-full text-left text-xs border-collapse">
            <thead>
              <tr class="ui-card border-b ui-border ui-muted text-[10px] uppercase font-bold tracking-wider">
                <th class="p-3">Train # & Name</th>
                <th class="p-3">Route</th>
                <th class="p-3">Platform</th>
                <th class="p-3">Arr / Dep</th>
                <th class="p-3">Status</th>
                <th class="p-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody class="divide-y ui-border font-mono">
              ${
                timetable.length === 0
                  ? `<tr><td colspan="6" class="p-4 text-center ui-muted">No scheduled trains found for this station.</td></tr>`
                  : timetable
                      .map((item) => {
                        const delayColor =
                          item.delayMinutes === 0
                            ? "text-[#2EC4B6]"
                            : item.delayMinutes <= 10
                            ? "text-[#F6AE2D]"
                            : "text-[#E71D36]";
                        return `
                  <tr class="hover:ui-card transition">
                    <td class="p-3 font-sans">
                      <div class="font-bold ui-text flex items-center space-x-1.5">
                        <span class="text-[#F26419] font-mono font-bold">${item.trainNumber}</span>
                        <span>${item.trainName}</span>
                      </div>
                      <span class="text-[10px] ui-muted font-sans">${item.type}</span>
                    </td>
                    <td class="p-3 ui-text font-sans">
                      <div class="text-[11px]">${item.origin} ➔ ${item.destination}</div>
                    </td>
                    <td class="p-3">
                      <span class="px-2 py-0.5 rounded-full ui-pill-active text-[11px] font-black font-sans">
                        P${item.platform}
                      </span>
                    </td>
                    <td class="p-3 ui-muted">
                      <div><span class="opacity-60 text-[10px]">STA:</span> ${item.schArr} | <span class="opacity-60 text-[10px]">STD:</span> ${item.schDep}</div>
                      <div class="text-[10px] text-[#F26419]"><span class="opacity-70">EXP:</span> ${item.actDep}</div>
                    </td>
                    <td class="p-3">
                      <span class="font-bold ${delayColor}">${item.delayStatus}</span>
                    </td>
                    <td class="p-3 text-right">
                      <button 
                        data-track-train-id="${item.trainId}"
                        class="track-train-btn px-2.5 py-1 rounded-lg ui-elevated text-[11px] font-bold font-sans transition">
                        🎯 Track Live
                      </button>
                    </td>
                  </tr>
                `;
                      })
                      .join("")
              }
            </tbody>
          </table>
        </div>
      </div>
    `;

    this.container.querySelector("#stationSelectDropdown")?.addEventListener("change", (e) => {
      this.selectedStationCode = e.target.value;
      this.render();
    });

    this.container.querySelectorAll(".track-train-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        const id = e.currentTarget.getAttribute("data-track-train-id");
        if (this.onSelectTrain) {
          this.onSelectTrain(id);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
      });
    });

    this.container.querySelector("#btnFindRouteTrains")?.addEventListener("click", () => {
      const from = this.container.querySelector("#routeFromSelect")?.value;
      const to = this.container.querySelector("#routeToSelect")?.value;
      const matches = TRAIN_DATABASE.filter((t) => {
        const i1 = t.stations.findIndex((s) => s.code === from);
        const i2 = t.stations.findIndex((s) => s.code === to);
        return i1 !== -1 && i2 !== -1 && i1 < i2;
      });

      if (matches.length > 0) {
        showToast({
          title: `${matches.length} Direct Train(s) Found`,
          message: matches.map((m) => `• ${m.number} ${m.name} (${from} ➔ ${to})`).join("\n"),
          variant: "success"
        });
        if (this.onSelectTrain) {
          this.onSelectTrain(matches[0].id);
        }
      } else {
        showToast({
          title: `Showing Departures from ${from}`,
          message: `No direct express train between ${from} and ${to}. Updated signboard to ${from}.`,
          variant: "warning"
        });
        this.selectedStationCode = from;
        this.render();
      }
    });
  }
}
