import { z } from 'zod';
import { ValidationError, type FieldError } from '../errors';

function validateUrl(val: string): boolean {
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export const createFolderSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Folder name cannot be empty or whitespace only')
    .max(100, 'Folder name cannot exceed 100 characters'),
});

export const createBookmarkSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Bookmark title cannot be empty or whitespace only')
    .max(255, 'Bookmark title cannot exceed 255 characters'),
  url: z
    .string()
    .trim()
    .min(1, 'Bookmark URL cannot be empty')
    .refine(validateUrl, {
      message: 'Bookmark URL must be a valid HTTP or HTTPS URL (e.g. https://example.com)',
    }),
  folderId: z
    .string()
    .trim()
    .min(1, 'folderId is required'),
  tags: z
    .preprocess(
      (val) => (val === null || val === undefined ? [] : val),
      z.array(z.string().trim().min(1, 'Tag cannot be empty'))
    )
    .default([]),
});

export const updateBookmarkSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Bookmark title cannot be empty or whitespace only')
      .max(255, 'Bookmark title cannot exceed 255 characters')
      .optional(),
    url: z
      .string()
      .trim()
      .min(1, 'Bookmark URL cannot be empty')
      .refine(validateUrl, {
        message: 'Bookmark URL must be a valid HTTP or HTTPS URL',
      })
      .optional(),
    tags: z
      .preprocess(
        (val) => (val === null ? undefined : val),
        z.array(z.string().trim().min(1, 'Tag cannot be empty')).optional()
      ),
    folderId: z
      .string()
      .trim()
      .min(1, 'folderId cannot be empty')
      .optional(),
  })
  .refine(
    (data) =>
      data.title !== undefined ||
      data.url !== undefined ||
      data.tags !== undefined ||
      data.folderId !== undefined,
    {
      message: 'At least one field (title, url, tags, or folderId) must be provided for update',
    }
  );

export const paginationSchema = z.object({
  take: z
    .number()
    .int('take must be an integer')
    .min(1, 'take must be at least 1')
    .max(100, 'take cannot exceed 100')
    .default(10),
  cursor: z
    .preprocess(
      (val) => (typeof val === 'string' && val.trim().length === 0 ? undefined : val),
      z.string().trim().min(1).optional()
    ),
  folderId: z
    .preprocess(
      (val) => (typeof val === 'string' && val.trim().length === 0 ? undefined : val),
      z.string().trim().min(1).optional()
    ),
  search: z
    .preprocess(
      (val) => (typeof val === 'string' && val.trim().length === 0 ? undefined : val),
      z.string().trim().max(100, 'Search query cannot exceed 100 characters').optional()
    ),
});

export type CreateFolderInput = z.output<typeof createFolderSchema>;
export type CreateBookmarkInput = z.output<typeof createBookmarkSchema>;
export type UpdateBookmarkInput = z.output<typeof updateBookmarkSchema>;
export type PaginationInput = z.output<typeof paginationSchema>;

export function validateInput<TOutput, TInput = unknown>(
  schema: z.ZodType<TOutput, z.ZodTypeDef, TInput>,
  input: unknown
): TOutput {
  const result = schema.safeParse(input);
  if (!result.success) {
    const fieldErrors: FieldError[] = result.error.errors.map((err) => ({
      field: err.path.join('.'),
      message: err.message,
    }));
    throw new ValidationError(
      fieldErrors[0]?.message ?? 'Validation failed for input arguments',
      fieldErrors
    );
  }
  return result.data;
}
