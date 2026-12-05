import type { ErrorRequestHandler, Response } from 'express';
import { ZodError } from 'zod';

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fields?: Record<string, string>,
  ) {
    super(message);
  }
}

export function success(response: Response, data: unknown, status = 200) {
  return response.status(status).json({ success: true, data });
}

export function databaseError(
  error: unknown,
  code: string,
  constraint: string,
): boolean {
  if (!(error instanceof Error)) return false;
  const details = error as Error & { code?: string; constraint?: string };
  return (
    (details.code === code && details.constraint === constraint) ||
    databaseError(error.cause, code, constraint)
  );
}

export const handleError: ErrorRequestHandler = (
  error: unknown,
  _request,
  response,
  next,
) => {
  if (response.headersSent) {
    next(error);
    return;
  }

  let result: ApiError;
  if (error instanceof ZodError) {
    const fields: Record<string, string> = {};
    for (const issue of error.issues) {
      const name = issue.path.join('.') || 'form';
      if (!Object.hasOwn(fields, name))
        Object.defineProperty(fields, name, {
          value: issue.message,
          enumerable: true,
        });
    }
    result = new ApiError(
      400,
      'VALIDATION_ERROR',
      error.issues[0]?.message ?? 'Check the submitted data.',
      fields,
    );
  } else if (error instanceof ApiError) {
    result = error;
  } else if (
    typeof error === 'object' &&
    error !== null &&
    'type' in error &&
    error.type === 'entity.parse.failed'
  ) {
    result = new ApiError(
      400,
      'INVALID_JSON',
      'Enter a valid JSON request body.',
    );
  } else if (
    typeof error === 'object' &&
    error !== null &&
    'type' in error &&
    error.type === 'entity.too.large'
  ) {
    result = new ApiError(
      413,
      'PAYLOAD_TOO_LARGE',
      'The request body is too large.',
    );
  } else {
    console.error('Unexpected API error.');
    result = new ApiError(
      500,
      'INTERNAL_ERROR',
      'Something went wrong. Please try again.',
    );
  }

  response.status(result.status).json({
    success: false,
    error: {
      code: result.code,
      message: result.message,
      ...(result.fields && { fields: result.fields }),
    },
  });
};
