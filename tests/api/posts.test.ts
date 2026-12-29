import { describe, expect, test } from 'bun:test';
import { gql, gqlOk, TOKEN } from './client';
import { POST_BY_SLUG, POSTS, type Post, type PostsPage } from './queries';

const nodes = (page: PostsPage): Post[] => page.posts.edges.map((edge) => edge.node);

describe.skipIf(!TOKEN)('Posts API (needs PRODUCT_HUNT_TOKEN)', () => {
  test('returns the requested number of well-formed posts', async () => {
    const { data } = await gqlOk<PostsPage>(POSTS, { first: 3 });

    expect(nodes(data)).toHaveLength(3);
    for (const post of nodes(data)) {
      expect(post).toEqual({
        id: expect.stringMatching(/^\d+$/),
        slug: expect.stringMatching(/\S/),
        name: expect.stringMatching(/\S/),
        tagline: expect.any(String),
        votesCount: expect.any(Number),
      });
      expect(post.votesCount).toBeGreaterThanOrEqual(0);
    }
  });

  test('cursor pagination returns a different second page', async () => {
    // Sorted by votes, so a launch published mid-test (few votes) does not shift the pages.
    const first = await gqlOk<PostsPage>(POSTS, { first: 3, order: 'VOTES' });
    expect(first.data.posts.pageInfo.hasNextPage).toBe(true);

    const after = first.data.posts.pageInfo.endCursor;
    const second = await gqlOk<PostsPage>(POSTS, { first: 3, order: 'VOTES', after });

    const ids = [...nodes(first.data), ...nodes(second.data)].map((post) => post.id);
    expect(ids).toHaveLength(6);
    expect(new Set(ids).size).toBe(6);
  });

  test('order: VOTES sorts by votes, highest first', async () => {
    const { data } = await gqlOk<PostsPage>(POSTS, { first: 5, order: 'VOTES' });

    const votes = nodes(data).map((post) => post.votesCount);
    expect(votes).toHaveLength(5);
    expect(votes).toEqual([...votes].sort((a, b) => b - a));
  });

  test('a post looked up by slug matches the same post in the list', async () => {
    const list = await gqlOk<PostsPage>(POSTS, { first: 1, order: 'VOTES' });
    const listed = nodes(list.data)[0]!;

    const { data } = await gqlOk<{ post: Post | null }>(POST_BY_SLUG, { slug: listed.slug });

    // votesCount is left out: it can change between the two requests.
    expect(data.post).toMatchObject({ id: listed.id, slug: listed.slug, name: listed.name });
  });

  test('an unknown field is reported as an error, not ignored', async () => {
    const result = await gql('{ posts(first: 1) { edges { node { notARealField } } } }');

    expect(result.data).toBeNull();
    expect(result.errors[0]?.message).toContain('notARealField');
  });
});
