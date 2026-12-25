export function redactDiagnosticText(value: string): string {
  return value
    .replace(/pair=[^&\s]+/gi, 'pair=[redacted]')
    .replace(/operator token[^\n]*/gi, 'Operator token: [redacted]')
    .replace(/reconnectToken":"[^"]+"/gi, 'reconnectToken":"[redacted]"')
    .replace(/hostToken":"[^"]+"/gi, 'hostToken":"[redacted]"');
}

export function buildDiagnosticReport(input: {
  advertisedBaseUrl: string;
  bindHost: string;
  bindPort: number;
  publicPort: number;
  networkMode: string;
  selectedInterface: string | null;
  playerJoinUrl: string;
  connectTestUrl: string;
  warnings: string[];
}): string {
  return redactDiagnosticText(
    [
      'Playroom diagnostics',
      `Advertised URL: ${input.advertisedBaseUrl}`,
      `Bind: ${input.bindHost}:${input.bindPort}`,
      `Public port: ${input.publicPort}`,
      `Network mode: ${input.networkMode}`,
      `Selected interface: ${input.selectedInterface ?? 'none'}`,
      `Player URL: ${input.playerJoinUrl}`,
      `Connection test: ${input.connectTestUrl}`,
      `Warnings: ${input.warnings.join(' | ') || 'none'}`,
    ].join('\n'),
  );
}
