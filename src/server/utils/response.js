function success(data, message = '成功') {
  return {
    success: true,
    message,
    data,
    timestamp: new Date().toISOString()
  };
}

function fail(error, code = 'VALIDATION_ERROR', status = 400) {
  const err = new Error(error);
  err.status = status;
  err.code = code;
  return err;
}

function paginate(rows, page, pageSize, total) {
  return {
    items: rows,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize)
    }
  };
}

module.exports = {
  success,
  fail,
  paginate
};
