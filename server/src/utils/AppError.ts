/**
 * An error we raise on purpose, with an HTTP status and a short code.
 * The error handler turns it into a JSON response, so every error the
 * API sends has the same shape.
 */
export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'AppError';
  }

  static badRequest(code: string, message: string) {
    return new AppError(400, code, message);
  }

  static unauthorized(message = 'Please log in to continue.') {
    return new AppError(401, 'UNAUTHORIZED', message);
  }

  static notFound(message = 'Not found.') {
    return new AppError(404, 'NOT_FOUND', message);
  }

  static conflict(code: string, message: string) {
    return new AppError(409, code, message);
  }
}
