import { mock, type Mock } from 'bun:test';
import { type PrismaClient } from '@prisma/client';
import { type GraphQLContext } from '../../src/context';

export interface MockPrismaClient {
  folder: {
    findMany: Mock<() => Promise<unknown>>;
    findUnique: Mock<() => Promise<unknown>>;
    create: Mock<() => Promise<unknown>>;
  };
  bookmark: {
    findMany: Mock<() => Promise<unknown>>;
    findUnique: Mock<() => Promise<unknown>>;
    create: Mock<() => Promise<unknown>>;
    update: Mock<() => Promise<unknown>>;
    delete: Mock<() => Promise<unknown>>;
    count: Mock<() => Promise<unknown>>;
  };
}

export function createMockPrismaClient(): MockPrismaClient {
  return {
    folder: {
      findMany: mock(() => Promise.resolve([])),
      findUnique: mock(() => Promise.resolve(null)),
      create: mock(() => Promise.resolve({})),
    },
    bookmark: {
      findMany: mock(() => Promise.resolve([])),
      findUnique: mock(() => Promise.resolve(null)),
      create: mock(() => Promise.resolve({})),
      update: mock(() => Promise.resolve({})),
      delete: mock(() => Promise.resolve({})),
      count: mock(() => Promise.resolve(0)),
    },
  };
}

export function createMockContext(mockPrisma: MockPrismaClient): GraphQLContext {
  return {
    prisma: mockPrisma as unknown as PrismaClient,
  };
}
