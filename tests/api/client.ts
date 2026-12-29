const API_URL = process.env.PRODUCT_HUNT_API_URL ?? 'https://api.producthunt.com/v2/api/graphql';

export const TOKEN = process.env.PRODUCT_HUNT_TOKEN;

// Locally, tests that need a token are skipped. In CI a missing token must not look like a pass.
if (process.env.CI && !TOKEN) {
  throw new Error('PRODUCT_HUNT_TOKEN is not set. Add it as a repository secret.');
}

/** Auth failures use OAuth fields; query failures use the standard GraphQL `message`. */
export type ApiError = { message?: string; error?: string; error_description?: string };

export type ApiResult<T> = {
  status: number;
  headers: Headers;
  data: T | null;
  errors: ApiError[];
};

type Body<T> = { data?: T | null; errors?: ApiError[] };

/** The API answers some failures with HTML or an empty body, so report the status, not a parse error. */
function parseBody<T>(text: string, response: Response): Body<T> {
  try {
    return JSON.parse(text) as Body<T>;
  } catch {
    const type = response.headers.get('content-type') ?? 'no content type';
    throw new Error(`Expected JSON but got HTTP ${response.status} (${type}): ${text.slice(0, 200)}`);
  }
}

/** Send one GraphQL request. Pass `token: null` to send it without credentials. */
export async function gql<T>(
  query: string,
  options: { variables?: Record<string, unknown>; token?: string | null } = {},
): Promise<ApiResult<T>> {
  const token = options.token === undefined ? TOKEN : options.token;
  const response = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ query, variables: options.variables }),
    signal: AbortSignal.timeout(10_000),
  });
  const body = parseBody<T>(await response.text(), response);
  return {
    status: response.status,
    headers: response.headers,
    data: body.data ?? null,
    errors: body.errors ?? [],
  };
}

/** Like gql, but fails with the API's own error text unless the query succeeded. */
export async function gqlOk<T>(query: string, variables?: Record<string, unknown>) {
  const result = await gql<T>(query, { variables });
  if (result.status !== 200 || result.errors.length > 0 || !result.data) {
    throw new Error(`Query failed: HTTP ${result.status} ${JSON.stringify(result.errors)}`);
  }
  return { ...result, data: result.data };
}
