function errorHttp(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function notFoundHandler(req, res) {
  res.status(404).json({
    status: "error",
    message: "Endpoint tidak ditemukan",
    data: null,
  });
}

function errorHandler(err, req, res, next) {
  console.error(err);

  if (err instanceof SyntaxError && err.status === 400) {
    return res.status(400).json({
      status: "error",
      message: "Format JSON tidak valid",
      data: null,
    });
  }

  const status =
    err.status && err.status >= 400 && err.status < 600 ? err.status : 500;
  res.status(status).json({
    status: "error",
    message: status === 500 ? "Terjadi kesalahan pada server" : err.message,
    data: null,
  });
}

module.exports = {
  notFoundHandler,
  errorHandler,
  errorHttp,
};
