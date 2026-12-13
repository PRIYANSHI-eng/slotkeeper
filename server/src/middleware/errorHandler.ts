import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/AppError';

/** Runs when no route matched the request. */
export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(AppError.notFound(`Route ${req.method} ${req.path} does not exist.`));
};

/**
 * The single place where errors become HTTP responses.
 * Every error response has the shape: { error: { code, message, details? } }
 */
// Express recognises an error handler by its four arguments, so "_next" must stay.
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  // 1. Input that failed a Zod schema -> 400 with one entry per wrong field.
  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Some of the information sent is not valid.',
        details: err.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
        })),
      },
    });
    return;
  }

  // 2. Errors we raised on purpose.
  if (err instanceof AppError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message } });
    return;
  }

  // 3. The request body was not valid JSON (raised by express.json()).
  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({
      error: { code: 'INVALID_JSON', message: 'The request body is not valid JSON.' },
    });
    return;
  }

  // 4. Anything else is a bug. Log it, but do not leak details to the client.
  console.error(err);
  res.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: 'Something went wrong. Please try again.' },
  });
};
