/** The API tests empty their database before every test, so it must never be the dev one. */
export function assertTestDatabase(url: string) {
  const { hostname, pathname } = new URL(url);
  if (hostname !== 'localhost' && hostname !== '127.0.0.1') throw new Error(`TEST_DATABASE_URL must be a local Postgres, not ${hostname}: the tests wipe it`);
  if (!pathname.endsWith('_test')) throw new Error(`TEST_DATABASE_URL must name a database ending in _test, not ${pathname.slice(1)}: the tests wipe it`);
}
