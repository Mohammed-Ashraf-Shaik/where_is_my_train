/**
 * RailPulse - Voice & Route Intelligence Travel Concierge
 * Context-aware natural language queries with Web Speech Recognition & Non-blocking alerts
 */

import { showToast } from "../core/appStore.js";

export class RailGeminiCopilot {
  constructor(soundEngine) {
    this.sound = soundEngine;
    this.physics = null;
    this.train = null;
    this.isListening = false;
    this.speechEnabled = true;
    this.recognition = null;
    this.synth = window.speechSynthesis || null;

    this.initSpeechRecognition();
  }

  setContext(physics, train) {
    this.physics = physics;
    this.train = train;
  }

  initSpeechRecognition() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      this.recognition = new SpeechRecognition();
      this.recognition.continuous = false;
      this.recognition.interimResults = false;
      this.recognition.lang = "en-IN";

      this.recognition.onstart = () => {
        this.isListening = true;
        this.onListeningChange?.(true);
      };

      this.recognition.onend = () => {
        this.isListening = false;
        this.onListeningChange?.(false);
      };

      this.recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        this.onVoiceInput?.(transcript);
      };

      this.recognition.onerror = (err) => {
        console.warn("Speech recognition warning:", err);
        this.isListening = false;
        this.onListeningChange?.(false);
      };
    }
  }

  toggleVoiceRecognition() {
    if (!this.recognition) {
      showToast({
        title: "Voice Input Unavailable",
        message: "Speech recognition requires Google Chrome or Edge with microphone permissions.",
        variant: "warning"
      });
      return;
    }

    if (this.isListening) {
      this.recognition.stop();
    } else {
      try {
        this.recognition.start();
      } catch (e) {
        console.warn("Error starting speech recognition:", e);
      }
    }
  }

  toggleSpeechOutput() {
    this.speechEnabled = !this.speechEnabled;
    if (!this.speechEnabled && this.synth) {
      this.synth.cancel();
    }
    return this.speechEnabled;
  }

  speak(text) {
    if (!this.speechEnabled || !this.synth || this.sound?.isMuted) return;
    this.synth.cancel();

    const cleanText = text
      .replace(/[*_#`~[\]]/g, "")
      .replace(/([\u2700-\u27BF]|[\uE000-\uF8FF]|\uD83C[\uDC00-\uDFFF]|\uD83D[\uDC00-\uDFFF]|[\u2011-\u26FF]|\uD83E[\uDD10-\uDDFF])/g, "");

    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.rate = 1.0;
    utterance.pitch = 1.04;
    utterance.lang = "en-IN";
    this.synth.speak(utterance);
  }

  ask(question) {
    const q = question.toLowerCase().trim();
    const tele = this.physics ? this.physics.getTelemetry() : null;
    const train = this.train;
    if (!tele || !train) return "Initializing onboard telemetry...";

    if (q.includes("where") || q.includes("location") || q.includes("status") || q.includes("now") || q.includes("next") || q.includes("arrive") || q.includes("eta")) {
      if (tele.isStationDwell) {
        return `🚆 **${train.name} (${train.number})** is currently halted at **${tele.nextStation} (Platform ${tele.nextStationPlatform})**. Departure in **${tele.dwellSecondsLeft} seconds**.`;
      }
      return `🚆 **${train.name} (${train.number})** is currently cruising between **${tele.currentStation}** and **${tele.nextStation}** at **${tele.speedKmh} km/h**.\n📍 Distance to ${tele.nextStation}: **${tele.remainingKmToNext} km** (ETA **${tele.etaMinutes} mins** on **Platform ${tele.nextStationPlatform}**). GPS: ${tele.gps.lat}°N, ${tele.gps.lon}°E.`;
    }

    if (q.includes("speed") || q.includes("fast") || q.includes("velocity")) {
      return `⚡ Current velocity is **${tele.speedKmh} km/h** with **${tele.throttlePct}% throttle**. Maximum permitted line speed on this sector is **${tele.maxSpeedKmh} km/h**.`;
    }

    if (q.includes("platform") || q.includes("side") || q.includes("door")) {
      const nextSt = tele.gps.nextStation;
      const side = nextSt.platform % 2 === 0 ? "LEFT" : "RIGHT";
      return `🚉 Approaching **${nextSt.name} (Platform ${nextSt.platform})**.\n🚪 Doors are expected to open on the **${side} side** relative to direction of travel.\n✨ Amenities: ${nextSt.amenities?.join(", ") || "Water booths, FOB Stairs, Waiting lounge"}.`;
    }

    if (q.includes("delay") || q.includes("late") || q.includes("time") || q.includes("punctual")) {
      return `⏱️ **Delay Analysis:** Current delay is **${train.delayMinutes} minutes** (${train.delayStatus}).\n📈 **Recovery Forecast:** High punctuality recovery chance due to built-in schedule slack before ${train.destination}.`;
    }

    if (q.includes("food") || q.includes("pantry") || q.includes("meal") || q.includes("dinner") || q.includes("lunch") || q.includes("tea")) {
      const pantry = train.pantryAvailable ? "Yes, onboard pantry & hot catering service is active." : "No onboard pantry; order via IRCTC e-Catering tab.";
      return `🍱 **Catering & Meals:** ${pantry} Next seat delivery window is **${tele.nextStation}**. Cleanliness rating: **${train.cleanlinessRating}/5.0**.`;
    }

    if (q.includes("coach") || q.includes("seat") || q.includes("berth") || q.includes("position")) {
      const coaches = train.rakeComposition.map((c) => `[${c.code}: ${c.class}]`).join(" ➔ ");
      return `🚃 **Rake Formation (Engine to Rear):**\n${coaches}\n📍 Use the **Coach Locator & PNR** tab to measure exact walking distance from Foot Overbridges.`;
    }

    if (q.includes("help") || q.includes("emergency") || q.includes("rpf") || q.includes("police") || q.includes("lost")) {
      return `🚨 **Railway Helplines:**\n- All-India Integrated Railway Helpline: **139**\n- RPF Security Helpline: **182**\n- RailMadad Portal: *railmadad.indianrailways.gov.in*\n🛡️ Active **Kavach TCAS** automatic protection is online.`;
    }

    return `🚆 You are aboard **${train.name} (${train.number})** bound for **${train.destination}** (currently **${tele.speedKmh} km/h**, ${tele.traveledKm}/${tele.totalRouteKm} km).\nAsk about live location, platform opening side, coach positions, delay outlook, or station catering!`;
  }
}
