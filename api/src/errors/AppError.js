/**
 * Base class of the errors the API expects and knows how to answer.
 * The error-handling middleware turns them into Problem Details responses (RFC 9457).
 */
export class AppError extends Error {
  /**
   * @param {object} params
   * @param {number} params.status HTTP status code.
   * @param {string} params.code Machine-readable error code (e.g. `NOT_FOUND`).
   * @param {string} params.title Short, human-readable summary of the problem type.
   * @param {string} [params.detail] Explanation specific to this occurrence, safe to show to the client.
   * @param {Array<{field: string, message: string}>} [params.errors] Invalid fields, for validation errors.
   */
  constructor({ status, code, title, detail, errors }) {
    super(detail ?? title);
    this.name = new.target.name;
    this.status = status;
    this.code = code;
    this.title = title;
    this.detail = detail;
    this.errors = errors;
  }
}

/** The request is malformed or one of its fields is invalid (400). */
export class ValidationError extends AppError {
  /**
   * @param {string} [detail]
   * @param {Array<{field: string, message: string}>} [errors]
   */
  constructor(detail = 'Some fields are invalid.', errors = []) {
    super({ status: 400, code: 'VALIDATION_ERROR', title: 'Validation failed', detail, errors });
  }
}

/** The request body is not valid JSON (400). */
export class InvalidJsonError extends AppError {
  constructor() {
    super({
      status: 400,
      code: 'INVALID_JSON',
      title: 'Invalid JSON',
      detail: 'The request body is not valid JSON.',
    });
  }
}

/** The client is not authenticated (401), or its credentials are wrong. */
export class UnauthorizedError extends AppError {
  /**
   * @param {string} [detail]
   * @param {string} [code] Specific code, e.g. `INVALID_CREDENTIALS`.
   */
  constructor(detail = 'Authentication is required.', code = 'UNAUTHORIZED') {
    super({ status: 401, code, title: 'Unauthorized', detail });
  }
}

/** The client is not allowed to perform the action (403): role, or request from another origin. */
export class ForbiddenError extends AppError {
  /**
   * @param {string} [detail]
   * @param {string} [code] Specific code, e.g. `FORBIDDEN_ORIGIN`.
   */
  constructor(detail = 'You are not allowed to perform this action.', code = 'FORBIDDEN') {
    super({ status: 403, code, title: 'Forbidden', detail });
  }
}

/** The resource or the route does not exist (404). */
export class NotFoundError extends AppError {
  /**
   * @param {string} [detail]
   * @param {string} [code] More specific code, e.g. `UNKNOWN_BARCODE`.
   */
  constructor(detail = 'The requested resource does not exist.', code = 'NOT_FOUND') {
    super({ status: 404, code, title: 'Not found', detail });
  }
}

/** The request conflicts with the current state of the resource (409). */
export class ConflictError extends AppError {
  /**
   * @param {string} [detail]
   * @param {string} [code] More specific code, e.g. `VERSION_CONFLICT`.
   * @param {Array<{field: string, message: string}>} [errors] Fields concerned, e.g. a name already used.
   */
  constructor(detail = 'The request conflicts with the current state of the resource.', code = 'CONFLICT', errors) {
    super({ status: 409, code, title: 'Conflict', detail, errors });
  }
}

/** The request body exceeds the size limit (413). */
export class PayloadTooLargeError extends AppError {
  constructor() {
    super({
      status: 413,
      code: 'PAYLOAD_TOO_LARGE',
      title: 'Payload too large',
      detail: 'The request body is too large.',
    });
  }
}

/** Valid input that breaks a business rule (422). */
export class BusinessRuleError extends AppError {
  /**
   * @param {string} detail
   * @param {string} [code]
   * @param {Array<{field: string, message: string}>} [errors] What is missing, e.g. the conditions of publication.
   */
  constructor(detail, code = 'BUSINESS_RULE_VIOLATION', errors) {
    super({ status: 422, code, title: 'Business rule violation', detail, errors });
  }
}

/** Too many attempts in a short time (429). The `Retry-After` header tells when to try again. */
export class TooManyRequestsError extends AppError {
  /** @param {string} [detail] */
  constructor(detail = 'Too many attempts. Try again later.') {
    super({ status: 429, code: 'TOO_MANY_REQUESTS', title: 'Too many requests', detail });
  }
}

/**
 * An external service (Open Pet Food Facts) gave no usable answer (502), no more requests can be sent to it for now
 * (503), or it did not answer in time (504). Nothing was saved.
 */
export class ExternalServiceError extends AppError {
  /**
   * @param {string} detail
   * @param {object} [params]
   * @param {502 | 503 | 504} [params.status]
   * @param {string} [params.code]
   */
  constructor(detail, { status = 502, code = 'EXTERNAL_SERVICE_UNAVAILABLE' } = {}) {
    const titles = { 502: 'Bad gateway', 503: 'Service unavailable', 504: 'Gateway timeout' };
    super({ status, code, title: titles[status], detail });
  }
}

/** The password reset link is invalid, expired or already used (400, RG-22). */
export class InvalidResetTokenError extends AppError {
  constructor() {
    super({
      status: 400,
      code: 'INVALID_RESET_TOKEN',
      title: 'Invalid reset link',
      detail: 'This reset link is invalid, has expired or has already been used.',
    });
  }
}

/**
 * The current password typed to change an email address or a password is wrong (400, RG-21). The member is logged
 * in: not a 401, which would mean that the session has ended.
 */
export class InvalidCurrentPasswordError extends AppError {
  constructor() {
    super({
      status: 400,
      code: 'INVALID_CURRENT_PASSWORD',
      title: 'Invalid current password',
      detail: 'The current password is incorrect.',
      errors: [{ field: 'currentPassword', message: 'The current password is incorrect.' }],
    });
  }
}
