import { prisma } from '../../src/db';

export async function clearDatabase(): Promise<void> {
  await prisma.bookmark.deleteMany();
  await prisma.folder.deleteMany();
}

export async function disconnectDatabase(): Promise<void> {
  await prisma.$disconnect();
}
