const errorHandler = (err, req, res, next) => {
  const statusCode = err.status || err.statusCode || (err.code === 'LIMIT_FILE_SIZE' ? 400 : 500);
  const isServerError = statusCode >= 500;

  res.status(statusCode).json({
    message: err.code === 'LIMIT_FILE_SIZE'
      ? 'Uploaded file exceeds the 5 MB limit.'
      : process.env.NODE_ENV === 'production' && isServerError
        ? 'Internal server error.'
      : err.message || 'Internal server error',
    stack: process.env.NODE_ENV === 'production' || isServerError ? undefined : err.stack,
  });
  if (isServerError) console.error(err);
};

export default errorHandler;
