import { describe, expect, test } from 'bun:test';
import { gql } from './client';
import { FOLLOW_USER, POSTS } from './queries';

// These need no token: they check that the door is locked.
describe('API authentication', () => {
  test('rejects a query without a token', async () => {
    const result = await gql(POSTS, { variables: { first: 1 }, token: null });

    expect(result.status).toBe(401);
    expect(result.data).toBeNull();
    expect(result.errors[0]?.error).toBe('invalid_oauth_token');
  });

  test('rejects a query with an invalid token', async () => {
    const result = await gql(POSTS, { variables: { first: 1 }, token: 'not-a-real-token' });

    expect(result.status).toBe(401);
    expect(result.data).toBeNull();
    expect(result.errors[0]?.error).toBe('invalid_oauth_token');
  });

  test('rejects a mutation without a token', async () => {
    const result = await gql(FOLLOW_USER, { variables: { userId: '0' }, token: null });

    expect(result.status).toBe(401);
    expect(result.data).toBeNull();
  });
});
