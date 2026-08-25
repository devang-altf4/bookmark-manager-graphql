import { createServer } from './app';
import { env } from './config/env';
import { prisma } from './db';

const yoga = createServer();

const server = Bun.serve({
  port: env.PORT,
  fetch: (request: Request): Response | Promise<Response> => {
    return yoga.fetch(request);
  },
});

console.log(`🚀 Bookmark Manager GraphQL API is running at http://localhost:${server.port}/graphql`);

async function shutdown(signal: string): Promise<void> {
  console.log(`\nReceived ${signal}. Shutting down gracefully...`);
  try {
    await prisma.$disconnect();
    server.stop();
    console.log('Database disconnected and server stopped.');
    process.exit(0);
  } catch (error) {
    console.error('Error during shutdown:', error);
    process.exit(1);
  }
}

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});

process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});
