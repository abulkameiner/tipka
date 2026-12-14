export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    next(err);
    return;
  }

  if (err instanceof ApiError) {
    const payload = {
      error: {
        code: err.code,
        message: err.message,
      },
    };

    if (err.details !== undefined) {
      payload.error.details = err.details;
      if (err.details.errors) payload.errors = err.details.errors;
    }

    res.status(err.status).json(payload);
    return;
  }

  if (err.type === "entity.parse.failed") {
    res.status(400).json({ error: { code: "INVALID_JSON", message: "Тело запроса содержит некорректный JSON." } });
    return;
  }

  if (err.type === "entity.too.large") {
    res.status(413).json({ error: { code: "PAYLOAD_TOO_LARGE", message: "Тело запроса слишком большое." } });
    return;
  }

  res.status(500).json({
    error: {
      code: "INTERNAL_ERROR",
      message: "Внутренняя ошибка сервера.",
    },
  });
}
