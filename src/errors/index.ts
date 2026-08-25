import { GraphQLError } from 'graphql';

export interface FieldError {
  field: string;
  message: string;
}

export class NotFoundError extends GraphQLError {
  constructor(message: string, resourceName?: string, resourceId?: string) {
    super(message, {
      extensions: {
        code: 'NOT_FOUND',
        http: { status: 404 },
        resource: resourceName,
        resourceId,
      },
    });
    Object.setPrototypeOf(this, NotFoundError.prototype);
  }
}

export class ValidationError extends GraphQLError {
  constructor(message: string, errors?: FieldError[]) {
    super(message, {
      extensions: {
        code: 'BAD_USER_INPUT',
        http: { status: 400 },
        fieldErrors: errors ?? [],
      },
    });
    Object.setPrototypeOf(this, ValidationError.prototype);
  }
}

export class ConflictError extends GraphQLError {
  constructor(message: string) {
    super(message, {
      extensions: {
        code: 'CONFLICT',
        http: { status: 409 },
      },
    });
    Object.setPrototypeOf(this, ConflictError.prototype);
  }
}

export class DatabaseError extends GraphQLError {
  constructor(message: string) {
    super(message, {
      extensions: {
        code: 'INTERNAL_SERVER_ERROR',
        http: { status: 500 },
      },
    });
    Object.setPrototypeOf(this, DatabaseError.prototype);
  }
}
