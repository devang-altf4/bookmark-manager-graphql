import { createSchema } from 'graphql-yoga';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolvers } from '../resolvers';

const currentDir = typeof __dirname !== 'undefined'
  ? __dirname
  : dirname(fileURLToPath(import.meta.url));

const typeDefs = readFileSync(join(currentDir, 'schema.graphql'), 'utf-8');

export const schema = createSchema({
  typeDefs,
  resolvers,
});
