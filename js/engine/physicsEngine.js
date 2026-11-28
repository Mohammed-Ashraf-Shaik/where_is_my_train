/**
 * RailPulse - Physics & Signal Simulation Engine
 * Real-world train kinematics, sweep-tested station arrival, block signaling & GPS interpolation
 */

export class TrainPhysicsEngine {
  constructor(trainData, soundEngine) {
    this.train = trainData;
    this.sound = soundEngine;
    this.listeners = [];
    this.onStationEvent = null;

    // Initialize simulation state cleanly
    this.timeScale = 1;
    this.throttle = 0.85; // 0.0 to 1.0
    this.emergencyBrake = false;
    this.setTrain(trainData, 0.08);
  }

  setTrain(trainData, initialProgress = 0.08) {
    this.train = trainData;
    this.totalRouteKm = trainData.stations[trainData.stations.length - 1].distanceKm || 750;
    this.progress = Math.max(0.01, Math.min(0.95, initialProgress));
    this.traveledKm = this.progress * this.totalRouteKm;

    this.maxSpeedKmh = trainData.maxSpeed || 160;
    this.speedKmh = trainData.currentSpeed || Math.round((trainData.cruisingSpeed || 120) * 0.85);
    this.throttle = Math.min(1.0, (trainData.cruisingSpeed || 120) / this.maxSpeedKmh);
    this.targetSpeedKmh = this.throttle * this.maxSpeedKmh;
    this.emergencyBrake = false;
    this.isBraking = false;

    this.isStationDwell = false;
    this.dwellTimerSec = 0;
    this.dwellTotalSec = 10;
    this.currentStationIndex = this.computeStationIndexForKm(this.traveledKm);

    this.currentSignal = "GREEN";
    this.distanceToSignalM = 1450;
    this.notify();
  }

  computeStationIndexForKm(km) {
    const stations = this.train.stations;
    let idx = 0;
    for (let i = 0; i < stations.length; i++) {
      if (km >= stations[i].distanceKm) {
        idx = i;
      }
    }
    return idx;
  }

  jumpToStation(stationIndex) {
    const stations = this.train.stations;
    if (!stations || stationIndex < 0 || stationIndex >= stations.length) return;
    const st = stations[stationIndex];
    // Position just 2.2 km ahead of target stop (unless source) so user watches arrival, or at source
    const jumpKm = stationIndex === 0 ? 0.5 : Math.max(0, st.distanceKm - 1.8);
    this.traveledKm = jumpKm;
    this.progress = this.traveledKm / this.totalRouteKm;
    this.currentStationIndex = Math.max(0, stationIndex - 1);
    this.isStationDwell = false;
    this.emergencyBrake = false;
    this.speedKmh = stationIndex === 0 ? 25 : 75;
    this.notify();
  }

  onUpdate(callback) {
    this.listeners.push(callback);
  }

  notify() {
    const telemetry = this.getTelemetry();
    this.listeners.forEach((cb) => cb(telemetry));
  }

  setThrottle(val) {
    this.throttle = Math.max(0, Math.min(1, val));
    if (this.emergencyBrake && this.throttle > 0.05) {
      this.emergencyBrake = false;
    }
    if (!this.isStationDwell && !this.emergencyBrake) {
      this.targetSpeedKmh = this.throttle * this.maxSpeedKmh;
    }
  }

  applyEmergencyBrake() {
    this.emergencyBrake = !this.emergencyBrake;
    if (this.emergencyBrake) {
      this.targetSpeedKmh = 0;
      this.isBraking = true;
      this.sound?.playBrakeHiss();
    } else {
      this.targetSpeedKmh = this.throttle * this.maxSpeedKmh;
    }
  }

  setTimeScale(scale) {
    this.timeScale = scale;
  }

  update(dtSec) {
    const effectiveDt = dtSec * this.timeScale;
    const stations = this.train.stations;

    // 1. Handle Platform Dwell Halt Countdown
    if (this.isStationDwell) {
      this.speedKmh = 0;
      this.targetSpeedKmh = 0;
      this.isBraking = false;
      this.dwellTimerSec -= effectiveDt;

      if (this.dwellTimerSec <= 0) {
        this.isStationDwell = false;
        // If at final destination, wrap back to origin gracefully
        if (this.currentStationIndex >= stations.length - 1) {
          this.traveledKm = 0.2;
          this.currentStationIndex = 0;
        } else {
          this.traveledKm = Math.min(this.totalRouteKm - 0.1, this.traveledKm + 0.35);
        }
        this.progress = this.traveledKm / this.totalRouteKm;
        this.targetSpeedKmh = this.throttle * this.maxSpeedKmh;
        this.currentSignal = "GREEN";
        this.sound?.playHorn();
        const departedSt = stations[this.currentStationIndex];
        this.onStationEvent?.({ type: "DEPARTED", station: departedSt });
      }
      this.sound?.updateSpeed(0);
      this.notify();
      return;
    }

    // 2. Compute Effective Target Speed (combining throttle, signal, and station approach)
    let desiredSpeed = this.emergencyBrake ? 0 : this.throttle * this.maxSpeedKmh;
    const nextStopIdx = Math.min(stations.length - 1, this.currentStationIndex + 1);
    const nextStop = stations[nextStopIdx];
    const distToNext = nextStop.distanceKm - this.traveledKm;

    if (!this.emergencyBrake && distToNext > 0 && distToNext <= 8.0 && nextStopIdx > this.currentStationIndex) {
      const approachCap = Math.max(18, (distToNext / 8.0) * 115);
      desiredSpeed = Math.min(desiredSpeed, approachCap);
    }
    this.targetSpeedKmh = desiredSpeed;

    // 3. Speed Kinematics (Smooth Acceleration & Braking)
    const accelRate = 20 * effectiveDt;
    const decelRate = 32 * effectiveDt;

    if (this.emergencyBrake) {
      this.speedKmh = Math.max(0, this.speedKmh - decelRate * 2.2);
    } else if (this.speedKmh < this.targetSpeedKmh) {
      this.speedKmh = Math.min(this.targetSpeedKmh, this.speedKmh + accelRate);
    } else if (this.speedKmh > this.targetSpeedKmh) {
      this.speedKmh = Math.max(this.targetSpeedKmh, this.speedKmh - decelRate);
    }

    // True braking flag: active brake OR decelerating meaningfully toward slower target
    this.isBraking = this.emergencyBrake || this.speedKmh > this.targetSpeedKmh + 0.8;

    // 4. Advance Distance Along Corridor
    const prevKm = this.traveledKm;
    const distanceDeltaKm = (this.speedKmh / 3600) * effectiveDt * 12;
    let nextKm = prevKm + distanceDeltaKm;

    // 5. Sweep-test Station Arrival (Guaranteed stop even at 10x timeScale)
    if (
      nextStopIdx > this.currentStationIndex &&
      ((prevKm < nextStop.distanceKm && nextKm >= nextStop.distanceKm) ||
        Math.abs(nextStop.distanceKm - nextKm) <= 0.15)
    ) {
      this.traveledKm = nextStop.distanceKm;
      this.progress = this.traveledKm / this.totalRouteKm;
      this.speedKmh = 0;
      this.isStationDwell = true;
      this.dwellTimerSec = this.dwellTotalSec;
      this.currentStationIndex = nextStopIdx;
      this.currentSignal = "RED";
      this.distanceToSignalM = 0;
      this.sound?.updateSpeed(0);
      this.sound?.playStationChime();
      this.sound?.playBrakeHiss();
      this.onStationEvent?.({ type: "ARRIVED", station: nextStop });
      this.notify();
      return;
    }

    // Wrap safeguard
    if (nextKm >= this.totalRouteKm) {
      nextKm = 0.2;
      this.currentStationIndex = 0;
    }

    this.traveledKm = nextKm;
    this.progress = this.traveledKm / this.totalRouteKm;

    // 6. Update Block Signaling
    this.updateSignaling(distToNext);

    // 7. Feed Speed to Audio Synthesizer
    this.sound?.updateSpeed(this.speedKmh);

    this.notify();
  }

  updateSignaling(distToNextKm = 99) {
    if (this.isStationDwell) {
      this.currentSignal = "RED";
      this.distanceToSignalM = 0;
      return;
    }

    if (distToNextKm > 0 && distToNextKm < 1.5) {
      this.currentSignal = "YELLOW";
      this.distanceToSignalM = Math.max(40, Math.round(distToNextKm * 1000));
      return;
    }
    if (distToNextKm > 0 && distToNextKm < 3.5) {
      this.currentSignal = "DOUBLE_YELLOW";
      this.distanceToSignalM = Math.round(distToNextKm * 1000);
      return;
    }

    // Automated 2km signaling blocks along mainline
    const blockLengthM = 2000;
    const currentMeter = (this.traveledKm * 1000) % blockLengthM;
    this.distanceToSignalM = Math.floor(blockLengthM - currentMeter);

    if (this.distanceToSignalM < 280) {
      this.currentSignal = "DOUBLE_YELLOW";
    } else if (this.distanceToSignalM < 650) {
      this.currentSignal = "YELLOW";
    } else {
      this.currentSignal = "GREEN";
    }
  }

  getCurrentGPS() {
    const stations = this.train.stations;
    let prev = stations[0];
    let next = stations[stations.length - 1];

    for (let i = 0; i < stations.length - 1; i++) {
      if (this.traveledKm >= stations[i].distanceKm && this.traveledKm <= stations[i + 1].distanceKm) {
        prev = stations[i];
        next = stations[i + 1];
        break;
      }
    }

    const segLength = next.distanceKm - prev.distanceKm || 1;
    const segT = Math.max(0, Math.min(1, (this.traveledKm - prev.distanceKm) / segLength));

    const lat = prev.lat + (next.lat - prev.lat) * segT;
    const lon = prev.lon + (next.lon - prev.lon) * segT;
    const elevation = Math.round(prev.elevationM + (next.elevationM - prev.elevationM) * segT);
    const gradient = (((next.elevationM - prev.elevationM) / (segLength * 1000)) * 100).toFixed(2);

    return {
      lat: lat.toFixed(5),
      lon: lon.toFixed(5),
      elevation,
      gradient,
      prevStation: prev,
      nextStation: next
    };
  }

  getTelemetry() {
    const gps = this.getCurrentGPS();
    const stations = this.train.stations;
    const targetStation = this.isStationDwell
      ? stations[this.currentStationIndex]
      : gps.nextStation;
    const remainingKm = this.isStationDwell ? 0 : Math.max(0, targetStation.distanceKm - this.traveledKm);
    const etaMinutes = this.isStationDwell
      ? 0
      : this.speedKmh > 5
      ? Math.max(1, Math.round((remainingKm / this.speedKmh) * 60))
      : "--";

    return {
      trainName: this.train.name,
      trainNumber: this.train.number,
      speedKmh: Math.round(this.speedKmh),
      maxSpeedKmh: this.maxSpeedKmh,
      throttlePct: Math.round(this.throttle * 100),
      isBraking: this.isBraking,
      emergencyBrake: this.emergencyBrake,
      progress: this.progress,
      traveledKm: Math.round(this.traveledKm),
      totalRouteKm: Math.round(this.totalRouteKm),
      remainingKmToNext: remainingKm.toFixed(1),
      currentStation: gps.prevStation.name,
      nextStation: targetStation.name,
      nextStationCode: targetStation.code,
      nextStationPlatform: targetStation.platform,
      currentStationIndex: this.currentStationIndex,
      etaMinutes,
      currentSignal: this.currentSignal,
      distanceToSignalM: this.distanceToSignalM,
      isStationDwell: this.isStationDwell,
      dwellSecondsLeft: Math.ceil(this.dwellTimerSec),
      gps
    };
  }
}
