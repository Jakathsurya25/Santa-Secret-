export function notFoundHandler(req, res) {
  res.status(404).json({
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(err, _req, res, _next) {
  const status = err.statusCode || err.status || 500;
  const isServerErr = status >= 500;

  if (isServerErr && process.env.NODE_ENV !== 'test') {
    console.error('[API Error]', err);
  }

  // Malformed JSON request body
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: 'Invalid JSON request body.',
    });
  }

  // Mongoose duplicate key error
  if (err.code === 11000) {
    return res.status(409).json({
      error: 'A record with this unique value already exists.',
    });
  }

  return res.status(status).json({
    error: isServerErr ? 'Something went wrong on the server. Please try again.' : err.message,
    ...(err.details ? { details: err.details } : {}),
  });
}
