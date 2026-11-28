/**
 * RailPulse - Main Application Coordinator & Simulation Loop
 * Uses centralized AppStore, zero-crash initialization, dual-theme view sync,
 * dynamic tab refresh, and non-blocking toast alerts.
 */

import { TRAIN_DATABASE } from "./data/trainData.js";
import { AppStore, showToast } from "./core/appStore.js";
import { soundEngine } from "./audio/soundEngine.js";
import { TrainPhysicsEngine } from "./engine/physicsEngine.js";
import { TrackRenderer } from "./engine/trackRenderer.js";
import { CabView } from "./views/cabView.js";
import { PlatformView } from "./views/platformView.js";
import { RailGeminiCopilot } from "./ai/aiCopilot.js";
import { AIDelayPredictor } from "./ai/aiDelayPredictor.js";
import { AICrowdPredictor } from "./ai/aiCrowdPredictor.js";
import { OfflineTriangulator } from "./ai/offlineTriangulator.js";
import { CoachLayoutComponent } from "./components/coachLayout.js";
import { PNRCheckerComponent } from "./components/pnrChecker.js";
import { TelemetryHUD } from "./components/telemetryHUD.js";
import { LiveStationBoardComponent } from "./components/liveStationBoard.js";
import { BerthInspectorComponent } from "./components/berthInspector.js";
import { ECateringComponent } from "./components/eCatering.js";
import { AdvancedTelemetryComponent } from "./components/advancedTelemetry.js";
import { PlatformWalkLocatorComponent } from "./components/platformWalkLocator.js";
import { TrackTopologyMonitorComponent } from "./components/trackTopologyMonitor.js";
import { EmergencyAidAI } from "./ai/emergencyAidAI.js";
import { StationAnnouncementPack } from "./audio/announcementPack.js";

class RailPulseApp {
  constructor() {
    this.store = new AppStore();
    this.currentTrain = TRAIN_DATABASE[0];
    this.activeCamera = "aerial";
    this.activeTabId = "tabBtnCopilot";
    this.isNightMode = true;
    this.simSpeed = 1;

    // Subsystems
    this.sound = soundEngine;
    this.physics = new TrainPhysicsEngine(this.currentTrain, this.sound);
    this.copilot = new RailGeminiCopilot(this.sound);
    this.delayPredictor = new AIDelayPredictor();
    this.crowdPredictor = new AICrowdPredictor();
    this.triangulator = new OfflineTriangulator(this.sound);
    this.emergencyAid = new EmergencyAidAI(this.sound);
    this.announcements = new StationAnnouncementPack(this.sound);

    // Renderers & Views
    this.trackCanvas = document.getElementById("trackCanvas");
    this.trackRenderer = new TrackRenderer(this.trackCanvas);
    this.cabView = new CabView(document.getElementById("cabContainer"));
    this.platformView = new PlatformView(document.getElementById("platformContainer"));

    // UI Components
    this.telemetryHUD = new TelemetryHUD("telemetryHUDContainer", this.physics, this.sound);
    this.coachLayout = new CoachLayoutComponent("coachLayoutContainer");
    this.pnrChecker = new PNRCheckerComponent("pnrCheckerContainer");
    this.stationBoard = new LiveStationBoardComponent("liveStationBoardContainer", (trainId) => {
      const found = TRAIN_DATABASE.find((t) => t.id === trainId);
      if (found) {
        const select = document.getElementById("trainSelect");
        if (select) select.value = trainId;
        this.setupTrainContext(found);
      }
    });
    this.berthInspector = new BerthInspectorComponent("berthInspectorContainer");
    this.eCatering = new ECateringComponent("eCateringContainer");
    this.advancedTelemetry = new AdvancedTelemetryComponent("advancedTelemetryContainer");
    this.platformWalk = new PlatformWalkLocatorComponent("platformWalkContainer");
    this.trackTopology = new TrackTopologyMonitorComponent("trackTopologyContainer");

    this.lastTime = performance.now();
    this.lastSlowTabUpdate = 0;
  }

  init() {
    // 1. Station Event & Alarm Notifications
    this.physics.onStationEvent = ({ type, station }) => {
      if (!station) return;
      if (type === "ARRIVED") {
        showToast({
          title: `Arriving: ${station.name} (${station.code})`,
          message: `Train ${this.currentTrain.number} docked on Platform ${station.platform}.`,
          variant: "success",
          durationMs: 4500
        });
      } else if (type === "DEPARTED") {
        showToast({
          title: `Departed ${station.name}`,
          message: `${this.currentTrain.number} ${this.currentTrain.name} resuming line speed.`,
          variant: "info",
          durationMs: 3500
        });
      }
    };

    this.triangulator.onAlarm = (stationName, etaMinutes) => {
      showToast({
        title: `⏰ Destination Wake-Up Alarm!`,
        message: `Approaching ${stationName} in ~${etaMinutes} minute(s). Prepare to detrain.`,
        variant: "warning",
        durationMs: 9000
      });
    };

    // 2. Wire Controls
    this.initTrainSelector();
    this.initCameraControls();
    this.initAITabs();
    this.initCopilotUI();
    this.initHeaderControls();
    this.initKeyboardShortcuts();
    this.initWeatherControls();
    this.initSoundboardControls();

    // 3. Initial Train Setup & Render all Modules
    this.setupTrainContext(this.currentTrain);
    this.pnrChecker.render();
    this.stationBoard.render();
    this.berthInspector.render();

    // 4. Start 60FPS Simulation Loop
    this.lastTime = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  setupTrainContext(train) {
    this.currentTrain = train;
    this.physics.setTrain(train, 0.08);
    this.trackRenderer.setTrain(train, this.physics);
    this.cabView.setPhysics(this.physics, this.sound);
    this.platformView.setPhysics(this.physics, train);
    this.copilot.setContext(this.physics, train);

    // Sync e-Catering default station to a matching station on this train's route
    const matchFoodStation = train.stations.find((s) =>
      ["CNB", "PRYJ", "BSB", "KOTA", "RTM", "LNL", "NDLS"].includes(s.code) && s.distanceKm > 0
    );
    if (matchFoodStation) {
      this.eCatering.setStation(matchFoodStation.code);
    } else {
      this.eCatering.render();
    }

    // Re-render dependent panels cleanly
    this.coachLayout.render(train);
    this.platformWalk.setTrain(train);
    this.renderDelayPredictor();
    this.renderCrowdPredictor();
    this.renderOfflineTriangulator();

    // Sync Header Metadata & Delay Badge
    const metaTrain = document.getElementById("activeTrainMeta");
    const metaSector = document.getElementById("activeSectorMeta");
    const delayText = document.getElementById("headerDelayText");
    const delayBadge = document.getElementById("headerDelayBadge");

    if (metaTrain) metaTrain.textContent = `${train.number} ${train.name}`;
    if (metaSector) metaSector.textContent = `${train.origin} ➔ ${train.destination}`;
    if (delayText) delayText.textContent = train.delayStatus;

    if (delayBadge) {
      const dot = delayBadge.querySelector("span:first-child");
      if (train.delayMinutes === 0) {
        delayBadge.className = "badge-pill bg-[#2EC4B6]/15 text-[#2EC4B6] border border-[#2EC4B6]/40 flex items-center space-x-1.5";
        if (dot) dot.className = "w-2 h-2 rounded-full bg-[#2EC4B6] animate-pulse";
      } else if (train.delayMinutes <= 10) {
        delayBadge.className = "badge-pill bg-[#F6AE2D]/15 text-[#F6AE2D] border border-[#F6AE2D]/40 flex items-center space-x-1.5";
        if (dot) dot.className = "w-2 h-2 rounded-full bg-[#F6AE2D] animate-pulse";
      } else {
        delayBadge.className = "badge-pill bg-[#E71D36]/15 text-[#E71D36] border border-[#E71D36]/40 flex items-center space-x-1.5";
        if (dot) dot.className = "w-2 h-2 rounded-full bg-[#E71D36] animate-pulse";
      }
    }
  }

  initTrainSelector() {
    const select = document.getElementById("trainSelect");
    if (!select) return;

    select.innerHTML = TRAIN_DATABASE.map(
      (t) => `
      <option value="${t.id}" ${t.id === this.currentTrain.id ? "selected" : ""}>
        🚆 ${t.number} - ${t.name} (${t.origin} to ${t.destination})
      </option>
    `
    ).join("");

    select.addEventListener("change", (e) => {
      const train = TRAIN_DATABASE.find((t) => t.id === e.target.value);
      if (train) {
        this.setupTrainContext(train);
        showToast({
          title: `Tracking ${train.number} ${train.name}`,
          message: `${train.origin} ➔ ${train.destination} (Max ${train.maxSpeed} km/h)`,
          variant: "info",
          durationMs: 3000
        });
      }
    });
  }

  initCameraControls() {
    const btnAerial = document.getElementById("viewBtnAerial");
    const btnCab = document.getElementById("viewBtnCab");
    const btnPlatform = document.getElementById("viewBtnPlatform");
    const aerialModeControls = document.getElementById("aerialModeControls");

    const trackCanvas = document.getElementById("trackCanvas");
    const cabContainer = document.getElementById("cabContainer");
    const platformContainer = document.getElementById("platformContainer");

    const setCamera = (mode) => {
      this.activeCamera = mode;
      [btnAerial, btnCab, btnPlatform].forEach((b) => b?.classList.remove("active"));
      trackCanvas?.classList.add("hidden");
      cabContainer?.classList.add("hidden");
      platformContainer?.classList.add("hidden");

      if (aerialModeControls) {
        aerialModeControls.style.display = mode === "aerial" ? "flex" : "none";
      }

      if (mode === "aerial") {
        btnAerial?.classList.add("active");
        trackCanvas?.classList.remove("hidden");
        requestAnimationFrame(() => this.trackRenderer.resize());
      } else if (mode === "cab") {
        btnCab?.classList.add("active");
        cabContainer?.classList.remove("hidden");
        requestAnimationFrame(() => this.cabView.resize());
      } else if (mode === "platform") {
        btnPlatform?.classList.add("active");
        platformContainer?.classList.remove("hidden");
        requestAnimationFrame(() => this.platformView.resize());
      }
    };

    btnAerial?.addEventListener("click", () => setCamera("aerial"));
    btnCab?.addEventListener("click", () => setCamera("cab"));
    btnPlatform?.addEventListener("click", () => setCamera("platform"));

    // Aerial Follow vs Full Route Overview + Zoom buttons
    const btnFollow = document.getElementById("btnCamFollow");
    const btnOverview = document.getElementById("btnCamOverview");
    btnFollow?.addEventListener("click", () => {
      this.trackRenderer.setViewMode("follow");
      btnFollow.classList.add("active");
      btnOverview?.classList.remove("active");
    });
    btnOverview?.addEventListener("click", () => {
      this.trackRenderer.setViewMode("overview");
      btnOverview.classList.add("active");
      btnFollow?.classList.remove("active");
    });
    document.getElementById("btnZoomIn")?.addEventListener("click", () => {
      this.trackRenderer.setZoom(this.trackRenderer.zoom + 0.2);
    });
    document.getElementById("btnZoomOut")?.addEventListener("click", () => {
      this.trackRenderer.setZoom(this.trackRenderer.zoom - 0.2);
    });

    // Quick In-Canvas Tactile Controls
    document.getElementById("quickCamBtn")?.addEventListener("click", () => {
      if (this.activeCamera === "aerial") setCamera("cab");
      else if (this.activeCamera === "cab") setCamera("platform");
      else setCamera("aerial");
    });
    document.getElementById("quickHonkBtn")?.addEventListener("click", () => this.sound.playHorn());
    document.getElementById("quickAccelBtn")?.addEventListener("click", () => {
      this.physics.setThrottle(Math.min(1.0, this.physics.throttle + 0.15));
    });
    document.getElementById("quickBrakeBtn")?.addEventListener("click", () => this.physics.applyEmergencyBrake());
  }

  initAITabs() {
    const tabs = [
      { btn: "tabBtnCopilot", panel: "tabContentCopilot" },
      { btn: "tabBtnDelay", panel: "tabContentDelay", onShow: () => this.renderDelayPredictor() },
      { btn: "tabBtnCrowd", panel: "tabContentCrowd", onShow: () => this.renderCrowdPredictor() },
      { btn: "tabBtnOffline", panel: "tabContentOffline", onShow: () => this.renderOfflineTriangulator() },
      { btn: "tabBtnCoaches", panel: "tabContentCoaches" },
      { btn: "tabBtnStationBoard", panel: "tabContentStationBoard" },
      { btn: "tabBtnBerths", panel: "tabContentBerths" },
      { btn: "tabBtnCatering", panel: "tabContentCatering" },
      { btn: "tabBtnDynamics", panel: "tabContentDynamics" }
    ];

    tabs.forEach((t) => {
      const btn = document.getElementById(t.btn);
      btn?.addEventListener("click", () => {
        this.activeTabId = t.btn;
        tabs.forEach((o) => {
          const otherBtn = document.getElementById(o.btn);
          otherBtn?.classList.remove("ui-pill-active");
          otherBtn?.classList.add("ui-pill-inactive");
          document.getElementById(o.panel)?.classList.add("hidden");
        });

        btn.classList.add("ui-pill-active");
        btn.classList.remove("ui-pill-inactive");
        document.getElementById(t.panel)?.classList.remove("hidden");
        t.onShow?.();
      });
    });
  }

  initWeatherControls() {
    const setWeather = (type, activeBtn) => {
      this.trackRenderer.weatherFX.setWeather(type);
      document.querySelectorAll(".weather-btn").forEach((b) => b.classList.remove("active"));
      activeBtn.classList.add("active");
    };

    const btnClear = document.getElementById("weatherBtnClear");
    const btnRain = document.getElementById("weatherBtnRain");
    const btnFog = document.getElementById("weatherBtnFog");
    const btnStorm = document.getElementById("weatherBtnStorm");

    btnClear?.addEventListener("click", () => setWeather("CLEAR", btnClear));
    btnRain?.addEventListener("click", () => setWeather("RAIN", btnRain));
    btnFog?.addEventListener("click", () => setWeather("FOG", btnFog));
    btnStorm?.addEventListener("click", () => setWeather("STORM", btnStorm));
  }

  initSoundboardControls() {
    document.getElementById("btnWhistle")?.addEventListener("click", () => {
      this.announcements.playGuardWhistle();
    });

    document.getElementById("btnBell")?.addEventListener("click", () => {
      this.announcements.playLevelCrossingBell();
    });

    document.getElementById("btnAnnounceHi")?.addEventListener("click", () => {
      const tele = this.physics.getTelemetry();
      this.announcements.speakAnnouncement(
        this.currentTrain.number,
        this.currentTrain.name,
        tele.nextStation,
        tele.nextStationPlatform,
        "hi",
        tele.isStationDwell ? "departure" : "arrival"
      );
    });

    document.getElementById("btnAnnounceEn")?.addEventListener("click", () => {
      const tele = this.physics.getTelemetry();
      this.announcements.speakAnnouncement(
        this.currentTrain.number,
        this.currentTrain.name,
        tele.nextStation,
        tele.nextStationPlatform,
        "en",
        tele.isStationDwell ? "departure" : "arrival"
      );
    });

    document.getElementById("btnEmergencySOS")?.addEventListener("click", () => {
      const incident = this.emergencyAid.triggerEmergencySOS(this.physics);
      showToast({
        title: `RailMadad SOS Broadcasted (${incident.incidentId})`,
        message: `${incident.trainNumber} ${incident.trainName} • GPS ${incident.lat}°N, ${incident.lon}°E • Nearest: ${incident.nearestStation}. Units: ${incident.dispatchedUnits.join(", ")}`,
        variant: "danger",
        durationMs: 7500
      });
    });
  }

  initCopilotUI() {
    const input = document.getElementById("chatInput");
    const sendBtn = document.getElementById("btnSendChat");
    const micBtn = document.getElementById("btnMicInput");
    const speechToggleBtn = document.getElementById("btnSpeechOutputToggle");
    const messages = document.getElementById("chatMessages");

    const appendMessage = (sender, text) => {
      const msgDiv = document.createElement("div");
      msgDiv.className = `flex items-start space-x-2.5 ${sender === "user" ? "justify-end" : ""}`;

      const avatar = sender === "user" ? "👤" : "🚆";
      const bubbleCls =
        sender === "user"
          ? "ui-elevated rounded-tr-none"
          : "ui-card rounded-tl-none";

      const formatted = text.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>").replace(/\n/g, "<br/>");

      msgDiv.innerHTML = `
        ${sender !== "user" ? `<span class="w-7 h-7 rounded-lg ui-pill-active font-bold flex items-center justify-center text-xs flex-shrink-0">${avatar}</span>` : ""}
        <div class="border ui-border rounded-2xl p-3 text-xs max-w-[85%] ${bubbleCls}">
          <p class="font-bold ${sender === "user" ? "text-[#F26419]" : "ui-text"} mb-1">${sender === "user" ? "You" : "RailPulse Conductor"}:</p>
          ${formatted}
        </div>
        ${sender === "user" ? `<span class="w-7 h-7 rounded-lg ui-elevated flex items-center justify-center text-xs flex-shrink-0">${avatar}</span>` : ""}
      `;
      messages.appendChild(msgDiv);
      messages.scrollTop = messages.scrollHeight;
    };

    const handleSend = () => {
      const q = input.value.trim();
      if (!q) return;
      input.value = "";
      appendMessage("user", q);

      setTimeout(() => {
        const reply = this.copilot.ask(q);
        appendMessage("ai", reply);
        this.copilot.speak(reply);
      }, 280);
    };

    sendBtn?.addEventListener("click", handleSend);
    input?.addEventListener("keypress", (e) => {
      if (e.key === "Enter") handleSend();
    });

    micBtn?.addEventListener("click", () => this.copilot.toggleVoiceRecognition());

    this.copilot.onListeningChange = (listening) => {
      if (listening) micBtn?.classList.add("bg-[#E71D36]", "animate-pulse", "text-white");
      else micBtn?.classList.remove("bg-[#E71D36]", "animate-pulse", "text-white");
    };

    this.copilot.onVoiceInput = (text) => {
      input.value = text;
      handleSend();
    };

    speechToggleBtn?.addEventListener("click", () => {
      const enabled = this.copilot.toggleSpeechOutput();
      speechToggleBtn.style.opacity = enabled ? "1.0" : "0.4";
    });

    document.querySelectorAll(".ai-prompt-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        const prompt = chip.textContent.replace(/^[^\w]+/, "").trim();
        input.value = prompt;
        handleSend();
      });
    });
  }

  renderDelayPredictor() {
    const container = document.getElementById("delayPredictorContainer");
    if (!container) return;

    const prediction = this.delayPredictor.predict(this.currentTrain, this.physics);

    container.innerHTML = `
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div class="ui-surface p-4 rounded-xl space-y-3">
          <h4 class="text-xs font-bold ui-text uppercase tracking-wide">Weather & Track Factors</h4>
          <div>
            <label class="text-[11px] ui-muted block mb-1">Atmospheric Condition:</label>
            <select id="weatherSelect" class="w-full ui-input rounded-lg p-2 text-xs">
              ${this.delayPredictor.weatherConditions
                .map((w, idx) => `<option value="${idx}" ${idx === this.delayPredictor.selectedWeatherIndex ? "selected" : ""}>${w.name}</option>`)
                .join("")}
            </select>
          </div>
          <div>
            <div class="flex justify-between text-[11px] ui-muted mb-1">
              <span>Section Congestion:</span>
              <span id="congestionLabel" class="ui-text font-mono font-bold">${this.delayPredictor.corridorCongestionPct}%</span>
            </div>
            <input id="congestionSlider" type="range" min="30" max="140" value="${this.delayPredictor.corridorCongestionPct}" class="w-full accent-[#F26419] cursor-pointer h-1.5 rounded-lg" />
          </div>
        </div>

        <div class="md:col-span-2 ui-surface p-4 rounded-xl space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b ui-border pb-3">
            <div>
              <span class="text-xs font-bold ui-text">Projected Terminal Delay</span>
              <div class="text-2xl font-black font-mono text-[#F26419] mt-0.5">${prediction.etaDriftString}</div>
            </div>
            <span class="badge-pill" style="background-color: ${prediction.badgeColor}22; color: ${prediction.badgeColor}; border: 1px solid ${prediction.badgeColor}44;">
              ${prediction.riskLevel}
            </span>
          </div>

          <div class="grid grid-cols-3 gap-3 text-center text-xs">
            <div class="p-2.5 rounded-lg ui-card">
              <span class="ui-muted block text-[10px]">Recovery Chance</span>
              <span class="font-bold font-mono text-[#2EC4B6] text-base">${prediction.recoveryProbabilityPct}%</span>
            </div>
            <div class="p-2.5 rounded-lg ui-card">
              <span class="ui-muted block text-[10px]">Timetable Slack</span>
              <span class="font-bold font-mono ui-text text-base">${prediction.scheduleSlackMins} mins</span>
            </div>
            <div class="p-2.5 rounded-lg ui-card">
              <span class="ui-muted block text-[10px]">Active Delay</span>
              <span class="font-bold font-mono text-[#F6AE2D] text-base">${prediction.currentDelayMinutes} mins</span>
            </div>
          </div>

          <div class="p-3 rounded-lg ui-card text-xs ui-text">
            ${prediction.aiAnalysisSummary}
          </div>
        </div>
      </div>
    `;

    container.querySelector("#weatherSelect")?.addEventListener("change", (e) => {
      this.delayPredictor.setWeather(parseInt(e.target.value, 10));
      this.renderDelayPredictor();
    });

    container.querySelector("#congestionSlider")?.addEventListener("input", (e) => {
      this.delayPredictor.setCongestion(parseInt(e.target.value, 10));
      this.renderDelayPredictor();
    });
  }

  renderCrowdPredictor() {
    const container = document.getElementById("crowdPredictorContainer");
    if (!container) return;

    const tele = this.physics.getTelemetry();
    const nextStation = tele.gps.nextStation;
    const crowd = this.crowdPredictor.predictPlatformCrowd(nextStation, this.currentTrain);
    const coaches = this.crowdPredictor.generateCoachHeatmap(this.currentTrain.rakeComposition);

    container.innerHTML = `
      <div class="space-y-4">
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div class="ui-surface p-4 rounded-xl space-y-2">
            <span class="text-xs ui-muted uppercase font-semibold">Upcoming Station</span>
            <h4 class="text-base font-bold ui-text">${crowd.stationName} (PF ${crowd.platform})</h4>
            <div class="flex items-center space-x-2 pt-1">
              <span class="badge-pill" style="background-color: ${crowd.badgeColor}22; color: ${crowd.badgeColor}; border: 1px solid ${crowd.badgeColor}44;">
                ${crowd.crowdLabel} (${crowd.crowdScore}%)
              </span>
            </div>
          </div>

          <div class="ui-surface p-4 rounded-xl space-y-1 text-xs">
            <span class="ui-muted uppercase font-semibold block text-[10px]">Staircase & Escalator Flow</span>
            <div class="text-[#2EC4B6] font-semibold">${crowd.fobCongestion}</div>
            <div class="ui-text pt-1">${crowd.recommendedBoardingTime}</div>
          </div>

          <div class="ui-surface p-4 rounded-xl space-y-2 text-xs">
            <span class="ui-muted uppercase font-semibold block text-[10px]">Platform Zone Density</span>
            ${crowd.zones
              .map(
                (z) => `
              <div class="flex justify-between items-center text-[11px]">
                <span class="ui-muted">${z.zone}</span>
                <span class="font-mono ui-text font-bold">${z.density}% (${z.label})</span>
              </div>
            `
              )
              .join("")}
          </div>
        </div>

        <div class="ui-surface p-4 rounded-xl">
          <h4 class="text-xs font-bold ui-text uppercase tracking-wide mb-3">Coach Boarding Rush Heatmap</h4>
          <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
            ${coaches
              .map(
                (c) => `
              <div class="p-2.5 rounded-lg ui-card space-y-1.5">
                <div class="flex justify-between items-center text-xs">
                  <span class="font-bold ui-text">${c.code}</span>
                  <span class="font-mono text-[10px]" style="color: ${c.color};">${c.rushPercent}%</span>
                </div>
                <div class="w-full h-1.5 ui-surface rounded-full overflow-hidden">
                  <div class="h-full" style="width: ${c.rushPercent}%; background-color: ${c.color};"></div>
                </div>
                <div class="text-[9px] ui-muted truncate">${c.advice}</div>
              </div>
            `
              )
              .join("")}
          </div>
        </div>
      </div>
    `;
  }

  renderOfflineTriangulator() {
    const container = document.getElementById("offlineTriangulatorContainer");
    if (!container) return;

    this.triangulator.update(this.physics);
    const status = this.triangulator.getStatus();

    container.innerHTML = `
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div class="ui-surface p-4 rounded-xl space-y-3">
          <div class="flex items-center justify-between">
            <h4 class="text-xs font-bold ui-text uppercase tracking-wide">Cell-Tower Signal (Offline)</h4>
            <button 
              id="btnToggleOffline" 
              class="px-2.5 py-1 rounded-lg text-xs font-bold transition ${status.isOfflineMode ? "bg-[#F6AE2D]/20 text-[#F6AE2D] border border-[#F6AE2D]/40" : "ui-pill-inactive"}">
              ${status.isOfflineMode ? "📡 OFFLINE: ON" : "🌐 GPS: ONLINE"}
            </button>
          </div>

          <div class="p-3 rounded-lg ui-card space-y-2 text-xs">
            <div class="flex justify-between">
              <span class="ui-muted">Carrier / BTS:</span>
              <span class="font-mono ui-text font-bold">${status.networkName}</span>
            </div>
            <div class="flex justify-between">
              <span class="ui-muted">Tower ID:</span>
              <span class="font-mono ui-muted">${status.towerId}</span>
            </div>
            <div class="flex justify-between items-center">
              <span class="ui-muted">Signal Strength:</span>
              <span class="font-mono text-[#2EC4B6] font-bold">${status.signalDbm} dBm (${"📶".repeat(status.bars)})</span>
            </div>
          </div>
          <p class="text-[10px] ui-dim">Tracks train progress inside steel coaches using GSM Cell ID & schedule extrapolation.</p>
        </div>

        <div class="md:col-span-2 ui-surface p-4 rounded-xl space-y-3">
          <div class="flex items-center justify-between">
            <h4 class="text-xs font-bold ui-text uppercase tracking-wide">⏰ Smart Geofence Wake-Up Alarm</h4>
            <span class="badge-pill ${status.alarmActive ? "bg-[#2EC4B6]/15 text-[#2EC4B6] border border-[#2EC4B6]/40" : "ui-elevated"}">
              ${status.alarmActive ? "ACTIVE ALARM" : "OFF"}
            </span>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label class="text-[11px] ui-muted block mb-1">Target Station:</label>
              <select id="alarmStationSelect" class="w-full ui-input rounded-lg p-2 text-xs">
                ${this.currentTrain.stations
                  .map((st) => `<option value="${st.name}" ${st.name === status.targetStation ? "selected" : ""}>${st.name} (${st.code})</option>`)
                  .join("")}
              </select>
            </div>
            <div>
              <label class="text-[11px] ui-muted block mb-1">Lead Alert Time:</label>
              <select id="alarmTimeSelect" class="w-full ui-input rounded-lg p-2 text-xs">
                <option value="10">10 Minutes Before Station</option>
                <option value="15" selected>15 Minutes Before Station</option>
                <option value="25">25 Minutes Before Station</option>
              </select>
            </div>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div class="text-xs ui-muted">
              ${status.alarmActive ? `Alarm active for <strong class="ui-text">${status.targetStation}</strong> (${status.alarmLeadMinutes}m ahead)` : "Set a geofence alarm so you never sleep past your stop."}
            </div>
            <button 
              id="btnSetAlarm" 
              class="px-4 py-2 rounded-xl bg-[#F26419] hover:bg-[#D95511] text-white text-xs font-bold shadow-md transition">
              ${status.alarmActive ? "CANCEL ALARM" : "🔔 SET WAKE-UP ALARM"}
            </button>
          </div>
        </div>
      </div>
    `;

    container.querySelector("#btnToggleOffline")?.addEventListener("click", () => {
      const offline = this.triangulator.toggleOfflineMode();
      const banner = document.getElementById("offlineIndicatorBanner");
      if (banner) banner.classList.toggle("hidden", !offline && navigator.onLine);
      this.renderOfflineTriangulator();
    });

    container.querySelector("#btnSetAlarm")?.addEventListener("click", () => {
      if (status.alarmActive) {
        this.triangulator.cancelAlarm();
        showToast({ title: "Wake-Up Alarm Cancelled", variant: "info" });
      } else {
        const st = container.querySelector("#alarmStationSelect")?.value;
        const mins = parseInt(container.querySelector("#alarmTimeSelect")?.value || "15", 10);
        this.triangulator.setAlarm(st, mins);
        showToast({
          title: `Wake-Up Alarm Armed`,
          message: `Alert scheduled ${mins} minutes before arrival at ${st}.`,
          variant: "success"
        });
      }
      this.renderOfflineTriangulator();
    });
  }

  initHeaderControls() {
    const themeBtn = document.getElementById("btnThemeToggle");
    const themeIcon = document.getElementById("themeIcon");
    const themeLabel = document.getElementById("themeLabel");

    themeBtn?.addEventListener("click", () => {
      this.isNightMode = !this.isNightMode;
      document.documentElement.setAttribute("data-theme", this.isNightMode ? "dark" : "light");
      this.trackRenderer.setTheme(this.isNightMode);
      this.cabView.setTheme(this.isNightMode);
      this.platformView.setTheme(this.isNightMode);

      if (themeIcon) themeIcon.textContent = this.isNightMode ? "🌙" : "☀️";
      if (themeLabel) themeLabel.textContent = this.isNightMode ? "Indigo" : "Vanilla";
    });

    const speedBtn = document.getElementById("btnSimSpeed");
    speedBtn?.addEventListener("click", () => {
      if (this.simSpeed === 1) this.simSpeed = 2;
      else if (this.simSpeed === 2) this.simSpeed = 5;
      else if (this.simSpeed === 5) this.simSpeed = 10;
      else this.simSpeed = 1;

      this.physics.setTimeScale(this.simSpeed);
      speedBtn.textContent = `${this.simSpeed}x`;
    });

    const audioBtn = document.getElementById("btnAudioToggle");
    audioBtn?.addEventListener("click", () => {
      this.sound.ensureContext();
      const muted = this.sound.toggleMute();
      audioBtn.textContent = muted ? "🔇" : "🔊";
      audioBtn.style.opacity = muted ? "0.5" : "1.0";
    });
  }

  initKeyboardShortcuts() {
    window.addEventListener("keydown", (e) => {
      if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;
      if (e.code === "Space") {
        e.preventDefault();
        this.sound.playHorn();
      } else if (e.key === "w" || e.key === "W") {
        this.physics.setThrottle(Math.min(1.0, this.physics.throttle + 0.1));
      } else if (e.key === "s" || e.key === "S") {
        this.physics.applyEmergencyBrake();
      } else if (e.key === "c" || e.key === "C") {
        document.getElementById("quickCamBtn")?.click();
      } else if (e.key === "m" || e.key === "M") {
        document.getElementById("btnAudioToggle")?.click();
      }
    });
  }

  loop(currentTime) {
    const dt = Math.min(0.1, (currentTime - this.lastTime) / 1000);
    this.lastTime = currentTime;

    this.physics.update(dt);

    const tele = this.physics.getTelemetry();
    const watermark = document.getElementById("watermarkSpeed");
    if (watermark) watermark.textContent = tele.speedKmh;

    if (this.activeCamera === "aerial") {
      this.trackRenderer.render();
    } else if (this.activeCamera === "cab") {
      this.cabView.render();
    } else if (this.activeCamera === "platform") {
      this.platformView.render();
    }

    this.telemetryHUD.render(tele, this.currentTrain);

    // Update dynamics panels at ~4Hz when active, and always accumulate energy
    if (currentTime - this.lastSlowTabUpdate >= 250 || this.activeTabId === "tabBtnDynamics") {
      this.lastSlowTabUpdate = currentTime;
      this.advancedTelemetry.render(tele, this.currentTrain);
      this.trackTopology.render(tele, this.currentTrain);
    }

    if (Math.random() < 0.04) {
      this.triangulator.update(this.physics);
    }

    requestAnimationFrame((t) => this.loop(t));
  }
}

function registerServiceWorker() {
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker
        .register("./sw.js")
        .then((reg) => console.log("[RailPulse] PWA ServiceWorker active with scope:", reg.scope))
        .catch((err) => console.warn("[RailPulse] ServiceWorker fallback:", err));
    });
  }

  window.addEventListener("offline", () => {
    document.getElementById("offlineIndicatorBanner")?.classList.remove("hidden");
  });
  window.addEventListener("online", () => {
    document.getElementById("offlineIndicatorBanner")?.classList.add("hidden");
  });
}

window.addEventListener("DOMContentLoaded", () => {
  registerServiceWorker();
  const app = new RailPulseApp();
  app.init();
  window.railPulseApp = app;

  const unlockAudio = () => {
    app.sound?.ensureContext();
    window.removeEventListener("click", unlockAudio);
    window.removeEventListener("keydown", unlockAudio);
    window.removeEventListener("touchstart", unlockAudio);
  };
  window.addEventListener("click", unlockAudio, { passive: true });
  window.addEventListener("keydown", unlockAudio, { passive: true });
  window.addEventListener("touchstart", unlockAudio, { passive: true });
});
