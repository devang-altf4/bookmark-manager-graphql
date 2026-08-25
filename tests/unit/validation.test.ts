import { describe, expect, it } from 'bun:test';
import {
  createFolderSchema,
  createBookmarkSchema,
  updateBookmarkSchema,
  paginationSchema,
  validateInput,
} from '../../src/validators';
import { ValidationError } from '../../src/errors';
import { dateTimeScalar } from '../../src/resolvers/scalar.resolvers';
import { Kind } from 'graphql';

describe('Input Validation Unit Tests', () => {
  describe('Folder Validation', () => {
    it('accepts valid folder name', () => {
      const valid = validateInput(createFolderSchema, { name: 'Tech Articles' });
      expect(valid.name).toBe('Tech Articles');
    });

    it('rejects empty folder name', () => {
      expect(() => validateInput(createFolderSchema, { name: '' })).toThrow(ValidationError);
    });

    it('rejects whitespace-only folder name', () => {
      expect(() => validateInput(createFolderSchema, { name: '    ' })).toThrow(ValidationError);
    });

    it('rejects excessively long folder name (> 100 chars)', () => {
      expect(() =>
        validateInput(createFolderSchema, { name: 'a'.repeat(101) })
      ).toThrow(ValidationError);
    });
  });

  describe('Bookmark Validation', () => {
    it('accepts valid bookmark input with tags', () => {
      const input = {
        title: 'Prisma Documentation',
        url: 'https://www.prisma.io/docs',
        folderId: 'folder_123',
        tags: ['orm', 'database', 'typescript'],
      };
      const result = validateInput(createBookmarkSchema, input);
      expect(result.title).toBe('Prisma Documentation');
      expect(result.url).toBe('https://www.prisma.io/docs');
      expect(result.folderId).toBe('folder_123');
      expect(result.tags).toEqual(['orm', 'database', 'typescript']);
    });

    it('accepts tags: null and coerces to default empty array', () => {
      const input = {
        title: 'Prisma Docs',
        url: 'https://www.prisma.io/docs',
        folderId: 'folder_123',
        tags: null,
      };
      const result = validateInput(createBookmarkSchema, input);
      expect(result.tags).toEqual([]);
    });

    it('accepts update input with tags: null', () => {
      const input = {
        title: 'Updated Title',
        tags: null,
      };
      const result = validateInput(updateBookmarkSchema, input);
      expect(result.title).toBe('Updated Title');
      expect(result.tags).toBeUndefined();
    });

    it('rejects empty bookmark title', () => {
      const input = {
        title: '',
        url: 'https://example.com',
        folderId: 'folder_123',
      };
      expect(() => validateInput(createBookmarkSchema, input)).toThrow(ValidationError);
    });

    it('rejects whitespace-only bookmark title', () => {
      const input = {
        title: '   \t  \n  ',
        url: 'https://example.com',
        folderId: 'folder_123',
      };
      expect(() => validateInput(createBookmarkSchema, input)).toThrow(ValidationError);
    });

    it('accepts valid HTTP and HTTPS URLs', () => {
      const httpInput = {
        title: 'Local Dev',
        url: 'http://localhost:3000/api',
        folderId: 'folder_123',
      };
      const httpsInput = {
        title: 'GraphQL Yoga',
        url: 'https://the-guild.dev/graphql/yoga-server',
        folderId: 'folder_123',
      };
      expect(validateInput(createBookmarkSchema, httpInput).url).toBe('http://localhost:3000/api');
      expect(validateInput(createBookmarkSchema, httpsInput).url).toBe(
        'https://the-guild.dev/graphql/yoga-server'
      );
    });

    it('rejects malformed URLs', () => {
      const invalidUrls = [
        'not a url',
        'htt://invalid-protocol.com',
        'javascript:alert(1)',
        'file:///etc/passwd',
        '',
      ];

      for (const url of invalidUrls) {
        expect(() =>
          validateInput(createBookmarkSchema, {
            title: 'Test',
            url,
            folderId: 'folder_123',
          })
        ).toThrow(ValidationError);
      }
    });

    it('requires at least one field when updating a bookmark', () => {
      expect(() => validateInput(updateBookmarkSchema, {})).toThrow(ValidationError);
    });
  });

  describe('Pagination & Search Validation', () => {
    it('defaults take to 10 if omitted', () => {
      const result = validateInput(paginationSchema, {});
      expect(result.take).toBe(10);
    });

    it('trims whitespace-only cursor, folderId, and search to undefined', () => {
      const result = validateInput(paginationSchema, {
        cursor: '   ',
        folderId: '   ',
        search: '   ',
      });
      expect(result.cursor).toBeUndefined();
      expect(result.folderId).toBeUndefined();
      expect(result.search).toBeUndefined();
    });

    it('accepts custom valid take within bounds [1, 100]', () => {
      const result1 = validateInput(paginationSchema, { take: 1 });
      const result50 = validateInput(paginationSchema, { take: 50 });
      expect(result1.take).toBe(1);
      expect(result50.take).toBe(50);
    });

    it('rejects take < 1 or take > 100', () => {
      expect(() => validateInput(paginationSchema, { take: 0 })).toThrow(ValidationError);
      expect(() => validateInput(paginationSchema, { take: -5 })).toThrow(ValidationError);
      expect(() => validateInput(paginationSchema, { take: 101 })).toThrow(ValidationError);
    });

    it('rejects non-integer take', () => {
      expect(() => validateInput(paginationSchema, { take: 2.5 })).toThrow(ValidationError);
    });
  });

  describe('DateTime Scalar Parsing', () => {
    it('parses numeric integer timestamp literals in GraphQL AST', () => {
      const timestamp = 1700000000000;
      const date = dateTimeScalar.parseLiteral({
        kind: Kind.INT,
        value: timestamp.toString(),
      });
      expect(date).toBeInstanceOf(Date);
      expect(date.getTime()).toBe(timestamp);
    });

    it('parses ISO date string literals in GraphQL AST', () => {
      const iso = '2026-08-25T12:00:00.000Z';
      const date = dateTimeScalar.parseLiteral({
        kind: Kind.STRING,
        value: iso,
      });
      expect(date).toBeInstanceOf(Date);
      expect(date.toISOString()).toBe(iso);
    });
  });
});
