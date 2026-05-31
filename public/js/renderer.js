class SimulationRenderer {
  constructor(canvas, sim) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.sim = sim;

    this.cellW = 8;
    this.cellH = 10;
    this.ox = 50;
    this.oy = 20;

    this.gridPixW = sim.gridW * this.cellW;
    this.gridPixH = sim.gridH * this.cellH;

    this.offscreen = document.createElement('canvas');
    this.offscreen.width = this.gridPixW;
    this.offscreen.height = this.gridPixH;
    this.offCtx = this.offscreen.getContext('2d');
    this.imgData = this.offCtx.createImageData(this.gridPixW, this.gridPixH);

    this.chartX = 50;
    this.chartY = this.oy + this.gridPixH + 70;
    this.chartW = this.gridPixW;
    this.chartH = 50;

    this.t = 0;

    this.bambooTex = this._makeBambooTexture();
  }

  _makeBambooTexture() {
    const c = document.createElement('canvas');
    c.width = this.gridPixW;
    c.height = this.gridPixH;
    const x = c.getContext('2d');

    x.fillStyle = '#8B6914';
    x.fillRect(0, 0, c.width, c.height);

    for (let i = 0; i < 60; i++) {
      const cx = Math.random() * c.width;
      const cy = Math.random() * c.height;
      const r = 1 + Math.random() * 3;
      x.fillStyle = `rgba(101,67,33,${0.2 + Math.random() * 0.3})`;
      x.beginPath();
      x.arc(cx, cy, r, 0, Math.PI * 2);
      x.fill();
    }

    x.strokeStyle = 'rgba(90,55,20,0.3)';
    x.lineWidth = 1;
    for (let i = 0; i < 12; i++) {
      const bx = (i + 0.5) * (c.width / 12);
      x.beginPath();
      x.moveTo(bx, 0);
      for (let y = 0; y < c.height; y += 4) {
        x.lineTo(bx + Math.sin(y * 0.08 + i) * 4, y);
      }
      x.stroke();
    }

    for (let i = 0; i < 4; i++) {
      const ny = Math.floor(i * (c.height / 4) + Math.random() * 20);
      x.fillStyle = 'rgba(60,40,15,0.35)';
      x.fillRect(0, ny, c.width, 3);
    }

    return c;
  }

  render() {
    this.t += 0.016;
    const ctx = this.ctx;
    const W = this.canvas.width, H = this.canvas.height;

    ctx.fillStyle = '#2a2a3a';
    ctx.fillRect(0, 0, W, H);

    this._drawContainer(ctx);
    this._drawLiquid(ctx);
    this._drawBamboo(ctx);
    this._drawHeatmap();
    ctx.drawImage(this.offscreen, this.ox, this.oy);
    this._drawPenetrationFront(ctx);
    this._drawBambooBorder(ctx);
    this._drawEggs(ctx);
    this._drawScale(ctx);
    this._drawTimeline(ctx);
    this._drawDepthChart(ctx);
    this._drawLabels(ctx);
  }

  _drawContainer(ctx) {
    const x = this.ox - 8, y = this.oy - 8;
    const w = this.gridPixW + 16, h = this.gridPixH + 16;
    ctx.strokeStyle = '#555';
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = 'rgba(20,20,30,0.4)';
    ctx.fillRect(x, y, w, h);
  }

  _drawLiquid(ctx) {
    const sim = this.sim;
    const alpha = 0.25 + sim.C0 / 40;
    const topH = sim.bambooTop * this.cellH;
    const botY = sim.bambooBot * this.cellH;
    const botH = this.gridPixH - botY;
    const wave = Math.sin(this.t * 2) * 2;

    const tf = Math.max(0, Math.min(1, (sim.temperature - 5) / 75));
    const lR = Math.floor(46 + tf * 120);
    const lG = Math.floor(125 - tf * 60);
    const lB = Math.floor(50 - tf * 20);

    ctx.fillStyle = `rgba(${lR},${lG},${lB},${alpha})`;
    ctx.fillRect(this.ox, this.oy + wave, this.gridPixW, topH);
    ctx.fillRect(this.ox, this.oy + botY, this.gridPixW, botH);

    ctx.strokeStyle = 'rgba(100,200,100,0.5)';
    ctx.lineWidth = 1.5;
    for (const baseY of [sim.bambooTop * this.cellH, botY]) {
      ctx.beginPath();
      for (let px = 0; px <= this.gridPixW; px += 6) {
        const wy = Math.sin(this.t * 3 + px * 0.04) * 1.5;
        if (px === 0) ctx.moveTo(this.ox + px, this.oy + baseY + wy);
        else ctx.lineTo(this.ox + px, this.oy + baseY + wy);
      }
      ctx.stroke();
    }

    for (let i = 0; i < 20; i++) {
      const bx = this.ox + Math.random() * this.gridPixW;
      const by = this.oy + Math.random() * topH;
      const r = 0.5 + Math.random() * 1.5;
      ctx.fillStyle = 'rgba(150,220,150,0.15)';
      ctx.beginPath();
      ctx.arc(bx, by + Math.sin(this.t + i) * 2, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawBamboo(ctx) {
    const by = this.sim.bambooTop * this.cellH;
    const bh = (this.sim.bambooBot - this.sim.bambooTop) * this.cellH;
    ctx.drawImage(this.bambooTex,
      0, by - this.sim.bambooTop * this.cellH, this.gridPixW, bh,
      this.ox, this.oy + by, this.gridPixW, bh
    );
  }

  _drawHeatmap() {
    const sim = this.sim;
    const conc = sim.getConcArray();
    const W = sim.gridW, H = sim.gridH;
    const c0 = sim.C0 / 100;
    const data = this.imgData.data;
    const cw = this.cellW, ch = this.cellH;
    const pw = this.gridPixW;

    for (let i = 0; i < data.length; i++) data[i] = 0;

    for (let r = sim.bambooTop; r < sim.bambooBot; r++) {
      for (let col = 0; col < W; col++) {
        const v = conc[r * W + col];
        if (v < 0.002) continue;
        const t = Math.min(1, v / (c0 || 0.01));
        const cr = Math.floor(40 + t * 50);
        const cg = Math.floor(160 + t * 80);
        const cb = Math.floor(40 + t * 30);
        const ca = Math.floor((0.15 + t * 0.55) * 255);

        const sx = col * cw, sy = r * ch;
        for (let dy = 0; dy < ch; dy++) {
          const rowOff = (sy + dy) * pw;
          for (let dx = 0; dx < cw; dx++) {
            const pi = (rowOff + sx + dx) * 4;
            data[pi] = cr;
            data[pi + 1] = cg;
            data[pi + 2] = cb;
            data[pi + 3] = ca;
          }
        }
      }
    }

    this.offCtx.putImageData(this.imgData, 0, 0);
  }

  _drawPenetrationFront(ctx) {
    const sim = this.sim;
    const profile = sim.getDepthProfile();
    if (!profile) return;

    const cw = this.cellW;
    const bambooH = sim.bambooBot - sim.bambooTop;
    const maxPossibleDepth = bambooH / 2;

    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = 'rgba(255,200,50,0.7)';
    ctx.lineWidth = 1.5;

    ctx.beginPath();
    for (let col = 0; col < sim.gridW; col++) {
      const depth = profile[col];
      if (depth <= 0) continue;
      const depthFrac = depth / 2 / maxPossibleDepth;
      const frontRowTop = sim.bambooTop + depthFrac * maxPossibleDepth;
      const px = this.ox + col * cw + cw / 2;
      const py = this.oy + frontRowTop * this.cellH;
      if (col === 0 || profile[col - 1] <= 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    ctx.beginPath();
    for (let col = 0; col < sim.gridW; col++) {
      const depth = profile[col];
      if (depth <= 0) continue;
      const depthFrac = depth / 2 / maxPossibleDepth;
      const frontRowBot = sim.bambooBot - depthFrac * maxPossibleDepth;
      const px = this.ox + col * cw + cw / 2;
      const py = this.oy + frontRowBot * this.cellH;
      if (col === 0 || profile[col - 1] <= 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    ctx.restore();
  }

  _drawBambooBorder(ctx) {
    const by = this.sim.bambooTop * this.cellH;
    const bh = (this.sim.bambooBot - this.sim.bambooTop) * this.cellH;
    ctx.strokeStyle = '#3E2723';
    ctx.lineWidth = 2;
    ctx.strokeRect(this.ox, this.oy + by, this.gridPixW, bh);

    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(this.ox, this.oy + by, this.gridPixW, 2);
  }

  _drawEggs(ctx) {
    const eggs = this.sim.getEggs();
    const cw = this.cellW, ch = this.cellH;

    for (const egg of eggs) {
      const x = this.ox + egg.c * cw + cw / 2;
      const y = this.oy + egg.r * ch + ch / 2;

      ctx.save();
      ctx.translate(x, y);

      if (egg.alive) {
        const pulse = 1 + Math.sin(this.t * 4 + egg.r * 0.5) * 0.12;
        ctx.scale(pulse, pulse);

        ctx.fillStyle = 'rgba(244,67,54,0.35)';
        ctx.beginPath();
        ctx.ellipse(0, 0, egg.sz * 2.2, egg.sz * 1.6, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#E53935';
        ctx.beginPath();
        ctx.ellipse(0, 0, egg.sz, egg.sz * 0.7, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(255,200,200,0.5)';
        ctx.beginPath();
        ctx.ellipse(-egg.sz * 0.25, -egg.sz * 0.25, egg.sz * 0.3, egg.sz * 0.2, -0.4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#777';
        ctx.beginPath();
        ctx.ellipse(0, 0, egg.sz * 0.8, egg.sz * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#555';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-egg.sz * 0.4, -egg.sz * 0.25);
        ctx.lineTo(egg.sz * 0.4, egg.sz * 0.25);
        ctx.moveTo(egg.sz * 0.4, -egg.sz * 0.25);
        ctx.lineTo(-egg.sz * 0.4, egg.sz * 0.25);
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  _drawScale(ctx) {
    const x = this.ox + this.gridPixW + 18;
    const y = this.oy;
    const bw = 16, bh = this.gridPixH;

    ctx.fillStyle = '#ccc';
    ctx.font = '11px Microsoft YaHei';
    ctx.textAlign = 'center';
    ctx.fillText('\u6d53\u5ea6', x + bw / 2, y - 6);

    const grad = ctx.createLinearGradient(x, y + bh, x, y);
    grad.addColorStop(0, 'rgba(76,175,80,0)');
    grad.addColorStop(1, 'rgba(46,125,50,0.85)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, bw, bh);
    ctx.strokeStyle = '#666';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, bw, bh);

    ctx.fillStyle = '#aaa';
    ctx.textAlign = 'left';
    ctx.fillText('\u9ad8', x + bw + 4, y + 12);
    ctx.fillText('\u4f4e', x + bw + 4, y + bh - 2);

    const m = this.sim.getMetrics();
    ctx.fillStyle = '#aaccff';
    ctx.font = 'bold 11px Microsoft YaHei';
    ctx.fillText(m.avgConc.toFixed(1) + '%', x + bw + 4, y + bh / 2 + 4);
  }

  _drawTimeline(ctx) {
    const sim = this.sim;
    const progress = sim.totalTime > 0 ? sim.currentTime / sim.totalTime : 0;

    const bx = this.ox, by = this.oy + this.gridPixH + 18;
    const bw = this.gridPixW, bh = 10;

    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fillRect(bx, by, bw, bh);

    const pg = ctx.createLinearGradient(bx, by, bx + bw, by);
    pg.addColorStop(0, '#667eea');
    pg.addColorStop(1, '#764ba2');
    ctx.fillStyle = pg;
    ctx.fillRect(bx, by, bw * progress, bh);

    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx, by, bw, bh);

    ctx.fillStyle = '#ccddff';
    ctx.font = 'bold 12px Microsoft YaHei';
    ctx.textAlign = 'right';
    ctx.fillText(`${sim.currentTime.toFixed(1)} / ${sim.totalTime} \u5206\u949f`, bx + bw, by - 4);

    const px = bx + bw * progress;
    ctx.beginPath();
    ctx.moveTo(px, by - 2);
    ctx.lineTo(px - 5, by - 8);
    ctx.lineTo(px + 5, by - 8);
    ctx.closePath();
    ctx.fillStyle = '#667eea';
    ctx.fill();
  }

  _drawDepthChart(ctx) {
    const history = this.sim.getDepthHistory();
    const cx = this.chartX, cy = this.chartY;
    const cw = this.chartW, ch = this.chartH;

    ctx.fillStyle = 'rgba(20,20,30,0.6)';
    ctx.fillRect(cx, cy, cw, ch);
    ctx.strokeStyle = 'rgba(255,255,255,0.15)';
    ctx.lineWidth = 1;
    ctx.strokeRect(cx, cy, cw, ch);

    ctx.fillStyle = '#8899aa';
    ctx.font = '10px Microsoft YaHei';
    ctx.textAlign = 'left';
    ctx.fillText('\u6e17\u900f\u6df1\u5ea6\u5386\u53f2', cx + 4, cy + 11);

    if (history.length < 2) return;

    const maxD = Math.max(1, ...history.map(h => h.max));
    const maxT = this.sim.totalTime;

    ctx.save();
    ctx.beginPath();
    ctx.rect(cx, cy, cw, ch);
    ctx.clip();

    const pad = 14;
    const plotX = cx + 2;
    const plotY = cy + pad;
    const plotW = cw - 4;
    const plotH = ch - pad - 2;

    ctx.strokeStyle = 'rgba(100,200,255,0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < history.length; i++) {
      const hx = plotX + (history[i].t / maxT) * plotW;
      const hy = plotY + plotH - (history[i].avg / maxD) * plotH;
      if (i === 0) ctx.moveTo(hx, hy);
      else ctx.lineTo(hx, hy);
    }
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,200,50,0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < history.length; i++) {
      const hx = plotX + (history[i].t / maxT) * plotW;
      const hy = plotY + plotH - (history[i].max / maxD) * plotH;
      if (i === 0) ctx.moveTo(hx, hy);
      else ctx.lineTo(hx, hy);
    }
    ctx.stroke();

    ctx.restore();
  }

  _drawLabels(ctx) {
    ctx.fillStyle = '#99aabb';
    ctx.font = '12px Microsoft YaHei';
    ctx.textAlign = 'center';

    const liquidY = this.oy + (this.sim.bambooTop * this.cellH) / 2;
    ctx.fillText('\u6d78 \u6ce1 \u6db2', this.ox + this.gridPixW / 2, liquidY);

    const bambooY = this.oy + ((this.sim.bambooTop + this.sim.bambooBot) / 2 * this.cellH);
    ctx.fillText('\u7af9 \u6750', this.ox + this.gridPixW / 2, bambooY);

    const botY = this.oy + this.sim.bambooBot * this.cellH + (this.gridPixH - this.sim.bambooBot * this.cellH) / 2;
    ctx.fillText('\u6d78 \u6ce1 \u6db2', this.ox + this.gridPixW / 2, botY);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#778899';
    ctx.font = '11px Microsoft YaHei';
    const m = this.sim.getMetrics();
    ctx.fillText(`\u866b\u5375: ${m.aliveEggs}/${m.totalEggs} \u5b58\u6d3b`, this.ox, this.oy + this.gridPixH + 40);

    const D = this.sim.D;
    const k = this.sim.kKill;
    ctx.fillStyle = '#aabb88';
    ctx.fillText(`${m.temp}\u00B0C  D=${D.toFixed(4)}  k=${k.toFixed(4)}  \u56e0\u5b50=${m.timeFactor.toFixed(3)}`, this.ox, this.oy + this.gridPixH + 56);

    if (m.temp > 50) {
      ctx.fillStyle = 'rgba(255,180,80,0.5)';
      ctx.font = '10px Microsoft YaHei';
      ctx.fillText('\u26a0 \u9ad8\u6e29\u52a0\u901f\u6e17\u900f', this.ox, this.oy + this.gridPixH + 68);
    }

    ctx.fillStyle = '#99aacc';
    ctx.font = '10px Microsoft YaHei';
    ctx.fillText(`\u6e17\u900f\u6df1\u5ea6: \u5e73\u5747${m.avgDepth.toFixed(1)}mm  \u6700\u5927${m.maxDepth.toFixed(1)}mm`, this.ox, this.chartY - 2);
  }
}
