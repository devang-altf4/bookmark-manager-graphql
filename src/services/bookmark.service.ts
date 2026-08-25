import { type PrismaClient, type Bookmark, type Folder, type Prisma } from '@prisma/client';
import { NotFoundError, ValidationError } from '../errors';
import {
  validateInput,
  createBookmarkSchema,
  updateBookmarkSchema,
  paginationSchema,
  type CreateBookmarkInput,
  type UpdateBookmarkInput,
  type PaginationInput,
} from '../validators';
import { FolderService } from './folder.service';

export interface DecodedCursor {
  id: string;
  createdAt: string;
}

export interface BookmarkEdge {
  cursor: string;
  node: Bookmark;
}

export interface PageInfo {
  hasNextPage: boolean;
  endCursor: string | null;
}

export interface BookmarkConnection {
  edges: BookmarkEdge[];
  pageInfo: PageInfo;
  totalCount: number;
}

export class BookmarkService {
  public static encodeCursor(bookmark: Bookmark): string {
    const payload: DecodedCursor = {
      id: bookmark.id,
      createdAt: bookmark.createdAt.toISOString(),
    };
    return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  }

  public static decodeCursor(cursorString: string): DecodedCursor {
    try {
      const json = Buffer.from(cursorString, 'base64url').toString('utf8');
      const parsed = JSON.parse(json) as unknown;
      if (
        typeof parsed === 'object' &&
        parsed !== null &&
        'id' in parsed &&
        'createdAt' in parsed &&
        typeof (parsed as DecodedCursor).id === 'string' &&
        typeof (parsed as DecodedCursor).createdAt === 'string'
      ) {
        return parsed as DecodedCursor;
      }
      throw new Error('Invalid cursor structure');
    } catch {
      throw new ValidationError('Malformed or invalid pagination cursor', [
        { field: 'cursor', message: 'Cursor must be a valid base64url encoded cursor' },
      ]);
    }
  }

  public static async getBookmarksConnection(
    prisma: PrismaClient,
    rawArgs: unknown
  ): Promise<BookmarkConnection> {
    const args: PaginationInput = validateInput(paginationSchema, rawArgs);
    const take = args.take;

    const where: Prisma.BookmarkWhereInput = {};

    if (args.folderId) {
      where.folderId = args.folderId;
    }

    if (args.search && args.search.trim().length > 0) {
      where.title = {
        contains: args.search.trim(),
        mode: 'insensitive',
      };
    }

    // Fetch take + 1 records to determine hasNextPage
    const records = args.cursor
      ? await prisma.bookmark.findMany({
          where,
          take: take + 1,
          skip: 1,
          cursor: { id: this.decodeCursor(args.cursor).id },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        })
      : await prisma.bookmark.findMany({
          where,
          take: take + 1,
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        });

    const totalCount = await prisma.bookmark.count({ where });

    const hasNextPage = records.length > take;
    const items = hasNextPage ? records.slice(0, take) : records;

    const edges: BookmarkEdge[] = items.map((node) => ({
      cursor: this.encodeCursor(node),
      node,
    }));

    const endCursor = edges.length > 0 ? (edges[edges.length - 1]?.cursor ?? null) : null;

    return {
      edges,
      pageInfo: {
        hasNextPage,
        endCursor,
      },
      totalCount,
    };
  }

  public static async createBookmark(
    prisma: PrismaClient,
    rawInput: unknown
  ): Promise<Bookmark> {
    const input: CreateBookmarkInput = validateInput(createBookmarkSchema, rawInput);

    // Verify folder exists
    await FolderService.ensureFolderExists(prisma, input.folderId);

    const data: Prisma.BookmarkCreateInput = {
      title: input.title,
      url: input.url,
      tags: input.tags,
      folder: { connect: { id: input.folderId } },
    };

    return prisma.bookmark.create({ data });
  }

  public static async updateBookmark(
    prisma: PrismaClient,
    id: string,
    rawInput: unknown
  ): Promise<Bookmark> {
    if (!id || typeof id !== 'string') {
      throw new ValidationError('Bookmark ID is required');
    }

    const input: UpdateBookmarkInput = validateInput(updateBookmarkSchema, rawInput);

    // Verify existing bookmark
    const existing = await prisma.bookmark.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundError(`Bookmark with ID "${id}" does not exist`, 'Bookmark', id);
    }

    // If moving folder during update, verify destination folder exists
    if (input.folderId && input.folderId !== existing.folderId) {
      await FolderService.ensureFolderExists(prisma, input.folderId);
    }

    const data: Prisma.BookmarkUpdateInput = {};
    if (input.title !== undefined) data.title = input.title;
    if (input.url !== undefined) data.url = input.url;
    if (input.tags !== undefined) data.tags = input.tags;
    if (input.folderId !== undefined) {
      data.folder = { connect: { id: input.folderId } };
    }

    return prisma.bookmark.update({
      where: { id },
      data,
    });
  }

  public static async deleteBookmark(
    prisma: PrismaClient,
    id: string
  ): Promise<boolean> {
    if (!id || typeof id !== 'string') {
      throw new ValidationError('Bookmark ID is required');
    }

    const existing = await prisma.bookmark.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundError(`Bookmark with ID "${id}" does not exist`, 'Bookmark', id);
    }

    await prisma.bookmark.delete({
      where: { id },
    });

    return true;
  }

  public static async moveBookmark(
    prisma: PrismaClient,
    id: string,
    folderId: string
  ): Promise<Bookmark> {
    if (!id || typeof id !== 'string') {
      throw new ValidationError('Bookmark ID is required');
    }
    if (!folderId || typeof folderId !== 'string') {
      throw new ValidationError('Target folder ID is required');
    }

    // Verify bookmark exists
    const existing = await prisma.bookmark.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundError(`Bookmark with ID "${id}" does not exist`, 'Bookmark', id);
    }

    // Verify target folder exists
    await FolderService.ensureFolderExists(prisma, folderId);

    return prisma.bookmark.update({
      where: { id },
      data: {
        folder: { connect: { id: folderId } },
      },
    });
  }

  public static async getFolderForBookmark(
    prisma: PrismaClient,
    folderId: string
  ): Promise<Folder> {
    return FolderService.ensureFolderExists(prisma, folderId);
  }
}
