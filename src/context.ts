import { type PrismaClient } from '@prisma/client';
import { prisma } from './db';

export interface GraphQLContext {
  prisma: PrismaClient;
}

export function createContext(): GraphQLContext {
  return {
    prisma,
  };
}
