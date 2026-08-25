import { dateTimeScalar } from './scalar.resolvers';
import { folderResolvers } from './folder.resolvers';
import { bookmarkResolvers } from './bookmark.resolvers';

export const resolvers = {
  DateTime: dateTimeScalar,

  Query: {
    ...folderResolvers.Query,
    ...bookmarkResolvers.Query,
  },

  Mutation: {
    ...folderResolvers.Mutation,
    ...bookmarkResolvers.Mutation,
  },

  Folder: {
    ...folderResolvers.Folder,
  },

  Bookmark: {
    ...bookmarkResolvers.Bookmark,
  },
};
