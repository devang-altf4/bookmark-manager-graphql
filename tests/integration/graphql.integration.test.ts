import { describe, expect, it, beforeEach, afterAll } from 'bun:test';
import { createServer } from '../../src/app';
import { clearDatabase, disconnectDatabase } from './setup';

interface GraphQLResponse<T = Record<string, unknown>> {
  data?: T;
  errors?: Array<{
    message: string;
    extensions?: {
      code?: string;
      fieldErrors?: Array<{ field: string; message: string }>;
    };
  }>;
}

const yoga = createServer();

async function executeGraphQL<T = Record<string, unknown>>(
  query: string,
  variables: Record<string, unknown> = {}
): Promise<GraphQLResponse<T>> {
  const response = await yoga.fetch('http://localhost:4000/graphql', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query, variables }),
  });

  return (await response.json()) as GraphQLResponse<T>;
}

describe('GraphQL API Integration Tests (PostgreSQL)', () => {
  beforeEach(async () => {
    await clearDatabase();
  });

  afterAll(async () => {
    await clearDatabase();
    await disconnectDatabase();
  });

  it('full lifecycle: folder creation, bookmark creation, nested querying, and moving', async () => {
    // 1. Create two folders
    const createFolderMutation = `
      mutation CreateFolder($input: CreateFolderInput!) {
        createFolder(input: $input) {
          id
          name
          createdAt
        }
      }
    `;

    const folder1Res = await executeGraphQL<{ createFolder: { id: string; name: string } }>(
      createFolderMutation,
      { input: { name: 'Development' } }
    );
    expect(folder1Res.errors).toBeUndefined();
    const folder1 = folder1Res.data?.createFolder;
    expect(folder1?.id).toBeDefined();
    expect(folder1?.name).toBe('Development');

    const folder2Res = await executeGraphQL<{ createFolder: { id: string; name: string } }>(
      createFolderMutation,
      { input: { name: 'Reading List' } }
    );
    const folder2 = folder2Res.data?.createFolder;
    expect(folder2?.id).toBeDefined();

    // 2. Create bookmarks inside folder 1
    const createBookmarkMutation = `
      mutation CreateBookmark($input: CreateBookmarkInput!) {
        createBookmark(input: $input) {
          id
          title
          url
          tags
          folderId
          createdAt
        }
      }
    `;

    const bm1Res = await executeGraphQL<{ createBookmark: { id: string; title: string; folderId: string } }>(
      createBookmarkMutation,
      {
        input: {
          title: 'Bun Official Docs',
          url: 'https://bun.sh/docs',
          folderId: folder1?.id,
          tags: ['bun', 'runtime', 'javascript'],
        },
      }
    );
    expect(bm1Res.errors).toBeUndefined();
    const bm1 = bm1Res.data?.createBookmark;
    expect(bm1?.id).toBeDefined();
    expect(bm1?.title).toBe('Bun Official Docs');
    expect(bm1?.folderId).toBe(folder1?.id);

    const bm2Res = await executeGraphQL<{ createBookmark: { id: string; title: string; folderId: string } }>(
      createBookmarkMutation,
      {
        input: {
          title: 'Prisma Quickstart Guide',
          url: 'https://www.prisma.io/docs/getting-started',
          folderId: folder1?.id,
          tags: ['prisma', 'orm'],
        },
      }
    );
    expect(bm2Res.errors).toBeUndefined();
    const bm2 = bm2Res.data?.createBookmark;
    expect(bm2?.id).toBeDefined();

    // 3. Query folder with its nested bookmarks
    const folderQuery = `
      query GetFolder($id: ID!) {
        folder(id: $id) {
          id
          name
          bookmarks {
            id
            title
            url
            tags
          }
        }
      }
    `;

    const folderWithNestedRes = await executeGraphQL<{
      folder: {
        id: string;
        name: string;
        bookmarks: Array<{ id: string; title: string }>;
      };
    }>(folderQuery, { id: folder1?.id });

    expect(folderWithNestedRes.errors).toBeUndefined();
    expect(folderWithNestedRes.data?.folder.bookmarks).toHaveLength(2);

    // 4. Move a bookmark to folder 2
    const moveMutation = `
      mutation MoveBookmark($id: ID!, $folderId: ID!) {
        moveBookmark(id: $id, folderId: $folderId) {
          id
          title
          folderId
          folder {
            id
            name
          }
        }
      }
    `;

    const moveRes = await executeGraphQL<{
      moveBookmark: {
        id: string;
        folderId: string;
        folder: { id: string; name: string };
      };
    }>(moveMutation, { id: bm1?.id, folderId: folder2?.id });

    expect(moveRes.errors).toBeUndefined();
    expect(moveRes.data?.moveBookmark.folderId).toBe(folder2?.id);
    expect(moveRes.data?.moveBookmark.folder.name).toBe('Reading List');

    // 5. Verify folder 1 now has 1 bookmark and folder 2 has 1 bookmark
    const folder1Check = await executeGraphQL<{ folder: { bookmarks: unknown[] } }>(
      folderQuery,
      { id: folder1?.id }
    );
    expect(folder1Check.data?.folder.bookmarks).toHaveLength(1);

    const folder2Check = await executeGraphQL<{ folder: { bookmarks: unknown[] } }>(
      folderQuery,
      { id: folder2?.id }
    );
    expect(folder2Check.data?.folder.bookmarks).toHaveLength(1);
  });

  it('cursor-based pagination across multiple pages and search filtering', async () => {
    // 1. Create a folder
    const createFolderRes = await executeGraphQL<{ createFolder: { id: string } }>(`
      mutation {
        createFolder(input: { name: "Pagination Test Folder" }) {
          id
        }
      }
    `);
    const folderId = createFolderRes.data?.createFolder.id;

    // 2. Insert 5 bookmarks sequentially
    const createBookmarkMutation = `
      mutation Create($input: CreateBookmarkInput!) {
        createBookmark(input: $input) {
          id
        }
      }
    `;

    const titles = [
      'Alpha Bookmark',
      'Beta GraphQL Guide',
      'Gamma Prisma Tutorial',
      'Delta PostgreSQL Performance',
      'Epsilon TypeScript Mastery',
    ];

    for (const title of titles) {
      await executeGraphQL(createBookmarkMutation, {
        input: {
          title,
          url: `https://example.com/${title.toLowerCase().replace(/\s+/g, '-')}`,
          folderId,
          tags: ['test'],
        },
      });
      // Small sleep to ensure distinct createdAt timestamps
      await new Promise((r) => setTimeout(r, 10));
    }

    const bookmarksPaginationQuery = `
      query GetBookmarks($folderId: ID, $search: String, $take: Int, $cursor: String) {
        bookmarks(folderId: $folderId, search: $search, take: $take, cursor: $cursor) {
          edges {
            cursor
            node {
              id
              title
            }
          }
          pageInfo {
            hasNextPage
            endCursor
          }
          totalCount
        }
      }
    `;

    // Page 1: take 2
    const page1 = await executeGraphQL<{
      bookmarks: {
        edges: Array<{ cursor: string; node: { id: string; title: string } }>;
        pageInfo: { hasNextPage: boolean; endCursor: string };
        totalCount: number;
      };
    }>(bookmarksPaginationQuery, { folderId, take: 2 });

    expect(page1.errors).toBeUndefined();
    expect(page1.data?.bookmarks.totalCount).toBe(5);
    expect(page1.data?.bookmarks.edges).toHaveLength(2);
    expect(page1.data?.bookmarks.pageInfo.hasNextPage).toBe(true);
    const cursor1 = page1.data?.bookmarks.pageInfo.endCursor;
    expect(cursor1).toBeDefined();

    // Page 2: take 2, cursor: cursor1
    const page2 = await executeGraphQL<{
      bookmarks: {
        edges: Array<{ cursor: string; node: { id: string; title: string } }>;
        pageInfo: { hasNextPage: boolean; endCursor: string };
        totalCount: number;
      };
    }>(bookmarksPaginationQuery, { folderId, take: 2, cursor: cursor1 });

    expect(page2.errors).toBeUndefined();
    expect(page2.data?.bookmarks.edges).toHaveLength(2);
    expect(page2.data?.bookmarks.pageInfo.hasNextPage).toBe(true);
    const cursor2 = page2.data?.bookmarks.pageInfo.endCursor;
    expect(cursor2).toBeDefined();

    // Page 3: take 2, cursor: cursor2 (should return last 1 item and hasNextPage: false)
    const page3 = await executeGraphQL<{
      bookmarks: {
        edges: Array<{ cursor: string; node: { id: string; title: string } }>;
        pageInfo: { hasNextPage: boolean; endCursor: string };
        totalCount: number;
      };
    }>(bookmarksPaginationQuery, { folderId, take: 2, cursor: cursor2 });

    expect(page3.errors).toBeUndefined();
    expect(page3.data?.bookmarks.edges).toHaveLength(1);
    expect(page3.data?.bookmarks.pageInfo.hasNextPage).toBe(false);

    // Verify all items across pages were unique
    const allIds = [
      ...page1.data!.bookmarks.edges.map((e) => e.node.id),
      ...page2.data!.bookmarks.edges.map((e) => e.node.id),
      ...page3.data!.bookmarks.edges.map((e) => e.node.id),
    ];
    const uniqueIds = new Set(allIds);
    expect(uniqueIds.size).toBe(5);

    // 3. Test substring search (case-insensitive)
    const searchRes = await executeGraphQL<{
      bookmarks: {
        edges: Array<{ node: { id: string; title: string } }>;
        totalCount: number;
      };
    }>(bookmarksPaginationQuery, { search: 'prisma' });

    expect(searchRes.errors).toBeUndefined();
    expect(searchRes.data?.bookmarks.totalCount).toBe(1);
    expect(searchRes.data?.bookmarks.edges[0]?.node.title).toBe('Gamma Prisma Tutorial');
  });

  it('error handling: meaningful GraphQL errors on invalid input and missing resources', async () => {
    // 1. Invalid URL rejection
    const invalidUrlRes = await executeGraphQL(`
      mutation {
        createBookmark(input: {
          title: "Bad Link"
          url: "not-a-valid-url"
          folderId: "some_folder"
        }) {
          id
        }
      }
    `);

    expect(invalidUrlRes.errors).toBeDefined();
    expect(invalidUrlRes.errors?.[0]?.extensions?.code).toBe('BAD_USER_INPUT');
    expect(invalidUrlRes.errors?.[0]?.message).toContain('valid HTTP or HTTPS URL');

    // 2. Empty title rejection
    const emptyTitleRes = await executeGraphQL(`
      mutation {
        createBookmark(input: {
          title: "   "
          url: "https://example.com"
          folderId: "some_folder"
        }) {
          id
        }
      }
    `);
    expect(emptyTitleRes.errors).toBeDefined();
    expect(emptyTitleRes.errors?.[0]?.extensions?.code).toBe('BAD_USER_INPUT');

    // 3. Move bookmark to non-existent folder
    const folderRes = await executeGraphQL<{ createFolder: { id: string } }>(`
      mutation {
        createFolder(input: { name: "Valid Folder" }) {
          id
        }
      }
    `);
    const validFolderId = folderRes.data?.createFolder.id;

    const bmRes = await executeGraphQL<{ createBookmark: { id: string } }>(`
      mutation {
        createBookmark(input: {
          title: "Valid Bookmark"
          url: "https://example.com"
          folderId: "${validFolderId}"
        }) {
          id
        }
      }
    `);
    const bookmarkId = bmRes.data?.createBookmark.id;

    const moveGhostRes = await executeGraphQL(`
      mutation {
        moveBookmark(id: "${bookmarkId}", folderId: "non_existent_folder_id") {
          id
        }
      }
    `);

    expect(moveGhostRes.errors).toBeDefined();
    expect(moveGhostRes.errors?.[0]?.extensions?.code).toBe('NOT_FOUND');
    expect(moveGhostRes.errors?.[0]?.message).toContain('does not exist');
  });
});
