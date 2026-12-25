const PRODUCTION_PORT = '7420';

export function assertIsolatedBaseUrl(baseURL: string | undefined): asserts baseURL is string {
  if (!baseURL) {
    throw new Error('Playwright tests require an isolated base URL.');
  }
  const url = new URL(baseURL);
  if (url.port === PRODUCTION_PORT || (url.port === '' && url.hostname !== '127.0.0.1')) {
    throw new Error('Automated tests must not target the live Playroom production server on port 7420.');
  }
}

export async function assertIsolatedServer(baseURL: string): Promise<void> {
  assertIsolatedBaseUrl(baseURL);
  const response = await fetch(`${baseURL}/api/health`);
  if (!response.ok) {
    throw new Error(`Isolated test server health check failed: ${response.status}`);
  }
  const health = (await response.json()) as { testIsolation?: boolean; port?: number };
  if (!health.testIsolation) {
    throw new Error('The target server is not marked as an isolated test server.');
  }
  if (health.port === 7420) {
    throw new Error('The target server is bound to production port 7420.');
  }
}
