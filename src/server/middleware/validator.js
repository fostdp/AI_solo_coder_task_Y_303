function validateProcess(req, res, next) {
  const { concentration, soaking_time } = req.body;
  const errors = [];

  if (typeof concentration !== 'number' || concentration < 1 || concentration > 20) {
    errors.push('药液浓度必须在1-20%之间');
  }
  if (typeof soaking_time !== 'number' || soaking_time < 30 || soaking_time > 360) {
    errors.push('浸泡时间必须在30-360分钟之间');
  }

  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      error: '参数验证失败',
      details: errors
    });
  }

  next();
}

function validateSnapshot(req, res, next) {
  const { process_id, timestamp } = req.body;
  const errors = [];

  if (!process_id || process_id < 1) {
    errors.push('无效的process_id');
  }
  if (typeof timestamp !== 'number' || timestamp < 0) {
    errors.push('时间戳必须非负');
  }

  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      error: '参数验证失败',
      details: errors
    });
  }

  next();
}

module.exports = {
  validateProcess,
  validateSnapshot
};
