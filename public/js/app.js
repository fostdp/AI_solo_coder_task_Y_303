class App {
  constructor() {
    this.sim = new BambooTreatmentFramework();
    this.canvas = document.getElementById('simulationCanvas');
    this.renderer = new SimulationRenderer(this.canvas, this.sim);

    this.speed = 1.0;
    this.lastTime = 0;
    this.animId = null;
    this.processId = null;
    this.hasSaved = false;

    this._bind();
    this._syncControls();
    this._updateUI();
    this._loadAncientProcesses();
    this._loop();
  }

  _bind() {
    const $ = id => document.getElementById(id);

    $('concentration').addEventListener('input', e => {
      const v = parseFloat(e.target.value);
      $('concentrationValue').textContent = v.toFixed(1) + '%';
      if (!this.sim.isRunning) this.sim.setConcentration(v);
    });

    $('temperature').addEventListener('input', e => {
      const v = parseInt(e.target.value);
      $('temperatureValue').textContent = v + '\u00B0C';
      if (!this.sim.isRunning) this.sim.setTemperature(v);
    });

    $('soakingTime').addEventListener('input', e => {
      const v = parseInt(e.target.value);
      $('soakingTimeValue').textContent = v + ' \u5206\u949f';
      if (!this.sim.isRunning) this.sim.setTotalTime(v);
    });

    $('speed').addEventListener('input', e => {
      this.speed = parseFloat(e.target.value);
      $('speedValue').textContent = this.speed.toFixed(1) + 'x';
    });

    $('startBtn').addEventListener('click', () => this._start());
    $('pauseBtn').addEventListener('click', () => this._togglePause());
    $('resetBtn').addEventListener('click', () => this._reset());
    $('saveBtn').addEventListener('click', () => this._save());
    $('historyBtn').addEventListener('click', () => this._showHistory());
    $('closeModal').addEventListener('click', () => this._closeHistory());
    $('historyModal').addEventListener('click', e => {
      if (e.target.id === 'historyModal') this._closeHistory();
    });

    $('analysisBtn').addEventListener('click', () => this._getRecommendations());
    $('compareBtn').addEventListener('click', () => this._getComparison());
    $('statsBtn').addEventListener('click', () => this._getStats());
  }

  _syncControls() {
    const $ = id => document.getElementById(id);
    $('concentrationValue').textContent = parseFloat($('concentration').value).toFixed(1) + '%';
    $('temperatureValue').textContent = parseInt($('temperature').value) + '\u00B0C';
    $('soakingTimeValue').textContent = parseInt($('soakingTime').value) + ' \u5206\u949f';
    $('speedValue').textContent = this.speed.toFixed(1) + 'x';
  }

  async _start() {
    if (this.sim.isComplete()) {
      this.sim.reset();
      this.hasSaved = false;
      this.processId = null;
    }

    this.sim.start();

    document.getElementById('startBtn').disabled = true;
    document.getElementById('pauseBtn').disabled = false;
    document.getElementById('concentration').disabled = true;
    document.getElementById('temperature').disabled = true;
    document.getElementById('soakingTime').disabled = true;

    try {
      const m = this.sim.getMetrics();
      const res = await fetch('/api/processes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          concentration: parseFloat(document.getElementById('concentration').value),
          temperature: parseInt(document.getElementById('temperature').value),
          soaking_time: parseInt(document.getElementById('soakingTime').value),
          preservation_effect: m.effect,
          residual_toxicity: m.toxicity,
          avg_penetration_depth: m.avgDepth,
          max_penetration_depth: m.maxDepth
        })
      });
      const data = await res.json();
      this.processId = data.data ? data.data.id : data.id;
    } catch (err) {
      console.error('\u521b\u5efa\u8bb0\u5f55\u5931\u8d25:', err);
    }

    this._setStatus('\u6a21\u62df\u8fdb\u884c\u4e2d...');
  }

  _togglePause() {
    const paused = this.sim.togglePause();
    document.getElementById('pauseBtn').textContent = paused ? '\u7ee7\u7eed' : '\u6682\u505c';
    this._setStatus(paused ? '\u5df2\u6682\u505c' : '\u7ee7\u7eed\u6a21\u62df');
  }

  _reset() {
    this.sim.reset();
    this.processId = null;
    this.hasSaved = false;

    document.getElementById('startBtn').disabled = false;
    document.getElementById('pauseBtn').disabled = true;
    document.getElementById('pauseBtn').textContent = '\u6682\u505c';
    document.getElementById('concentration').disabled = false;
    document.getElementById('temperature').disabled = false;
    document.getElementById('soakingTime').disabled = false;

    this._syncControls();
    this._updateUI();
    this._setStatus('\u5c31\u7eea - \u8c03\u6574\u53c2\u6570\u540e\u70b9\u51fb\u201c\u5f00\u59cb\u6a21\u62df\u201d');
  }

  async _save() {
    if (this.sim.currentTime === 0) {
      alert('\u8bf7\u5148\u8fd0\u884c\u6a21\u62df\u518d\u4fdd\u5b58\u7ed3\u679c');
      return;
    }

    const m = this.sim.getMetrics();
    const concentration = parseFloat(document.getElementById('concentration').value);
    const temperature = parseInt(document.getElementById('temperature').value);
    const soakingTime = parseInt(document.getElementById('soakingTime').value);

    try {
      let pid = this.processId;

      if (!pid) {
        const res = await fetch('/api/processes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            concentration,
            temperature,
            soaking_time: soakingTime,
            preservation_effect: m.effect,
            residual_toxicity: m.toxicity,
            avg_penetration_depth: m.avgDepth,
            max_penetration_depth: m.maxDepth
          })
        });
        const data = await res.json();
        pid = data.data ? data.data.id : data.id;
        this.processId = pid;
      }

      const snaps = this.sim.getSnapshots();
      for (const snap of snaps) {
        await fetch('/api/snapshots', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            process_id: pid,
            timestamp: snap.t,
            temperature: snap.temp,
            avg_concentration: snap.avgC,
            penetration_ratio: snap.penetRatio,
            penetration_depth: snap.avgDepth,
            max_penetration_depth: snap.maxDepth,
            egg_survival: snap.eggSurv,
            preservation_effect: snap.effect,
            residual_toxicity: snap.toxicity,
            diffusion_coefficient: snap.D_eff,
            insecticide_rate: snap.k_eff,
            time_factor: snap.timeFactor,
            depth_profile: JSON.stringify(snap.depthProfile)
          })
        });
      }

      this.hasSaved = true;
      this._setStatus('\u7ed3\u679c\u4fdd\u5b58\u6210\u529f\uff01');
      alert('\u7ed3\u679c\u5df2\u4fdd\u5b58\u5230\u6570\u636e\u5e93');
    } catch (err) {
      console.error('\u4fdd\u5b58\u5931\u8d25:', err);
      alert('\u4fdd\u5b58\u5931\u8d25\uff0c\u8bf7\u91cd\u8bd5');
    }
  }

  async _showHistory() {
    const modal = document.getElementById('historyModal');
    const list = document.getElementById('historyList');

    try {
      const res = await fetch('/api/processes');
      const result = await res.json();
      const processes = result.data ? (result.data.items || result.data) : result;

      if (processes.length === 0) {
        list.innerHTML = '<div class="empty-history">\u6682\u65e0\u5386\u53f2\u8bb0\u5f55</div>';
      } else {
        list.innerHTML = processes.map(p => `
          <div class="history-item">
            <div class="history-header">
              <span class="history-id">\u8bb0\u5f55 #${p.id}</span>
              <span class="history-date">${new Date(p.created_at).toLocaleString('zh-CN')}</span>
            </div>
            <div class="history-params">
              <div class="history-param">
                <span class="history-param-label">\u836f\u6db2\u6d53\u5ea6</span>
                <span class="history-param-value">${p.concentration}%</span>
              </div>
              <div class="history-param">
                <span class="history-param-label">\u836f\u6db2\u6e29\u5ea6</span>
                <span class="history-param-value">${p.temperature || 25}\u00B0C</span>
              </div>
              <div class="history-param">
                <span class="history-param-label">\u6d78\u6ce1\u65f6\u95f4</span>
                <span class="history-param-value">${p.soaking_time}\u5206\u949f</span>
              </div>
              <div class="history-param">
                <span class="history-param-label">\u5e73\u5747\u6e17\u900f</span>
                <span class="history-param-value" style="color:#66bbff;">${(p.avg_penetration_depth || 0).toFixed(1)}mm</span>
              </div>
              <div class="history-param">
                <span class="history-param-label">\u6700\u5927\u6e17\u900f</span>
                <span class="history-param-value" style="color:#ffbb44;">${(p.max_penetration_depth || 0).toFixed(1)}mm</span>
              </div>
              <div class="history-param">
                <span class="history-param-label">\u9632\u86c0\u6548\u679c</span>
                <span class="history-param-value" style="color:#43e97b;">${p.preservation_effect.toFixed(1)}%</span>
              </div>
              <div class="history-param">
                <span class="history-param-label">\u6b8b\u7559\u6bd2\u6027</span>
                <span class="history-param-value" style="color:#f5576c;">${p.residual_toxicity.toFixed(1)}%</span>
              </div>
            </div>
            <div class="history-actions">
              <button class="history-btn history-btn-detail" data-id="${p.id}">\u67e5\u770b\u5b9a\u91cf\u5feb\u7167</button>
              <button class="history-btn history-btn-delete" data-id="${p.id}">\u5220\u9664</button>
            </div>
          </div>
        `).join('');

        list.querySelectorAll('.history-btn-detail').forEach(btn => {
          btn.addEventListener('click', async e => {
            const id = parseInt(e.target.dataset.id);
            this._viewSnapshots(id);
          });
        });

        list.querySelectorAll('.history-btn-delete').forEach(btn => {
          btn.addEventListener('click', async e => {
            const id = parseInt(e.target.dataset.id);
            if (confirm('\u786e\u5b9a\u8981\u5220\u9664\u8fd9\u6761\u8bb0\u5f55\u5417\uff1f')) {
              try {
                await fetch(`/api/processes/${id}`, { method: 'DELETE' });
                this._showHistory();
              } catch (err) { alert('\u5220\u9664\u5931\u8d25'); }
            }
          });
        });
      }

      modal.style.display = 'block';
    } catch (err) {
      console.error('\u52a0\u8f7d\u5386\u53f2\u5931\u8d25:', err);
    }
  }

  async _viewSnapshots(pid) {
    try {
      const res = await fetch(`/api/processes/${pid}/snapshots`);
      const snaps = await res.json();

      if (snaps.length === 0) {
        alert('\u8be5\u8bb0\u5f55\u6ca1\u6709\u5feb\u7167\u6570\u636e');
        return;
      }

      const header = '\u65f6\u95f4(min) | \u5e73\u5747\u6df1\u5ea6(mm) | \u6700\u5927\u6df1\u5ea6(mm) | \u9632\u86c0\u6548\u679c(%) | \u866b\u5375\u5b58\u6d3b(%) | D\u7cfb\u6570 | k\u7cfb\u6570 | \u65f6\u95f4\u56e0\u5b50';
      const rows = snaps.map(s =>
        `${s.timestamp.toFixed(1).padStart(6)}  | ` +
        `${(s.penetration_depth || 0).toFixed(1).padStart(10)}  | ` +
        `${(s.max_penetration_depth || 0).toFixed(1).padStart(10)}  | ` +
        `${(s.preservation_effect || 0).toFixed(1).padStart(10)}  | ` +
        `${(s.egg_survival || 0).toFixed(1).padStart(10)}  | ` +
        `${(s.diffusion_coefficient || 0).toFixed(4).padStart(6)}  | ` +
        `${(s.insecticide_rate || 0).toFixed(4).padStart(6)}  | ` +
        `${(s.time_factor || 0).toFixed(3).padStart(6)}`
      ).join('\n');

      alert(`\u8bb0\u5f55 #${pid} \u5b9a\u91cf\u6570\u636e\u5feb\u7167 (\u5171${snaps.length}\u4e2a):\n\n${header}\n${rows}`);
    } catch (err) {
      console.error('\u83b7\u53d6\u5feb\u7167\u5931\u8d25:', err);
      alert('\u83b7\u53d6\u5feb\u7167\u5931\u8d25');
    }
  }

  _closeHistory() {
    document.getElementById('historyModal').style.display = 'none';
  }

  _setStatus(text) {
    document.getElementById('statusText').textContent = text;
  }

  _updateUI() {
    const m = this.sim.getMetrics();
    const $ = id => document.getElementById(id);

    $('currentTime').textContent = m.time.toFixed(1) + ' \u5206\u949f';
    $('preservationEffect').textContent = m.effect.toFixed(1) + '%';
    $('residualToxicity').textContent = m.toxicity.toFixed(1) + '%';
    $('eggSurvival').textContent = m.eggSurv.toFixed(1) + '%';
    $('penetrationDepth').textContent = m.avgDepth.toFixed(1) + ' mm';

    const maxD = $('maxPenetrationDepth');
    if (maxD) maxD.textContent = m.maxDepth.toFixed(1) + ' mm';

    const tempInfo = $('temperatureInfo');
    if (tempInfo) tempInfo.textContent = m.temp + '\u00B0C | D=' + m.D_effective.toFixed(4) + ' | k=' + m.k_effective.toFixed(4);

    const timeInfo = $('timeInfo');
    if (timeInfo) timeInfo.textContent = '\u65f6\u95f4\u56e0\u5b50=' + m.timeFactor.toFixed(3);

    $('effectProgress').style.width = m.effect + '%';
    $('toxicityProgress').style.width = Math.min(100, m.toxicity) + '%';

    if (this.sim.isComplete() && !this.sim.isRunning && m.time > 0) {
      $('startBtn').disabled = false;
      $('pauseBtn').disabled = true;
      $('concentration').disabled = false;
      $('temperature').disabled = false;
      $('soakingTime').disabled = false;
      if (!this.hasSaved) {
        this._setStatus('\u6a21\u62df\u5b8c\u6210\uff01\u53ef\u4ee5\u4fdd\u5b58\u7ed3\u679c');
      }
    }
  }

  _loop(now = 0) {
    const dt = this.lastTime ? (now - this.lastTime) / 1000 : 0;
    this.lastTime = now;

    if (this.sim.isRunning && !this.sim.isPaused) {
      const step = Math.min(dt * this.speed * 2, 0.5);
      if (step > 0) {
        this.sim.step(step);
        this._updateUI();
      }
    }

    this.renderer.render();
    this.animId = requestAnimationFrame(t => this._loop(t));
  }

  async _loadAncientProcesses() {
    try {
      const res = await fetch('/api/ancient-processes');
      const result = await res.json();
      const list = document.getElementById('ancientList');

      if (!result.data || result.data.length === 0) {
        list.innerHTML = '<p class="loading-text">暂无工艺数据</p>';
        return;
      }

      list.innerHTML = result.data.map(p => `
        <div class="ancient-item" data-conc="${p.concentration}" data-temp="${p.temperature}" data-time="${p.soaking_time}">
          <div>
            <strong>${p.name}</strong>
            <span class="ancient-dynasty">${p.dynasty}</span>
          </div>
          <div class="ancient-desc">${p.description}</div>
        </div>
      `).join('');

      list.querySelectorAll('.ancient-item').forEach(item => {
        item.addEventListener('click', () => {
          if (this.sim.isRunning) return;
          const conc = parseFloat(item.dataset.conc);
          const temp = parseInt(item.dataset.temp);
          const time = parseInt(item.dataset.time);

          const $ = id => document.getElementById(id);
          $('concentration').value = conc;
          $('concentrationValue').textContent = conc.toFixed(1) + '%';
          $('temperature').value = temp;
          $('temperatureValue').textContent = temp + '\u00B0C';
          $('soakingTime').value = time;
          $('soakingTimeValue').textContent = time + ' \u5206\u949f';

          this.sim.setConcentration(conc);
          this.sim.setTemperature(temp);
          this.sim.setTotalTime(time);

          this._setStatus(`已加载: ${item.querySelector('strong').textContent}`);
        });
      });
    } catch (err) {
      console.error('加载古代工艺失败:', err);
      document.getElementById('ancientList').innerHTML = '<p class="loading-text">加载失败</p>';
    }
  }

  async _getRecommendations() {
    try {
      const season = document.getElementById('seasonSelect').value;
      const priority = document.getElementById('prioritySelect').value;
      const res = await fetch(`/api/analysis/recommendations?season=${season}&priority=${priority}`);
      const result = await res.json();

      const box = document.getElementById('analysisResult');
      const recs = result.data.recommendations;

      box.innerHTML = `
        <div style="margin-bottom:8px; color:#88aacc;">
          季节: ${season || '通用'} | 优先级: ${priority === 'effect' ? '效果优先' : priority === 'safety' ? '安全优先' : '综合平衡'}
        </div>
        ${recs.map(r => `
          <div class="rec-card">
            <h4>${r.name}</h4>
            <p>浓度: ${r.conc} | 温度: ${r.temp} | 时长: ${r.time}</p>
          </div>
        `).join('')}
      `;
    } catch (err) {
      console.error('获取推荐失败:', err);
    }
  }

  async _getComparison() {
    try {
      const res = await fetch('/api/analysis/compare');
      const result = await res.json();

      const box = document.getElementById('analysisResult');
      const data = result.data;

      if (data.count === 0 || data.all.length < 1) {
        box.innerHTML = '<p class="analysis-empty">暂无数据，请先保存几次模拟结果</p>';
        return;
      }

      box.innerHTML = `
        <div class="analysis-item"><span class="analysis-label">统计样本数</span><span class="analysis-value">${data.all.length} 次</span></div>
        <div class="analysis-item"><span class="analysis-label">平均防蛀效果</span><span class="analysis-value">${data.stats.avg_effect.toFixed(1)}%</span></div>
        <div class="analysis-item"><span class="analysis-label">平均残留毒性</span><span class="analysis-value">${data.stats.avg_toxicity.toFixed(1)}%</span></div>
        <div class="analysis-item"><span class="analysis-label">平均渗透深度</span><span class="analysis-value">${data.stats.avg_depth.toFixed(1)} mm</span></div>
        <div style="margin-top:10px; padding-top:8px; border-top:1px solid rgba(255,255,255,0.1);">
          <div style="color:#88aacc; margin-bottom:4px;">🏆 最佳效果工艺 #${data.best_effect.id}</div>
          <div style="font-size:0.78rem;">浓度: ${data.best_effect.conc}% | 温度: ${data.best_effect.temp}°C | 时长: ${data.best_effect.time}分钟</div>
          <div style="font-size:0.78rem; color:#43e97b;">效果: ${data.best_effect.value.toFixed(1)}%</div>
        </div>
        <div style="margin-top:10px;">
          <div style="color:#88aacc; margin-bottom:4px;">🌿 最低毒性工艺 #${data.lowest_toxicity.id}</div>
          <div style="font-size:0.78rem;">浓度: ${data.lowest_toxicity.conc}%</div>
          <div style="font-size:0.78rem; color:#66bbff;">毒性: ${data.lowest_toxicity.value.toFixed(1)}%</div>
        </div>
      `;
    } catch (err) {
      console.error('对比分析失败:', err);
    }
  }

  async _getStats() {
    try {
      const res = await fetch('/api/analysis/stats');
      const result = await res.json();
      const data = result.data;

      const box = document.getElementById('analysisResult');
      const tempGroups = data.by_temperature || [];

      box.innerHTML = `
        <div class="analysis-item"><span class="analysis-label">工艺总数</span><span class="analysis-value">${data.total_processes} 次</span></div>
        <div class="analysis-item"><span class="analysis-label">平均效果</span><span class="analysis-value">${data.averages.effect.toFixed(1)}%</span></div>
        <div class="analysis-item"><span class="analysis-label">平均毒性</span><span class="analysis-value">${data.averages.toxicity.toFixed(1)}%</span></div>
        <div class="analysis-item"><span class="analysis-label">平均深度</span><span class="analysis-value">${data.averages.depth.toFixed(1)} mm</span></div>
        ${tempGroups.length > 0 ? `
          <div style="margin-top:10px; padding-top:8px; border-top:1px solid rgba(255,255,255,0.1);">
            <div style="color:#88aacc; margin-bottom:6px;">📊 按温度分组统计</div>
            ${tempGroups.map(g => `
              <div style="font-size:0.78rem; margin:4px 0; display:flex; justify-content:space-between;">
                <span>${g.temp_range}</span>
                <span>n=${g.count}, 效果=${g.avg_effect.toFixed(0)}%</span>
              </div>
            `).join('')}
          </div>
        ` : ''}
      `;
    } catch (err) {
      console.error('获取统计失败:', err);
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  window.app = new App();
});
