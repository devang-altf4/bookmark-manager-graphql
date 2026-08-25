import { createYoga } from 'graphql-yoga';
import { schema } from './schema';
import { createContext, type GraphQLContext } from './context';
import { env } from './config/env';

export function createServer(customContext?: () => GraphQLContext) {
  return createYoga<GraphQLContext>({
    schema,
    context: customContext ?? createContext,
    graphqlEndpoint: '/graphql',
    landingPage: false,
    graphiql: env.NODE_ENV !== 'production',
    maskedErrors: env.NODE_ENV === 'production',
  });
}
