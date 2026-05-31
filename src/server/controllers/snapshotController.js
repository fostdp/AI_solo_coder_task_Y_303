const { runQuery, getQuery, allQuery } = require('../db/index');
const { success } = require('../utils/response');

async function createSnapshot(req, res, next) {
  try {
    const {
      process_id, timestamp, temperature,
      avg_concentration, penetration_ratio,
      penetration_depth, max_penetration_depth,
      egg_survival, preservation_effect, residual_toxicity,
      diffusion_coefficient, insecticide_rate, time_factor,
      depth_profile
    } = req.body;

    const result = await runQuery(
      `INSERT INTO snapshots
       (process_id, timestamp, temperature, avg_concentration, penetration_ratio,
        penetration_depth, max_penetration_depth, egg_survival, preservation_effect,
        residual_toxicity, diffusion_coefficient, insecticide_rate, time_factor, depth_profile)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        process_id, timestamp, temperature || 25,
        avg_concentration || 0, penetration_ratio || 0,
        penetration_depth || 0, max_penetration_depth || 0,
        egg_survival || 100, preservation_effect || 0, residual_toxicity || 0,
        diffusion_coefficient || 0, insecticide_rate || 0, time_factor || 0,
        depth_profile || '[]'
      ]
    );

    const snapshot = await getQuery(
      `SELECT id, process_id, timestamp, temperature, avg_concentration,
              penetration_ratio, penetration_depth, max_penetration_depth,
              egg_survival, preservation_effect, residual_toxicity,
              diffusion_coefficient, insecticide_rate, time_factor
       FROM snapshots WHERE id = ?`,
      [result.lastID]
    );

    res.json(success(snapshot, '快照保存成功'));
  } catch (err) {
    next(err);
  }
}

async function getSnapshots(req, res, next) {
  try {
    const { id } = req.params;

    const snapshots = await allQuery(
      `SELECT id, process_id, timestamp, temperature, avg_concentration,
              penetration_ratio, penetration_depth, max_penetration_depth,
              egg_survival, preservation_effect, residual_toxicity,
              diffusion_coefficient, insecticide_rate, time_factor
       FROM snapshots WHERE process_id = ? ORDER BY timestamp ASC`,
      [id]
    );

    res.json(snapshots);
  } catch (err) {
    next(err);
  }
}

async function getDepthProfile(req, res, next) {
  try {
    const { id } = req.params;
    const snapshot_id = parseInt(req.query.snapshot_id);

    if (!snapshot_id) {
      const snapshot = await getQuery(
        'SELECT id FROM snapshots WHERE process_id = ? ORDER BY timestamp DESC LIMIT 1',
        [id]
      );
      if (!snapshot) {
        return res.status(404).json({ success: false, error: '无快照数据' });
      }
      return getDepthProfile(req, res, next);
    }

    const row = await getQuery(
      'SELECT depth_profile FROM snapshots WHERE id = ? AND process_id = ?',
      [snapshot_id, id]
    );

    if (!row) {
      return res.status(404).json({ success: false, error: '快照不存在' });
    }

    try {
      const profile = JSON.parse(row.depth_profile);
      res.json(success(profile, '获取深度剖面成功'));
    } catch (e) {
      res.json(success([], '无深度数据'));
    }
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createSnapshot,
  getSnapshots,
  getDepthProfile
};
