export type Post = { id: string; slug: string; name: string; tagline: string; votesCount: number };

export type PostsPage = {
  posts: {
    edges: { node: Post }[];
    pageInfo: { endCursor: string | null; hasNextPage: boolean };
  };
};

export const POSTS = /* GraphQL */ `
  query Posts($first: Int!, $after: String, $order: PostsOrder) {
    posts(first: $first, after: $after, order: $order) {
      edges { node { id slug name tagline votesCount } }
      pageInfo { endCursor hasNextPage }
    }
  }
`;

export const POST_BY_SLUG = /* GraphQL */ `
  query PostBySlug($slug: String!) {
    post(slug: $slug) { id slug name tagline votesCount }
  }
`;

export const FOLLOW_USER = /* GraphQL */ `
  mutation FollowUser($userId: ID!) {
    userFollow(input: { userId: $userId }) { errors { message } }
  }
`;
