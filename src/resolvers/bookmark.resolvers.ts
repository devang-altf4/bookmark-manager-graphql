import { type Bookmark, type Folder } from '@prisma/client';
import { type GraphQLContext } from '../context';
import { BookmarkService, type BookmarkConnection } from '../services/bookmark.service';

export const bookmarkResolvers = {
  Query: {
    bookmarks: async (
      _parent: unknown,
      args: {
        folderId?: string;
        search?: string;
        take?: number;
        cursor?: string;
      },
      context: GraphQLContext
    ): Promise<BookmarkConnection> => {
      return BookmarkService.getBookmarksConnection(context.prisma, args);
    },
  },

  Mutation: {
    createBookmark: async (
      _parent: unknown,
      args: {
        input: {
          title: string;
          url: string;
          folderId: string;
          tags?: string[];
        };
      },
      context: GraphQLContext
    ): Promise<Bookmark> => {
      return BookmarkService.createBookmark(context.prisma, args.input);
    },

    updateBookmark: async (
      _parent: unknown,
      args: {
        id: string;
        input: {
          title?: string;
          url?: string;
          tags?: string[];
          folderId?: string;
        };
      },
      context: GraphQLContext
    ): Promise<Bookmark> => {
      return BookmarkService.updateBookmark(context.prisma, args.id, args.input);
    },

    deleteBookmark: async (
      _parent: unknown,
      args: { id: string },
      context: GraphQLContext
    ): Promise<boolean> => {
      return BookmarkService.deleteBookmark(context.prisma, args.id);
    },

    moveBookmark: async (
      _parent: unknown,
      args: { id: string; folderId: string },
      context: GraphQLContext
    ): Promise<Bookmark> => {
      return BookmarkService.moveBookmark(context.prisma, args.id, args.folderId);
    },
  },

  Bookmark: {
    folder: async (
      parent: Bookmark,
      _args: unknown,
      context: GraphQLContext
    ): Promise<Folder> => {
      return BookmarkService.getFolderForBookmark(context.prisma, parent.folderId);
    },
  },
};
