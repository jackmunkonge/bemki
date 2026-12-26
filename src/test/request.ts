/** The request the mocked `next/headers` reports to the code under test. */
export const request = { headers: new Headers(), cookies: new Map<string, string>() };

export function resetRequest() {
  request.headers = new Headers();
  request.cookies = new Map();
}

export function requestHeaders() {
  const h = new Headers(request.headers);
  if (request.cookies.size) h.set('cookie', [...request.cookies].map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('; '));
  return h;
}

/** What the mocked `redirect` throws. Next.js throws too, so code after a redirect never runs. */
export class Redirect extends Error {
  constructor(public url: string) {
    super(`Redirect to ${url}`);
  }
}
