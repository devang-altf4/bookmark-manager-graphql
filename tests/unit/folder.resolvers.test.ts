import { describe, expect, it } from 'bun:test';
import { folderResolvers } from '../../src/resolvers/folder.resolvers';
import { createMockPrismaClient, createMockContext } from '../helpers/mockContext';
import { ValidationError } from '../../src/errors';

describe('Folder Resolvers Unit Tests', () => {
  it('Query.folders returns all folders from database', async () => {
    const mockPrisma = createMockPrismaClient();
    const mockFolders = [
      { id: 'f1', name: 'Work', createdAt: new Date(), updatedAt: new Date() },
      { id: 'f2', name: 'Personal', createdAt: new Date(), updatedAt: new Date() },
    ];
    mockPrisma.folder.findMany.mockResolvedValueOnce(mockFolders);

    const context = createMockContext(mockPrisma);
    const result = await folderResolvers.Query.folders(null, {}, context);

    expect(result).toHaveLength(2);
    expect(result[0]?.name).toBe('Work');
    expect(mockPrisma.folder.findMany).toHaveBeenCalled();
  });

  it('Query.folder returns single folder by ID', async () => {
    const mockPrisma = createMockPrismaClient();
    const mockFolder = { id: 'f1', name: 'Work', createdAt: new Date(), updatedAt: new Date() };
    mockPrisma.folder.findUnique.mockResolvedValueOnce(mockFolder);

    const context = createMockContext(mockPrisma);
    const result = await folderResolvers.Query.folder(null, { id: 'f1' }, context);

    expect(result).not.toBeNull();
    expect(result?.id).toBe('f1');
    expect(result?.name).toBe('Work');
  });

  it('Query.folder returns null when folder does not exist', async () => {
    const mockPrisma = createMockPrismaClient();
    mockPrisma.folder.findUnique.mockResolvedValueOnce(null);

    const context = createMockContext(mockPrisma);
    const result = await folderResolvers.Query.folder(null, { id: 'nonexistent' }, context);

    expect(result).toBeNull();
  });

  it('Mutation.createFolder validates and creates folder', async () => {
    const mockPrisma = createMockPrismaClient();
    const mockCreated = { id: 'f_new', name: 'Dev Ops', createdAt: new Date(), updatedAt: new Date() };
    mockPrisma.folder.create.mockResolvedValueOnce(mockCreated);

    const context = createMockContext(mockPrisma);
    const result = await folderResolvers.Mutation.createFolder(
      null,
      { input: { name: 'Dev Ops' } },
      context
    );

    expect(result.id).toBe('f_new');
    expect(result.name).toBe('Dev Ops');
    expect(mockPrisma.folder.create).toHaveBeenCalled();
  });

  it('Mutation.createFolder throws ValidationError on empty name', async () => {
    const mockPrisma = createMockPrismaClient();
    const context = createMockContext(mockPrisma);

    await expect(
      folderResolvers.Mutation.createFolder(null, { input: { name: '   ' } }, context)
    ).rejects.toThrow(ValidationError);
  });

  it('Folder.bookmarks field resolver fetches bookmarks for parent folder', async () => {
    const mockPrisma = createMockPrismaClient();
    const parentFolder = { id: 'f1', name: 'Tech', createdAt: new Date(), updatedAt: new Date() };
    const mockBookmarks = [
      {
        id: 'b1',
        title: 'Bun runtime',
        url: 'https://bun.sh',
        tags: ['bun'],
        folderId: 'f1',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];
    mockPrisma.bookmark.findMany.mockResolvedValueOnce(mockBookmarks);

    const context = createMockContext(mockPrisma);
    const result = await folderResolvers.Folder.bookmarks(parentFolder, {}, context);

    expect(result).toHaveLength(1);
    expect(result[0]?.title).toBe('Bun runtime');
    expect(result[0]?.folderId).toBe('f1');
  });
});
