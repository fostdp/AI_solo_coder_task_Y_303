const { getDb, runQuery } = require('./index');

const TABLES = {
  processes: `
    CREATE TABLE IF NOT EXISTS processes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      concentration REAL NOT NULL,
      temperature REAL DEFAULT 25,
      soaking_time INTEGER NOT NULL,
      preservation_effect REAL NOT NULL,
      residual_toxicity REAL NOT NULL,
      avg_penetration_depth REAL DEFAULT 0,
      max_penetration_depth REAL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `,
  snapshots: `
    CREATE TABLE IF NOT EXISTS snapshots (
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
    )
  `,
  ancient_processes: `
    CREATE TABLE IF NOT EXISTS ancient_processes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      dynasty TEXT,
      concentration REAL NOT NULL,
      temperature REAL DEFAULT 25,
      soaking_time INTEGER NOT NULL,
      material TEXT,
      description TEXT,
      reference TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `
};

const INDEXES = [
  'CREATE INDEX IF NOT EXISTS idx_snapshots_process_id ON snapshots(process_id)',
  'CREATE INDEX IF NOT EXISTS idx_processes_created ON processes(created_at)',
  'CREATE INDEX IF NOT EXISTS idx_snapshots_timestamp ON snapshots(timestamp)'
];

const ANCIENT_SEED = [
  {
    name: '夏季热水浸渍法',
    dynasty: '唐代',
    concentration: 8.0,
    temperature: 65,
    soaking_time: 180,
    material: '草木灰 + 石灰',
    description: '《营造法式》记载的夏季竹材处理工艺，利用高温加速药液渗透',
    reference: '李诫《营造法式》卷十六'
  },
  {
    name: '春秋常温浸泡',
    dynasty: '宋代',
    concentration: 6.0,
    temperature: 20,
    soaking_time: 300,
    material: '天然单宁酸',
    description: '春秋季节常温浸渍，时长三昼夜以上',
    reference: '《天工开物》中篇'
  },
  {
    name: '冬季浓药处理',
    dynasty: '明代',
    concentration: 12.0,
    temperature: 10,
    soaking_time: 360,
    material: '五倍子 + 明矾',
    description: '低温时提高药液浓度补偿扩散速率',
    reference: '《鲁班经匠家镜》'
  },
  {
    name: '快速应急处理',
    dynasty: '清代',
    concentration: 15.0,
    temperature: 70,
    soaking_time: 60,
    material: '硫磺 + 石灰乳',
    description: '紧急工程用快速防蛀处理',
    reference: '《工程做法则例》'
  }
];

async function initDatabase() {
  const db = getDb();

  console.log('[DB] 初始化数据表...');
  for (const [name, sql] of Object.entries(TABLES)) {
    await runQuery(sql);
    console.log(`[DB] 表 ${name} 就绪`);
  }

  console.log('[DB] 创建索引...');
  for (const idx of INDEXES) {
    await runQuery(idx);
  }

  console.log('[DB] 植入古代工艺种子数据...');
  for (const proc of ANCIENT_SEED) {
    try {
      await runQuery(
        `INSERT OR IGNORE INTO ancient_processes
         (name, dynasty, concentration, temperature, soaking_time, material, description, reference)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [proc.name, proc.dynasty, proc.concentration, proc.temperature, proc.soaking_time,
         proc.material, proc.description, proc.reference]
      );
    } catch (e) {
      console.log(`[DB] ${proc.name} 已存在`);
    }
  }

  console.log('[DB] 数据库初始化完成');
}

module.exports = {
  initDatabase,
  TABLES,
  ANCIENT_SEED
};
