// Logs: timestamp METHOD URL STATUS DURATION
function requestLogger(req, res, next) {
  // Keep test output clean
  if (process.env.NODE_ENV === 'test') return next();

  const start = process.hrtime.bigint();

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
    console.log(
      `${new Date().toISOString()} ${req.method} ${req.originalUrl} ${res.statusCode} ${durationMs.toFixed(1)}ms`
    );
  });

  next();
}

module.exports = requestLogger;
