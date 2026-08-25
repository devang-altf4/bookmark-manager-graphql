import { type Folder, type Bookmark } from '@prisma/client';
import { type GraphQLContext } from '../context';
import { FolderService } from '../services/folder.service';

export const folderResolvers = {
  Query: {
    folders: async (
      _parent: unknown,
      _args: unknown,
      context: GraphQLContext
    ): Promise<Folder[]> => {
      return FolderService.getAllFolders(context.prisma);
    },

    folder: async (
      _parent: unknown,
      args: { id: string },
      context: GraphQLContext
    ): Promise<Folder | null> => {
      return FolderService.getFolderById(context.prisma, args.id);
    },
  },

  Mutation: {
    createFolder: async (
      _parent: unknown,
      args: { input: { name: string } },
      context: GraphQLContext
    ): Promise<Folder> => {
      return FolderService.createFolder(context.prisma, args.input);
    },
  },

  Folder: {
    bookmarks: async (
      parent: Folder,
      _args: unknown,
      context: GraphQLContext
    ): Promise<Bookmark[]> => {
      return FolderService.getBookmarksByFolderId(context.prisma, parent.id);
    },
  },
};
