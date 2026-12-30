import { describe, expect, test } from 'bun:test';
import { gql, gqlOk, TOKEN } from './client';
import { MUTATION_NAMES, POSTS, type MutationList, type Post, type PostsPage } from './queries';

const nodes = (page: PostsPage): Post[] => page.posts.edges.map((edge) => edge.node);

// Highest risk first: votes and ranking, then the data that other apps depend on.
describe.skipIf(!TOKEN)('Posts API (needs PRODUCT_HUNT_TOKEN)', () => {
  test('the public API offers no way to vote', async () => {
    // Votes decide the ranking, so a script with a token must not be able to cast them.
    // This only reads the list of operations. It never tries to vote.
    const { data } = await gqlOk<MutationList>(MUTATION_NAMES);
    const names = data.__schema.mutationType.fields.map((field) => field.name);

    expect(names).toContain('userFollow'); // Proves that the list is real, not empty.
    expect(names.filter((name) => /vote/i.test(name))).toEqual([]);
  });

  test('order: VOTES sorts by votes, highest first', async () => {
    const { data } = await gqlOk<PostsPage>(POSTS, { first: 5, order: 'VOTES' });

    const votes = nodes(data).map((post) => post.votesCount);
    expect(votes).toHaveLength(5);
    expect(votes).toEqual([...votes].sort((a, b) => b - a));
  });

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

  test('an unknown field is reported as an error, not ignored', async () => {
    const result = await gql('{ posts(first: 1) { edges { node { notARealField } } } }');

    expect(result.data).toBeNull();
    expect(result.errors[0]?.message).toContain('notARealField');
  });
});
