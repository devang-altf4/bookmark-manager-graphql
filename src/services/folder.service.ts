import { type PrismaClient, type Folder, type Bookmark } from '@prisma/client';
import { NotFoundError } from '../errors';
import { validateInput, createFolderSchema, type CreateFolderInput } from '../validators';

export class FolderService {
  public static async getAllFolders(prisma: PrismaClient): Promise<Folder[]> {
    return prisma.folder.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  public static async getFolderById(
    prisma: PrismaClient,
    id: string
  ): Promise<Folder | null> {
    if (!id || typeof id !== 'string') {
      return null;
    }
    return prisma.folder.findUnique({
      where: { id },
    });
  }

  public static async createFolder(
    prisma: PrismaClient,
    rawInput: unknown
  ): Promise<Folder> {
    const input: CreateFolderInput = validateInput(createFolderSchema, rawInput);
    return prisma.folder.create({
      data: {
        name: input.name,
      },
    });
  }

  public static async getBookmarksByFolderId(
    prisma: PrismaClient,
    folderId: string
  ): Promise<Bookmark[]> {
    return prisma.bookmark.findMany({
      where: { folderId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
  }

  public static async ensureFolderExists(
    prisma: PrismaClient,
    folderId: string
  ): Promise<Folder> {
    const folder = await prisma.folder.findUnique({
      where: { id: folderId },
    });
    if (!folder) {
      throw new NotFoundError(`Folder with ID "${folderId}" does not exist`, 'Folder', folderId);
    }
    return folder;
  }
}
