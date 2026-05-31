const { runQuery, getQuery, allQuery } = require('../db/index');
const { success, paginate } = require('../utils/response');

async function createProcess(req, res, next) {
  try {
    const {
      concentration, temperature, soaking_time,
      preservation_effect, residual_toxicity,
      avg_penetration_depth, max_penetration_depth
    } = req.body;

    const result = await runQuery(
      `INSERT INTO processes
       (concentration, temperature, soaking_time, preservation_effect, residual_toxicity,
        avg_penetration_depth, max_penetration_depth)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        concentration, temperature || 25, soaking_time,
        preservation_effect || 0, residual_toxicity || 0,
        avg_penetration_depth || 0, max_penetration_depth || 0
      ]
    );

    const process = await getQuery('SELECT * FROM processes WHERE id = ?', [result.lastID]);
    res.json(success(process, '工艺参数保存成功'));
  } catch (err) {
    next(err);
  }
}

async function getProcesses(req, res, next) {
  try {
    const page = parseInt(req.query.page) || 1;
    const pageSize = parseInt(req.query.pageSize) || 20;
    const offset = (page - 1) * pageSize;

    const rows = await allQuery(
      'SELECT * FROM processes ORDER BY created_at DESC LIMIT ? OFFSET ?',
      [pageSize, offset]
    );

    const totalResult = await getQuery('SELECT COUNT(*) as count FROM processes');
    const total = totalResult.count;

    res.json(success(paginate(rows, page, pageSize, total), '获取列表成功'));
  } catch (err) {
    next(err);
  }
}

async function getProcess(req, res, next) {
  try {
    const { id } = req.params;
    const process = await getQuery('SELECT * FROM processes WHERE id = ?', [id]);

    if (!process) {
      return res.status(404).json({
        success: false,
        error: '记录不存在',
        code: 'NOT_FOUND'
      });
    }

    res.json(success(process, '获取成功'));
  } catch (err) {
    next(err);
  }
}

async function deleteProcess(req, res, next) {
  try {
    const { id } = req.params;
    await runQuery('DELETE FROM snapshots WHERE process_id = ?', [id]);
    const result = await runQuery('DELETE FROM processes WHERE id = ?', [id]);

    if (result.changes === 0) {
      return res.status(404).json({
        success: false,
        error: '记录不存在',
        code: 'NOT_FOUND'
      });
    }

    res.json(success({ deleted: result.changes }, '删除成功'));
  } catch (err) {
    next(err);
  }
}

async function updateProcessFinal(req, res, next) {
  try {
    const { id } = req.params;
    const { preservation_effect, residual_toxicity, avg_penetration_depth, max_penetration_depth } = req.body;

    await runQuery(
      `UPDATE processes SET
        preservation_effect = ?, residual_toxicity = ?,
        avg_penetration_depth = ?, max_penetration_depth = ?
       WHERE id = ?`,
      [preservation_effect, residual_toxicity, avg_penetration_depth, max_penetration_depth, id]
    );

    const process = await getQuery('SELECT * FROM processes WHERE id = ?', [id]);
    res.json(success(process, '更新成功'));
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createProcess,
  getProcesses,
  getProcess,
  deleteProcess,
  updateProcessFinal
};
