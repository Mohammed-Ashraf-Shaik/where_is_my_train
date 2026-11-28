/**
 * RailPulse - Reactive Event Bus & Non-Blocking Transit Toast Manager
 * Decouples subsystem state synchronization and replaces blocking browser alert() calls
 */

export class AppStore {
  constructor(initialState = {}) {
    this.state = {
      theme: "dark", // "dark" (Midnight Indigo) | "light" (Cream Vanilla)
      activeCamera: "aerial",
      activeTab: "tabBtnCopilot",
      simSpeed: 1,
      weather: "CLEAR",
      isMuted: false,
      ...initialState
    };
    this.listeners = new Map();
  }

  on(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event).add(callback);
    return () => this.listeners.get(event)?.delete(callback);
  }

  emit(event, payload) {
    this.listeners.get(event)?.forEach((cb) => {
      try {
        cb(payload, this.state);
      } catch (err) {
        console.error(`[AppStore] Error in listener for "${event}":`, err);
      }
    });
  }

  setState(patch) {
    Object.assign(this.state, patch);
    this.emit("state:change", this.state);
  }
}

/**
 * Displays non-blocking editorial transit toast notifications
 */
export function showToast({ title, message = "", variant = "info", durationMs = 4500 }) {
  let stack = document.getElementById("railToastStack");
  if (!stack) {
    stack = document.createElement("div");
    stack.id = "railToastStack";
    stack.className = "fixed top-20 right-4 z-[60] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] pointer-events-none";
    document.body.appendChild(stack);
  }

  const palette = {
    info: {
      border: "border-[#6AD5FF]/40",
      accent: "bg-[#6AD5FF]",
      icon: "🚆",
      badge: "INFO"
    },
    success: {
      border: "border-[#2EC4B6]/50",
      accent: "bg-[#2EC4B6]",
      icon: "✓",
      badge: "CONFIRMED"
    },
    warning: {
      border: "border-[#F6AE2D]/50",
      accent: "bg-[#F6AE2D]",
      icon: "⚡",
      badge: "ADVISORY"
    },
    danger: {
      border: "border-[#E71D36]/70",
      accent: "bg-[#E71D36]",
      icon: "🚨",
      badge: "SOS ALERT"
    }
  }[variant] || {
    border: "border-[#F26419]/40",
    accent: "bg-[#F26419]",
    icon: "🚆",
    badge: "NOTICE"
  };

  const toast = document.createElement("div");
  toast.className = `pointer-events-auto ui-card border ${palette.border} rounded-xl p-3.5 shadow-2xl transform transition-all duration-300 translate-x-4 opacity-0`;
  toast.innerHTML = `
    <div class="flex items-start gap-2.5">
      <div class="w-7 h-7 rounded-lg ${palette.accent} text-[#181A2D] flex items-center justify-center font-black text-xs flex-shrink-0 mt-0.5">
        ${palette.icon}
      </div>
      <div class="flex-1 min-w-0">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-extrabold tracking-wide uppercase ui-text">${title}</span>
          <button class="toast-close-btn ui-muted hover:ui-text text-xs px-1 font-bold leading-none">✕</button>
        </div>
        ${message ? `<p class="text-[11px] ui-muted mt-1 leading-relaxed whitespace-pre-line">${message}</p>` : ""}
      </div>
    </div>
  `;

  stack.appendChild(toast);
  requestAnimationFrame(() => {
    toast.classList.remove("translate-x-4", "opacity-0");
  });

  const dismiss = () => {
    toast.classList.add("translate-x-4", "opacity-0");
    setTimeout(() => toast.remove(), 250);
  };

  toast.querySelector(".toast-close-btn")?.addEventListener("click", dismiss);
  if (durationMs > 0) {
    setTimeout(dismiss, durationMs);
  }
}
