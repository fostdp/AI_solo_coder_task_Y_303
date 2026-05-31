class DiffusionEngine {
  constructor(D0, Ea, R) {
    this.D0 = D0;
    this.Ea = Ea;
    this.R = R;
    this.Tref = 298.15;
  }

  getD(T) {
    const Tk = T + 273.15;
    return this.D0 * Math.exp(this.Ea / this.R * (1 / this.Tref - 1 / Tk));
  }

  step(conc, concNext, W, H, bambooTop, bambooBot, D, dt, c0) {
    for (let r = 0; r < H; r++) {
      for (let col = 0; col < W; col++) {
        const idx = r * W + col;
        if (r < bambooTop || r >= bambooBot) {
          concNext[idx] = c0;
          continue;
        }
        const up    = r > 0     ? conc[(r-1)*W+col] : c0;
        const down  = r < H-1   ? conc[(r+1)*W+col] : c0;
        const left  = col > 0   ? conc[r*W+(col-1)] : c0;
        const right = col < W-1 ? conc[r*W+(col+1)] : c0;
        let val = conc[idx] + D * (up + down + left + right - 4 * conc[idx]) * dt;
        concNext[idx] = val < 0 ? 0 : val > c0 ? c0 : val;
      }
    }
  }
}

class InsecticideModel {
  constructor(k0, Ea, R) {
    this.k0 = k0;
    this.Ea = Ea;
    this.R = R;
    this.Tref = 298.15;
  }

  getK(T) {
    const Tk = T + 273.15;
    return this.k0 * Math.exp(this.Ea / this.R * (1 / this.Tref - 1 / Tk));
  }

  updateEggs(eggs, conc, W, k, dt) {
    for (const egg of eggs) {
      if (!egg.alive) continue;
      const c = conc[egg.r * W + egg.c];
      if (c < 0.001) { egg.expT += dt; continue; }
      egg.expT += dt;
      egg.localConc = c;
      const survival = Math.exp(-k * c * 100 * egg.expT);
      if (Math.random() > survival) egg.alive = false;
    }
  }
}

class PenetrationTracker {
  constructor(W, bambooTop, bambooBot) {
    this.W = W;
    this.bambooTop = bambooTop;
    this.bambooBot = bambooBot;
    this.depthProfile = new Float64Array(W);
    this.depthHistory = [];
    this.historyInterval = 15;
    this.lastHistoryIdx = -1;
  }

  reset() {
    this.depthProfile.fill(0);
    this.depthHistory = [];
    this.lastHistoryIdx = -1;
  }

  update(conc, currentTime, c0) {
    let totalFront = 0;
    let maxFront = 0;
    const bambooH = this.bambooBot - this.bambooTop;
    const threshold = c0 * 0.01;

    for (let col = 0; col < this.W; col++) {
      let frontTop = 0;
      let frontBot = 0;

      for (let r = this.bambooTop; r < this.bambooBot; r++) {
        if (conc[r * this.W + col] >= threshold) {
          frontTop = Math.max(frontTop, r - this.bambooTop);
        }
      }
      for (let r = this.bambooBot - 1; r >= this.bambooTop; r--) {
        if (conc[r * this.W + col] >= threshold) {
          frontBot = Math.max(frontBot, this.bambooBot - 1 - r);
        }
      }

      const depth = Math.max(frontTop, frontBot) * 2;
      this.depthProfile[col] = depth;
      totalFront += depth;
      if (depth > maxFront) maxFront = depth;
    }

    const avgDepth = totalFront / this.W;

    const idx = Math.floor(currentTime / this.historyInterval);
    if (idx > this.lastHistoryIdx && currentTime > 0) {
      this.lastHistoryIdx = idx;
      this.depthHistory.push({
        t: currentTime,
        avg: avgDepth,
        max: maxFront
      });
    }

    return { avgDepth, maxDepth: maxFront };
  }

  getFrontLine() {
    const line = new Float64Array(this.W);
    const threshold = 0;
    return this.depthProfile;
  }

  getHistory() {
    return this.depthHistory;
  }
}

class BambooTreatmentFramework {
  constructor() {
    this.gridW = 80;
    this.gridH = 40;
    this.bambooTop = 6;
    this.bambooBot = 34;

    this.diffusion = new DiffusionEngine(0.12, 25000, 8.314);
    this.insecticide = new InsecticideModel(0.02, 30000, 8.314);
    this.penetration = new PenetrationTracker(this.gridW, this.bambooTop, this.bambooBot);

    this.C0 = 5.0;
    this.temperature = 25;
    this.totalTime = 120;
    this.currentTime = 0;
    this.isRunning = false;
    this.isPaused = false;

    this.conc = null;
    this.concNext = null;
    this.eggs = [];

    this.snapshots = [];
    this.lastSnapIdx = -1;
    this.snapInterval = 15;

    this._initGrid();
    this._initEggs();
  }

  _initGrid() {
    const W = this.gridW, H = this.gridH;
    this.conc = new Float64Array(W * H);
    this.concNext = new Float64Array(W * H);
    const c0 = this.C0 / 100;
    for (let i = 0; i < W * H; i++) {
      const r = Math.floor(i / W);
      this.conc[i] = (r < this.bambooTop || r >= this.bambooBot) ? c0 : 0;
    }
  }

  _initEggs() {
    this.eggs = [];
    const rows = this.bambooBot - this.bambooTop;
    for (let i = 0; i < 60; i++) {
      this.eggs.push({
        r: this.bambooTop + 2 + Math.floor(Math.random() * (rows - 4)),
        c: 2 + Math.floor(Math.random() * (this.gridW - 4)),
        alive: true, expT: 0, localConc: 0,
        sz: 2.5 + Math.random() * 2
      });
    }
  }

  get D() { return this.diffusion.getD(this.temperature); }
  get kKill() { return this.insecticide.getK(this.temperature); }

  getTimeFactor() {
    if (this.currentTime <= 0) return 0;
    return Math.min(1, Math.sqrt(this.currentTime / 60) / Math.sqrt(this.totalTime / 60));
  }

  setConcentration(v) {
    this.C0 = v;
    const c0 = v / 100, W = this.gridW;
    for (let i = 0; i < this.gridW * this.gridH; i++) {
      const r = Math.floor(i / W);
      if (r < this.bambooTop || r >= this.bambooBot) this.conc[i] = c0;
    }
  }

  setTemperature(v) { this.temperature = v; }
  setTotalTime(v) { this.totalTime = v; }
  start() { this.isRunning = true; this.isPaused = false; }
  togglePause() { this.isPaused = !this.isPaused; return this.isPaused; }

  reset() {
    this.currentTime = 0;
    this.isRunning = false;
    this.isPaused = false;
    this.snapshots = [];
    this.lastSnapIdx = -1;
    this.penetration.reset();
    this._initGrid();
    this._initEggs();
  }

  step(dt) {
    if (!this.isRunning || this.isPaused) return;

    const D = this.D;
    const k = this.kKill;
    const c0 = this.C0 / 100;
    const subSteps = 3;
    const subDt = dt / subSteps;

    for (let s = 0; s < subSteps; s++) {
      this.diffusion.step(this.conc, this.concNext, this.gridW, this.gridH,
        this.bambooTop, this.bambooBot, D, subDt, c0);
      const tmp = this.conc;
      this.conc = this.concNext;
      this.concNext = tmp;
    }

    this.currentTime += dt;

    const tFactor = this.getTimeFactor();
    this._applyTimePenetration(tFactor, c0);

    this.insecticide.updateEggs(this.eggs, this.conc, this.gridW, k, dt);

    const penResult = this.penetration.update(this.conc, this.currentTime, c0);

    this._snapshot(penResult);

    if (this.currentTime >= this.totalTime) {
      this.currentTime = this.totalTime;
      this.isRunning = false;
    }
  }

  _applyTimePenetration(factor, c0) {
    const W = this.gridW;
    const maxDist = (this.bambooBot - this.bambooTop) / 2;
    for (let r = this.bambooTop; r < this.bambooBot; r++) {
      for (let c = 0; c < W; c++) {
        const idx = r * W + c;
        const distFromEdge = Math.min(r - this.bambooTop, this.bambooBot - r - 1);
        const depthMod = 1 - (distFromEdge / maxDist) * (1 - factor);
        this.conc[idx] *= Math.max(0.05, factor * depthMod + 0.001);
        if (this.conc[idx] > c0) this.conc[idx] = c0;
      }
    }
  }

  _snapshot(penResult) {
    const idx = Math.floor(this.currentTime / this.snapInterval);
    if (idx <= this.lastSnapIdx) return;
    this.lastSnapIdx = idx;

    const m = this._calcMetrics(penResult);
    const depthProfile = Array.from(this.penetration.depthProfile);

    this.snapshots.push({
      t: this.currentTime,
      temp: this.temperature,
      avgC: m.avgConc,
      penetRatio: m.penetRatio,
      avgDepth: m.avgDepth,
      maxDepth: m.maxDepth,
      eggSurv: m.eggSurv,
      alive: m.aliveEggs,
      effect: m.effect,
      toxicity: m.toxicity,
      D_eff: this.D,
      k_eff: this.kKill,
      timeFactor: m.timeFactor,
      depthProfile: depthProfile
    });
  }

  _calcMetrics(penResult) {
    const W = this.gridW, c0 = this.C0 / 100;
    let totalC = 0, bambooN = 0, penetN = 0;
    const tFactor = this.getTimeFactor();

    for (let r = this.bambooTop; r < this.bambooBot; r++) {
      for (let col = 0; col < W; col++) {
        const v = this.conc[r * W + col];
        totalC += v;
        bambooN++;
        if (v > 0.001) penetN++;
      }
    }

    const avgC = bambooN > 0 ? (totalC / bambooN) * 100 : 0;
    const penetR = bambooN > 0 ? (penetN / bambooN) * 100 * tFactor : 0;

    const avgDepth = penResult ? penResult.avgDepth : 0;
    const maxDepth = penResult ? penResult.maxDepth : 0;

    const aliveN = this.eggs.filter(e => e.alive).length;
    const totalE = this.eggs.length;
    const survR = totalE > 0 ? (aliveN / totalE) * 100 : 100;

    const timePenalty = tFactor < 0.5 ? (0.5 - tFactor) * 0.5 : 0;
    const effect = Math.max(0, Math.min(100, penetR * 0.35 + (100 - survR) * 0.5 + (avgDepth > 0 ? Math.min(15, avgDepth * 0.5) : 0) - timePenalty * 100));
    const toxicity = Math.min(100, avgC * 5);

    return {
      time: this.currentTime,
      total: this.totalTime,
      temp: this.temperature,
      avgConc: avgC,
      penetRatio: penetR,
      avgDepth: avgDepth,
      maxDepth: maxDepth,
      eggSurv: survR,
      aliveEggs: aliveN,
      totalEggs: totalE,
      effect: effect,
      toxicity: toxicity,
      D_effective: this.D,
      k_effective: this.kKill,
      timeFactor: tFactor
    };
  }

  getMetrics() {
    const penResult = this.penetration.update(this.conc, this.currentTime, this.C0 / 100);
    return this._calcMetrics(penResult);
  }

  isComplete() { return this.currentTime >= this.totalTime; }
  getSnapshots() { return this.snapshots; }
  getConcArray() { return this.conc; }
  getEggs() { return this.eggs; }
  getDepthProfile() { return this.penetration.depthProfile; }
  getDepthHistory() { return this.penetration.getHistory(); }
}
