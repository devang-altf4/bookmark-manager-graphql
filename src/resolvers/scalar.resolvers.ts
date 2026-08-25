import { GraphQLScalarType, Kind } from 'graphql';
import { ValidationError } from '../errors';

export const dateTimeScalar = new GraphQLScalarType({
  name: 'DateTime',
  description: 'A date-time string in ISO 8601 format or timestamp',
  serialize(value: unknown): string {
    if (value instanceof Date) {
      return value.toISOString();
    }
    if (typeof value === 'string') {
      const date = new Date(value);
      if (!isNaN(date.getTime())) {
        return date.toISOString();
      }
    }
    if (typeof value === 'number') {
      const date = new Date(value);
      if (!isNaN(date.getTime())) {
        return date.toISOString();
      }
    }
    throw new ValidationError('DateTime scalar serialization expected a Date, valid ISO date string, or timestamp');
  },
  parseValue(value: unknown): Date {
    if (typeof value === 'string' || typeof value === 'number') {
      const date = new Date(value);
      if (!isNaN(date.getTime())) {
        return date;
      }
    }
    throw new ValidationError('DateTime scalar parsing expected a valid date string or timestamp');
  },
  parseLiteral(ast): Date {
    if (ast.kind === Kind.STRING) {
      const date = new Date(ast.value);
      if (!isNaN(date.getTime())) {
        return date;
      }
    }
    if (ast.kind === Kind.INT) {
      const timestamp = parseInt(ast.value, 10);
      const date = new Date(timestamp);
      if (!isNaN(date.getTime())) {
        return date;
      }
    }
    throw new ValidationError('Invalid DateTime literal (must be an ISO 8601 string or numeric timestamp)');
  },
});
