export class AppError extends Error {
  constructor(message, { code = 'APP_ERROR', status = 500, cause } = {}) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.status = status;
    if (cause) this.cause = cause;
  }
}

export class RetryableError extends AppError {
  constructor(message, opts = {}) {
    super(message, { ...opts, code: opts.code || 'RETRYABLE' });
    this.name = 'RetryableError';
    this.retryable = true;
  }
}
