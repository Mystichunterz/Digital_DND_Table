// HTTP-aware errors plus the API's fallback and error middleware. Every
// error response is JSON shaped `{ message }`.

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

export const badRequest = (message) => new HttpError(400, message);
export const notFound = (message) => new HttpError(404, message);

const INTERNAL_ERROR_MESSAGE = "Internal server error.";

// body-parser errors carry a status and a machine-readable `type`; the two
// common ones get a stable message instead of the parser's own wording.
const BODY_PARSER_MESSAGES = {
  "entity.parse.failed": "Request body is not valid JSON.",
  "entity.too.large": "Request body is too large.",
};

// multer reports violations by `code` and sets no HTTP status. Everything it
// rejects is the request's fault; only an oversized file is a 413.
const MULTER_STATUSES = { LIMIT_FILE_SIZE: 413 };

const isErrorStatus = (status) =>
  Number.isInteger(status) && status >= 400 && status <= 599;

// The status an error asks for, or 500 when it does not ask for one: an
// error nobody classified is a server bug, not a bad request.
export const statusForError = (error) => {
  const explicit = [error?.status, error?.statusCode].find(isErrorStatus);

  if (explicit) {
    return explicit;
  }

  if (error?.name === "MulterError") {
    return MULTER_STATUSES[error.code] ?? 400;
  }

  return 500;
};

const messageForError = (error, status) => {
  // Unexpected failures can mention paths or SQL; only errors raised on
  // purpose get to speak to the client.
  if (status >= 500 && !(error instanceof HttpError)) {
    return INTERNAL_ERROR_MESSAGE;
  }

  const known = BODY_PARSER_MESSAGES[error?.type];

  if (known) {
    return known;
  }

  return typeof error?.message === "string" && error.message
    ? error.message
    : "Unknown API error.";
};

export const notFoundHandler = (request, response) => {
  response
    .status(404)
    .json({ message: `Not found: ${request.method} ${request.path}` });
};

export const createErrorHandler =
  ({ logger = console } = {}) =>
  // Express recognises error middleware by its four parameters.
  (error, request, response, next) => {
    if (response.headersSent) {
      next(error);
      return;
    }

    const status = statusForError(error);

    if (status >= 500) {
      logger.error(
        `[api] ${request.method} ${request.originalUrl} failed:`,
        error,
      );
    }

    response.status(status).json({ message: messageForError(error, status) });
  };
