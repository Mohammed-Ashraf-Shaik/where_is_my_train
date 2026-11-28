/**
 * RailPulse - IRCTC E-Catering Station Food Explorer & Seat Delivery
 * Interactive veg/non-veg dietary filters, theme-adaptive design & non-blocking toast orders
 */

import { showToast } from "../core/appStore.js";

export const STATION_FOOD_DIRECTORY = {
  NDLS: [
    { id: "f1", name: "Executive North Indian Thali", vendor: "Haldiram's IRCTC", price: 240, type: "veg", rating: 4.8 },
    { id: "f2", name: "Amritsari Kulcha with Chole", vendor: "Bikanervala", price: 160, type: "veg", rating: 4.9 },
    { id: "f3", name: "Kulhad Masala Chai & Samosa", vendor: "Chaayos Express", price: 80, type: "veg", rating: 4.7 }
  ],
  CNB: [
    { id: "f4", name: "Kanpuri Thaggu Ke Laddu", vendor: "Thaggu Special (Authentic)", price: 280, type: "veg", rating: 4.95 },
    { id: "f5", name: "Awadhi Dum Biryani Box", vendor: "Behrouz IRCTC Express", price: 320, type: "non-veg", rating: 4.8 },
    { id: "f6", name: "Badam Kulfi Falooda", vendor: "Kanpur Dairy Point", price: 90, type: "veg", rating: 4.6 }
  ],
  PRYJ: [
    { id: "f7", name: "Prayagraj Dam Aloo & Kachori", vendor: "Loknath Food Hub", price: 120, type: "veg", rating: 4.85 },
    { id: "f8", name: "Special Shahi Khoya Gujiya", vendor: "Chhappan Bhog", price: 220, type: "veg", rating: 4.9 }
  ],
  BSB: [
    { id: "f9", name: "Banarasi Malaiyyo & Rabdi", vendor: "Kashi Sweets", price: 110, type: "veg", rating: 4.98 },
    { id: "f10", name: "Kashi Puri Bhaji & Jalebi", vendor: "Ram Bhandar Express", price: 130, type: "veg", rating: 4.9 }
  ],
  KOTA: [
    { id: "f11", name: "Kota Famous Pyaz Ki Kachori", vendor: "Jodhpur Sweet Home", price: 70, type: "veg", rating: 4.9 },
    { id: "f12", name: "Dal Baati Churma Rajasthani Thali", vendor: "Ghoomar Express", price: 290, type: "veg", rating: 4.85 }
  ],
  RTM: [
    { id: "f13", name: "GI-Tagged Ratlami Laung Sev", vendor: "Ratan Sev Bhandar", price: 150, type: "veg", rating: 5.0 },
    { id: "f14", name: "Indori Poha with Sev & Jalebi", vendor: "Malwa Express Bites", price: 85, type: "veg", rating: 4.8 }
  ],
  LNL: [
    { id: "f15", name: "Maganlal Chikki Gift Assortment", vendor: "Maganlal Original", price: 210, type: "veg", rating: 4.9 },
    { id: "f16", name: "Ghat Corn Cheese Toast & Chai", vendor: "Khandala Express", price: 95, type: "veg", rating: 4.7 }
  ]
};

export class ECateringComponent {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
    this.currentStationCode = "CNB";
    this.activeFilter = "all";
  }

  setStation(code) {
    if (STATION_FOOD_DIRECTORY[code]) {
      this.currentStationCode = code;
      this.render();
    }
  }

  render() {
    if (!this.container) return;
    const items = STATION_FOOD_DIRECTORY[this.currentStationCode] || STATION_FOOD_DIRECTORY["NDLS"];
    const filtered = items.filter((item) => {
      if (this.activeFilter === "veg") return item.type === "veg";
      if (this.activeFilter === "non-veg") return item.type === "non-veg";
      return true;
    });

    this.container.innerHTML = `
      <div class="transit-card p-4 mb-4">
        <div class="flex flex-wrap items-center justify-between gap-3 mb-4 border-b ui-border pb-3">
          <div class="flex items-center space-x-2">
            <span class="text-xl">🍱</span>
            <div>
              <h3 class="font-bold text-sm tracking-wide ui-text uppercase">IRCTC e-Catering & Famous Station Food</h3>
              <p class="text-[11px] ui-muted">Order Hot Regional Specialties Delivered Directly to Your Coach Seat</p>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-1.5 text-xs">
            ${[
              { id: "all", label: "All" },
              { id: "veg", label: "Pure Veg" },
              { id: "non-veg", label: "Non-Veg" }
            ]
              .map(
                (f) => `
              <button data-diet="${f.id}" class="food-diet-btn px-2 py-1 rounded-lg border text-[11px] transition ${this.activeFilter === f.id ? "ui-pill-active" : "ui-pill-inactive"}">
                ${f.label}
              </button>
            `
              )
              .join("")}
            <span class="ui-dim mx-1">|</span>
            ${Object.keys(STATION_FOOD_DIRECTORY)
              .map(
                (code) => `
              <button 
                data-st-code="${code}"
                class="st-food-pill px-2.5 py-1 rounded-lg border font-mono font-bold transition ${code === this.currentStationCode ? "ui-pill-active" : "ui-pill-inactive"}">
                ${code}
              </button>
            `
              )
              .join("")}
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 mb-4">
          ${
            filtered.length === 0
              ? `<div class="col-span-full p-6 text-center text-xs ui-surface rounded-xl ui-muted">No items match the "${this.activeFilter}" filter at ${this.currentStationCode}. Switch filter to "All".</div>`
              : filtered
                  .map(
                    (food) => `
            <div class="p-3 rounded-xl ui-surface flex flex-col justify-between space-y-2 transition">
              <div>
                <div class="flex items-center justify-between text-xs mb-1">
                  <span class="w-3.5 h-3.5 rounded-sm border ${food.type === "veg" ? "border-[#2EC4B6]" : "border-[#E71D36]"} flex items-center justify-center">
                    <span class="w-1.5 h-1.5 rounded-full ${food.type === "veg" ? "bg-[#2EC4B6]" : "bg-[#E71D36]"}"></span>
                  </span>
                  <span class="text-[#F6AE2D] font-bold font-mono text-[11px]">⭐ ${food.rating}</span>
                </div>
                <h4 class="font-bold text-sm ui-text">${food.name}</h4>
                <div class="text-[10px] ui-muted">By: <strong class="ui-text">${food.vendor}</strong></div>
              </div>

              <div class="flex items-center justify-between pt-2 border-t ui-border">
                <span class="text-base font-black font-mono ui-text">₹${food.price}</span>
                <button 
                  data-food-name="${food.name}"
                  data-food-price="${food.price}"
                  class="order-food-btn px-3 py-1.5 bg-[#F26419] hover:bg-[#D95511] text-white text-xs font-bold rounded-lg shadow-md transition flex items-center space-x-1">
                  <span>🛒</span><span>ORDER SEAT</span>
                </button>
              </div>
            </div>
          `
                  )
                  .join("")
          }
        </div>

        <div class="p-2.5 rounded-lg ui-elevated flex items-center justify-between text-xs ui-text">
          <div class="flex items-center space-x-2">
            <span>🛡️</span>
            <span><strong>IRCTC Quality Seal:</strong> Delivered hot & fresh in tamper-proof seal packaging at ${this.currentStationCode} Platform arrival.</span>
          </div>
        </div>
      </div>
    `;

    this.container.querySelectorAll(".food-diet-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        this.activeFilter = e.currentTarget.getAttribute("data-diet");
        this.render();
      });
    });

    this.container.querySelectorAll(".st-food-pill").forEach((pill) => {
      pill.addEventListener("click", (e) => {
        this.currentStationCode = e.currentTarget.getAttribute("data-st-code");
        this.render();
      });
    });

    this.container.querySelectorAll(".order-food-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        const name = e.currentTarget.getAttribute("data-food-name");
        const price = e.currentTarget.getAttribute("data-food-price");
        showToast({
          title: `e-Catering Order Placed (₹${price})`,
          message: `${name} scheduled for coach seat delivery at ${this.currentStationCode}.`,
          variant: "success"
        });
      });
    });
  }
}
