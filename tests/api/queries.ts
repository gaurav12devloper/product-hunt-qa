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

export type MutationList = { __schema: { mutationType: { fields: { name: string }[] } } };

export const MUTATION_NAMES = /* GraphQL */ `
  { __schema { mutationType { fields { name } } } }
`;

export const FOLLOW_USER = /* GraphQL */ `
  mutation FollowUser($userId: ID!) {
    userFollow(input: { userId: $userId }) { errors { message } }
  }
`;
