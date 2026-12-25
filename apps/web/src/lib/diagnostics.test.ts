import { describe, expect, it } from 'vitest';
import { buildDiagnosticReport, redactDiagnosticText } from './diagnostics';

describe('diagnostic redaction', () => {
  it('removes pairing credentials from copied diagnostics', () => {
    expect(redactDiagnosticText('http://192.168.1.20:7420/host?pair=secret-token')).toBe(
      'http://192.168.1.20:7420/host?pair=[redacted]',
    );
  });

  it('builds a report without host pairing secrets', () => {
    const report = buildDiagnosticReport({
      advertisedBaseUrl: 'http://192.168.1.20:7420',
      bindHost: '0.0.0.0',
      bindPort: 7420,
      publicPort: 7420,
      networkMode: 'automatic',
      selectedInterface: 'en0',
      playerJoinUrl: 'http://192.168.1.20:7420/play',
      connectTestUrl: 'http://192.168.1.20:7420/connect-test',
      warnings: [],
    });
    expect(report).toContain('Playroom diagnostics');
    expect(report).not.toContain('pair=');
  });
});
