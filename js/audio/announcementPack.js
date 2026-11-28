/**
 * RailPulse - Multilingual Station Announcement & Soundboard FX
 * Synthesizes Hindi/English railway station announcer alerts, guard whistles & crossing bells
 * Includes reliable async SpeechSynthesis voice loading and live visual PA subtitle callbacks
 */

import { showToast } from "../core/appStore.js";

export class StationAnnouncementPack {
  constructor(soundEngine) {
    this.sound = soundEngine;
    this.voices = [];

    if ("speechSynthesis" in window) {
      this.voices = window.speechSynthesis.getVoices();
      window.speechSynthesis.addEventListener?.("voiceschanged", () => {
        this.voices = window.speechSynthesis.getVoices();
      });
    }
  }

  playGuardWhistle() {
    this.sound.ensureContext();
    if (!this.sound.ctx || this.sound.isMuted) return;

    const ctx = this.sound.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(2450, now);
    osc.frequency.linearRampToValueAtTime(2560, now + 0.38);
    osc.frequency.linearRampToValueAtTime(2360, now + 0.78);

    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);

    osc.connect(gain);
    gain.connect(this.sound.masterGain);

    osc.start(now);
    osc.stop(now + 0.9);
  }

  playLevelCrossingBell() {
    this.sound.ensureContext();
    if (!this.sound.ctx || this.sound.isMuted) return;

    const ctx = this.sound.ctx;
    const now = ctx.currentTime;
    const bellCount = 6;

    for (let i = 0; i < bellCount; i++) {
      const strikeTime = now + i * 0.28;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(1050, strikeTime);

      gain.gain.setValueAtTime(0, strikeTime);
      gain.gain.linearRampToValueAtTime(0.2, strikeTime + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, strikeTime + 0.26);

      osc.connect(gain);
      gain.connect(this.sound.masterGain);

      osc.start(strikeTime);
      osc.stop(strikeTime + 0.28);
    }
  }

  speakAnnouncement(trainNumber, trainName, stationName, platform, language = "en", type = "arrival") {
    this.sound.playStationChime();

    const spacedNumber = String(trainNumber).split("").join(" ");
    let text = "";
    let langCode = "en-IN";

    if (language === "hi") {
      langCode = "hi-IN";
      if (type === "departure") {
        text = `यात्रीगण कृपया ध्यान दें। गाड़ी संख्या ${spacedNumber}, ${trainName}, ${stationName} के प्लेटफार्म क्रमांक ${platform} से प्रस्थान करने के लिए तैयार है।`;
      } else {
        text = `यात्रीगण कृपया ध्यान दें। गाड़ी संख्या ${spacedNumber}, ${trainName}, ${stationName} के प्लेटफार्म क्रमांक ${platform} पर आ रही है।`;
      }
    } else {
      langCode = "en-IN";
      if (type === "departure") {
        text = `May I have your attention please. Train number ${spacedNumber}, ${trainName}, is ready for departure from ${stationName}, Platform Number ${platform}.`;
      } else {
        text = `May I have your attention please. Train number ${spacedNumber}, ${trainName}, arriving shortly at ${stationName}, Platform Number ${platform}.`;
      }
    }

    showToast({
      title: language === "hi" ? `PA घोषणा • PF ${platform}` : `Station PA • Platform ${platform}`,
      message: text,
      variant: "info",
      durationMs: 5500
    });

    setTimeout(() => {
      if (!("speechSynthesis" in window) || this.sound.isMuted) return;
      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 0.9;
      utterance.pitch = 1.02;
      utterance.lang = langCode;

      const availableVoices = this.voices.length ? this.voices : window.speechSynthesis.getVoices();
      const matchedVoice =
        availableVoices.find((v) => v.lang === langCode) ||
        availableVoices.find((v) => v.lang.startsWith(langCode.slice(0, 2))) ||
        availableVoices.find((v) => v.name.includes("India"));
      if (matchedVoice) {
        utterance.voice = matchedVoice;
      }

      window.speechSynthesis.speak(utterance);
    }, 950);
  }
}
