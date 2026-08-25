import { describe, expect, it } from 'bun:test';
import { bookmarkResolvers } from '../../src/resolvers/bookmark.resolvers';
import { createMockPrismaClient, createMockContext } from '../helpers/mockContext';
import { NotFoundError, ValidationError } from '../../src/errors';
import { BookmarkService } from '../../src/services/bookmark.service';

describe('Bookmark Resolvers Unit Tests', () => {
  it('Query.bookmarks returns cursor-paginated connection', async () => {
    const mockPrisma = createMockPrismaClient();
    const now = new Date();
    const mockRecords = [
      {
        id: 'b1',
        title: 'TypeScript Docs',
        url: 'https://www.typescriptlang.org',
        tags: ['ts'],
        folderId: 'f1',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'b2',
        title: 'GraphQL Yoga',
        url: 'https://the-guild.dev',
        tags: ['graphql'],
        folderId: 'f1',
        createdAt: new Date(now.getTime() - 1000),
        updatedAt: new Date(now.getTime() - 1000),
      },
      // Third record indicates hasNextPage = true when take = 2
      {
        id: 'b3',
        title: 'Bun',
        url: 'https://bun.sh',
        tags: ['bun'],
        folderId: 'f1',
        createdAt: new Date(now.getTime() - 2000),
        updatedAt: new Date(now.getTime() - 2000),
      },
    ];

    mockPrisma.bookmark.findMany.mockResolvedValueOnce(mockRecords);
    mockPrisma.bookmark.count.mockResolvedValueOnce(3);

    const context = createMockContext(mockPrisma);
    const result = await bookmarkResolvers.Query.bookmarks(
      null,
      { take: 2, folderId: 'f1' },
      context
    );

    expect(result.edges).toHaveLength(2);
    expect(result.pageInfo.hasNextPage).toBe(true);
    expect(result.totalCount).toBe(3);
    expect(result.edges[0]?.node.id).toBe('b1');
    expect(result.edges[1]?.node.id).toBe('b2');
    expect(result.pageInfo.endCursor).not.toBeNull();
  });

  it('Mutation.createBookmark creates bookmark when folder exists', async () => {
    const mockPrisma = createMockPrismaClient();
    const now = new Date();
    mockPrisma.folder.findUnique.mockResolvedValueOnce({
      id: 'f1',
      name: 'Docs',
      createdAt: now,
      updatedAt: now,
    });

    const mockCreated = {
      id: 'b_new',
      title: 'PostgreSQL Docs',
      url: 'https://www.postgresql.org/docs',
      tags: ['db', 'sql'],
      folderId: 'f1',
      createdAt: now,
      updatedAt: now,
    };
    mockPrisma.bookmark.create.mockResolvedValueOnce(mockCreated);

    const context = createMockContext(mockPrisma);
    const result = await bookmarkResolvers.Mutation.createBookmark(
      null,
      {
        input: {
          title: 'PostgreSQL Docs',
          url: 'https://www.postgresql.org/docs',
          folderId: 'f1',
          tags: ['db', 'sql'],
        },
      },
      context
    );

    expect(result.id).toBe('b_new');
    expect(result.title).toBe('PostgreSQL Docs');
    expect(result.tags).toEqual(['db', 'sql']);
  });

  it('Mutation.createBookmark throws NotFoundError if folder does not exist', async () => {
    const mockPrisma = createMockPrismaClient();
    mockPrisma.folder.findUnique.mockResolvedValueOnce(null);

    const context = createMockContext(mockPrisma);
    await expect(
      bookmarkResolvers.Mutation.createBookmark(
        null,
        {
          input: {
            title: 'Docs',
            url: 'https://example.com',
            folderId: 'non_existent_folder',
          },
        },
        context
      )
    ).rejects.toThrow(NotFoundError);
  });

  it('Mutation.createBookmark throws ValidationError if URL is invalid', async () => {
    const mockPrisma = createMockPrismaClient();
    const context = createMockContext(mockPrisma);

    await expect(
      bookmarkResolvers.Mutation.createBookmark(
        null,
        {
          input: {
            title: 'Bad URL',
            url: 'javascript:alert(1)',
            folderId: 'f1',
          },
        },
        context
      )
    ).rejects.toThrow(ValidationError);
  });

  it('Mutation.moveBookmark moves bookmark to new valid folder', async () => {
    const mockPrisma = createMockPrismaClient();
    const now = new Date();
    // Existing bookmark in f1
    mockPrisma.bookmark.findUnique.mockResolvedValueOnce({
      id: 'b1',
      title: 'Guide',
      url: 'https://guide.com',
      tags: [],
      folderId: 'f1',
      createdAt: now,
      updatedAt: now,
    });
    // Target folder f2 exists
    mockPrisma.folder.findUnique.mockResolvedValueOnce({
      id: 'f2',
      name: 'New Folder',
      createdAt: now,
      updatedAt: now,
    });

    const updated = {
      id: 'b1',
      title: 'Guide',
      url: 'https://guide.com',
      tags: [],
      folderId: 'f2',
      createdAt: now,
      updatedAt: now,
    };
    mockPrisma.bookmark.update.mockResolvedValueOnce(updated);

    const context = createMockContext(mockPrisma);
    const result = await bookmarkResolvers.Mutation.moveBookmark(
      null,
      { id: 'b1', folderId: 'f2' },
      context
    );

    expect(result.id).toBe('b1');
    expect(result.folderId).toBe('f2');
  });

  it('Mutation.moveBookmark throws NotFoundError if target folder does not exist', async () => {
    const mockPrisma = createMockPrismaClient();
    const now = new Date();
    // Bookmark exists
    mockPrisma.bookmark.findUnique.mockResolvedValueOnce({
      id: 'b1',
      title: 'Guide',
      url: 'https://guide.com',
      tags: [],
      folderId: 'f1',
      createdAt: now,
      updatedAt: now,
    });
    // Target folder f_ghost does NOT exist
    mockPrisma.folder.findUnique.mockResolvedValueOnce(null);

    const context = createMockContext(mockPrisma);
    await expect(
      bookmarkResolvers.Mutation.moveBookmark(
        null,
        { id: 'b1', folderId: 'f_ghost' },
        context
      )
    ).rejects.toThrow(NotFoundError);
  });

  it('Mutation.deleteBookmark deletes bookmark and returns true', async () => {
    const mockPrisma = createMockPrismaClient();
    const now = new Date();
    mockPrisma.bookmark.findUnique.mockResolvedValueOnce({
      id: 'b1',
      title: 'To Delete',
      url: 'https://delete.me',
      tags: [],
      folderId: 'f1',
      createdAt: now,
      updatedAt: now,
    });
    mockPrisma.bookmark.delete.mockResolvedValueOnce({});

    const context = createMockContext(mockPrisma);
    const result = await bookmarkResolvers.Mutation.deleteBookmark(
      null,
      { id: 'b1' },
      context
    );

    expect(result).toBe(true);
    expect(mockPrisma.bookmark.delete).toHaveBeenCalled();
  });

  it('Cursor encoding and decoding works bidirectionally', () => {
    const bookmark = {
      id: 'b_123',
      title: 'Test',
      url: 'https://test.com',
      tags: [],
      folderId: 'f_1',
      createdAt: new Date('2026-08-25T12:00:00.000Z'),
      updatedAt: new Date('2026-08-25T12:00:00.000Z'),
    };

    const encoded = BookmarkService.encodeCursor(bookmark);
    const decoded = BookmarkService.decodeCursor(encoded);

    expect(decoded.id).toBe('b_123');
    expect(decoded.createdAt).toBe('2026-08-25T12:00:00.000Z');
  });
});
