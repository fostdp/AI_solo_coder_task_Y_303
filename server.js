const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = 3002;

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));

const db = new sqlite3.Database('./bamboo_preservation.db', (err) => {
  if (err) {
    console.error('\u6570\u636e\u5e93\u8fde\u63a5\u5931\u8d25:', err.message);
  } else {
    console.log('\u5df2\u8fde\u63a5\u5230SQLite\u6570\u636e\u5e93');
    initDatabase();
  }
});

function initDatabase() {
  db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS processes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      concentration REAL NOT NULL,
      temperature REAL DEFAULT 25,
      soaking_time INTEGER NOT NULL,
      preservation_effect REAL NOT NULL,
      residual_toxicity REAL NOT NULL,
      avg_penetration_depth REAL DEFAULT 0,
      max_penetration_depth REAL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      process_id INTEGER NOT NULL,
      timestamp REAL NOT NULL,
      temperature REAL DEFAULT 25,
      avg_concentration REAL DEFAULT 0,
      penetration_ratio REAL DEFAULT 0,
      penetration_depth REAL DEFAULT 0,
      max_penetration_depth REAL DEFAULT 0,
      egg_survival REAL DEFAULT 100,
      preservation_effect REAL DEFAULT 0,
      residual_toxicity REAL DEFAULT 0,
      diffusion_coefficient REAL DEFAULT 0,
      insecticide_rate REAL DEFAULT 0,
      time_factor REAL DEFAULT 0,
      depth_profile TEXT DEFAULT '[]',
      FOREIGN KEY (process_id) REFERENCES processes(id) ON DELETE CASCADE
    )`);

    db.run(`ALTER TABLE processes ADD COLUMN temperature REAL DEFAULT 25`, (err) => {});
    db.run(`ALTER TABLE processes ADD COLUMN avg_penetration_depth REAL DEFAULT 0`, (err) => {});
    db.run(`ALTER TABLE processes ADD COLUMN max_penetration_depth REAL DEFAULT 0`, (err) => {});
    db.run(`ALTER TABLE snapshots ADD COLUMN max_penetration_depth REAL DEFAULT 0`, (err) => {});
    db.run(`ALTER TABLE snapshots ADD COLUMN insecticide_rate REAL DEFAULT 0`, (err) => {});
    db.run(`ALTER TABLE snapshots ADD COLUMN depth_profile TEXT DEFAULT '[]'`, (err) => {});

    console.log('\u6570\u636e\u5e93\u8868\u521d\u59cb\u5316\u5b8c\u6210');
  });
}

app.post('/api/processes', (req, res) => {
  const {
    concentration, temperature, soaking_time,
    preservation_effect, residual_toxicity,
    avg_penetration_depth, max_penetration_depth
  } = req.body;

  const stmt = db.prepare(`INSERT INTO processes
    (concentration, temperature, soaking_time, preservation_effect, residual_toxicity,
     avg_penetration_depth, max_penetration_depth)
    VALUES (?, ?, ?, ?, ?, ?, ?)`);

  stmt.run([
    concentration,
    temperature || 25,
    soaking_time,
    preservation_effect,
    residual_toxicity,
    avg_penetration_depth || 0,
    max_penetration_depth || 0
  ], function(err) {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json({ id: this.lastID, message: '\u5de5\u827a\u53c2\u6570\u4fdd\u5b58\u6210\u529f' });
  });
  stmt.finalize();
});

app.post('/api/snapshots', (req, res) => {
  const {
    process_id, timestamp, temperature,
    avg_concentration, penetration_ratio, penetration_depth, max_penetration_depth,
    egg_survival, preservation_effect, residual_toxicity,
    diffusion_coefficient, insecticide_rate, time_factor, depth_profile
  } = req.body;

  const stmt = db.prepare(`INSERT INTO snapshots
    (process_id, timestamp, temperature, avg_concentration, penetration_ratio,
     penetration_depth, max_penetration_depth, egg_survival, preservation_effect,
     residual_toxicity, diffusion_coefficient, insecticide_rate, time_factor, depth_profile)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);

  stmt.run([
    process_id, timestamp, temperature || 25,
    avg_concentration || 0, penetration_ratio || 0,
    penetration_depth || 0, max_penetration_depth || 0,
    egg_survival || 100, preservation_effect || 0, residual_toxicity || 0,
    diffusion_coefficient || 0, insecticide_rate || 0, time_factor || 0,
    depth_profile || '[]'
  ], function(err) {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json({ id: this.lastID, message: '\u5feb\u7167\u4fdd\u5b58\u6210\u529f' });
  });
  stmt.finalize();
});

app.get('/api/processes', (req, res) => {
  const limit = parseInt(req.query.limit) || 20;
  db.all(`SELECT * FROM processes ORDER BY created_at DESC LIMIT ?`, [limit], (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json(rows);
  });
});

app.get('/api/processes/:id', (req, res) => {
  db.get(`SELECT * FROM processes WHERE id = ?`, [req.params.id], (err, row) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    if (!row) {
      res.status(404).json({ error: '\u8bb0\u5f55\u4e0d\u5b58\u5728' });
      return;
    }
    res.json(row);
  });
});

app.get('/api/processes/:id/snapshots', (req, res) => {
  db.all(
    `SELECT id, process_id, timestamp, temperature, avg_concentration,
            penetration_ratio, penetration_depth, max_penetration_depth,
            egg_survival, preservation_effect, residual_toxicity,
            diffusion_coefficient, insecticide_rate, time_factor
     FROM snapshots WHERE process_id = ? ORDER BY timestamp ASC`,
    [req.params.id],
    (err, rows) => {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      res.json(rows);
    }
  );
});

app.get('/api/processes/:id/depth-profile', (req, res) => {
  const snapId = parseInt(req.query.snapshot_id);
  if (!snapId) {
    return res.status(400).json({ error: '\u7f3a\u5c11snapshot_id\u53c2\u6570' });
  }
  db.get(
    `SELECT depth_profile FROM snapshots WHERE id = ? AND process_id = ?`,
    [snapId, req.params.id],
    (err, row) => {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      if (!row) {
        res.status(404).json({ error: '\u5feb\u7167\u4e0d\u5b58\u5728' });
        return;
      }
      try {
        res.json(JSON.parse(row.depth_profile));
      } catch (e) {
        res.json([]);
      }
    }
  );
});

app.delete('/api/processes/:id', (req, res) => {
  db.run(`DELETE FROM snapshots WHERE process_id = ?`, [req.params.id], (err) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    db.run(`DELETE FROM processes WHERE id = ?`, [req.params.id], function(err) {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      res.json({ message: '\u5220\u9664\u6210\u529f', deletedCount: this.changes });
    });
  });
});

app.listen(PORT, () => {
  console.log(`\u670d\u52a1\u5668\u8fd0\u884c\u5728 http://localhost:${PORT}`);
});
