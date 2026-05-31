function errorHandler(err, req, res, next) {
  console.error('[ERROR]', err.message);
  console.error(err.stack);

  const status = err.status || 500;
  const message = status >= 500 ? '服务器内部错误' : err.message;

  res.status(status).json({
    success: false,
    error: message,
    code: err.code || 'INTERNAL_ERROR'
  });
}

function notFound(req, res, next) {
  res.status(404).json({
    success: false,
    error: '接口不存在',
    code: 'NOT_FOUND'
  });
}

module.exports = {
  errorHandler,
  notFound
};
