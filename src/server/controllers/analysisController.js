const { getQuery, allQuery } = require('../db/index');
const { success } = require('../utils/response');

async function getAncientProcesses(req, res, next) {
  try {
    const rows = await allQuery('SELECT * FROM ancient_processes ORDER BY id');
    res.json(success(rows, '获取古代工艺库成功'));
  } catch (err) {
    next(err);
  }
}

async function compareProcesses(req, res, next) {
  try {
    const rows = await allQuery(
      `SELECT p.*,
        (SELECT COUNT(*) FROM snapshots s WHERE s.process_id = p.id) as snapshot_count
       FROM processes p ORDER BY p.created_at DESC LIMIT 10`
    );

    if (rows.length < 1) {
      return res.json(success({
        count: rows.length,
        comparison: '数据不足，无法对比'
      }, '暂无足够对比数据'));
    }

    const stats = {
      avg_effect: rows.reduce((s, r) => s + r.preservation_effect, 0) / rows.length,
      avg_toxicity: rows.reduce((s, r) => s + r.residual_toxicity, 0) / rows.length,
      avg_depth: rows.reduce((s, r) => s + (r.max_penetration_depth || 0), 0) / rows.length,
      total: rows.length
    };

    const bestEffect = rows.reduce((best, r) =>
      r.preservation_effect > best.preservation_effect ? r : best, rows[0]);

    const lowestToxicity = rows.reduce((low, r) =>
      r.residual_toxicity < low.residual_toxicity ? r : low, rows[0]);

    res.json(success({
      stats,
      best_effect: {
        id: bestEffect.id,
        concentration: bestEffect.concentration,
        temperature: bestEffect.temperature,
        time: bestEffect.soaking_time,
        value: bestEffect.preservation_effect
      },
      lowest_toxicity: {
        id: lowestToxicity.id,
        concentration: lowestToxicity.concentration,
        value: lowestToxicity.residual_toxicity
      },
      all: rows.map(r => ({
        id: r.id,
        conc: r.concentration,
        temp: r.temperature,
        time: r.soaking_time,
        effect: r.preservation_effect,
        toxicity: r.residual_toxicity,
        depth: r.max_penetration_depth
      }))
    }, '分析完成'));
  } catch (err) {
    next(err);
  }
}

async function getRecommendations(req, res, next) {
  try {
    const { season, priority } = req.query;

    let recommendations = [];

    if (season === 'summer') {
      recommendations = [
        { name: '夏季热水浸渍法', conc: '6-8%', temp: '60-70°C', time: '120-180分钟' },
        { name: '高温快速处理', conc: '10%', temp: '75°C', time: '90分钟' }
      ];
    } else if (season === 'winter') {
      recommendations = [
        { name: '冬季浓药浸渍', conc: '12-15%', temp: '10-15°C', time: '300-360分钟' },
        { name: '时长补偿法', conc: '8%', temp: '10°C', time: '360分钟' }
      ];
    } else {
      recommendations = [
        { name: '春秋标准工艺', conc: '5-7%', temp: '20-25°C', time: '180-240分钟' },
        { name: '平衡型处理', conc: '6%', temp: '25°C', time: '180分钟' }
      ];
    }

    if (priority === 'effect') {
      recommendations = recommendations.sort(() => -1);
    } else if (priority === 'safety') {
      recommendations = recommendations.sort(() => 1);
    }

    res.json(success({
      season: season || 'default',
      priority: priority || 'balance',
      recommendations
    }, '获取推荐成功'));
  } catch (err) {
    next(err);
  }
}

async function getStats(req, res, next) {
  try {
    const total = await getQuery('SELECT COUNT(*) as count FROM processes');
    const avg = await getQuery(
      `SELECT AVG(preservation_effect) as avg_effect,
              AVG(residual_toxicity) as avg_toxicity,
              AVG(max_penetration_depth) as avg_depth
       FROM processes`
    );

    const byTemp = await allQuery(
      `SELECT
        CASE
          WHEN temperature < 20 THEN '低温(<20°C)'
          WHEN temperature < 40 THEN '常温(20-40°C)'
          WHEN temperature < 60 THEN '中温(40-60°C)'
          ELSE '高温(>60°C)'
        END as temp_range,
        COUNT(*) as count,
        AVG(preservation_effect) as avg_effect
       FROM processes
       GROUP BY temp_range
       ORDER BY MIN(temperature)`
    );

    res.json(success({
      total_processes: total.count,
      averages: {
        effect: avg.avg_effect || 0,
        toxicity: avg.avg_toxicity || 0,
        depth: avg.avg_depth || 0
      },
      by_temperature: byTemp
    }, '统计成功'));
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getAncientProcesses,
  compareProcesses,
  getRecommendations,
  getStats
};
