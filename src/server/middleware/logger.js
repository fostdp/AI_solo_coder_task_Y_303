function logger(req, res, next) {
  const start = Date.now();
  const { method, url } = req;

  res.on('finish', () => {
    const duration = Date.now() - start;
    const { statusCode } = res;
    const color = statusCode >= 400 ? '\x1b[31m' : statusCode >= 300 ? '\x1b[33m' : '\x1b[32m';
    console.log(
      `[LOG] ${new Date().toISOString()} ${method} ${url} ` +
      `${color}${statusCode}\x1b[0m ${duration}ms`
    );
  });

  next();
}

module.exports = logger;
