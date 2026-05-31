const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const DB_DIR = path.join(__dirname, '../../../data');
const DB_PATH = process.env.DB_PATH || path.join(DB_DIR, 'bamboo_preservation.db');

if (!fs.existsSync(DB_DIR)) {
  fs.mkdirSync(DB_DIR, { recursive: true });
}

let dbInstance = null;

function getDb() {
  if (!dbInstance) {
    dbInstance = new sqlite3.Database(DB_PATH, (err) => {
      if (err) {
        console.error('[DB] 数据库连接失败:', err.message);
        throw err;
      }
      console.log('[DB] 已连接到SQLite数据库:', DB_PATH);
    });
  }
  return dbInstance;
}

function closeDb() {
  if (dbInstance) {
    dbInstance.close((err) => {
      if (err) console.error('[DB] 关闭失败:', err.message);
      else console.log('[DB] 数据库连接已关闭');
    });
    dbInstance = null;
  }
}

function runQuery(sql, params = []) {
  return new Promise((resolve, reject) => {
    getDb().run(sql, params, function(err) {
      if (err) reject(err);
      else resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

function getQuery(sql, params = []) {
  return new Promise((resolve, reject) => {
    getDb().get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

function allQuery(sql, params = []) {
  return new Promise((resolve, reject) => {
    getDb().all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

module.exports = {
  getDb,
  closeDb,
  runQuery,
  getQuery,
  allQuery
};
