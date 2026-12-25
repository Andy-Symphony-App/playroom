import { openDatabase } from '@playroom/storage';
import { describe, expect, it } from 'vitest';
import type { DiscoveredInterface } from './network.js';
import { NetworkService } from './network-service.js';

function iface(partial: Partial<DiscoveredInterface> & Pick<DiscoveredInterface, 'iface' | 'address'>): DiscoveredInterface {
  return {
    family: 'IPv4',
    internal: false,
    mac: null,
    kind: 'wifi',
    suitableForLan: true,
    exclusionReason: null,
    ...partial,
  };
}

describe('NetworkService', () => {
  it('defaults to automatic LAN selection and ignores loopback', () => {
    const database = openDatabase(':memory:');
    const service = new NetworkService({
      publicPort: 7420,
      advertisedUrlOverride: null,
      database,
      listInterfaces: () => [
        iface({ iface: 'lo0', address: '127.0.0.1', internal: true, kind: 'loopback', suitableForLan: false }),
        iface({ iface: 'en0', address: '192.168.10.20' }),
      ],
    });
    expect(service.snapshot().selection.mode).toBe('automatic');
    expect(service.advertisedBaseUrl()).toBe('http://192.168.10.20:7420');
    database.close();
  });

  it('does not silently replace a valid custom override after an address change', () => {
    const database = openDatabase(':memory:');
    let current = [iface({ iface: 'en0', address: '192.168.10.20' })];
    const service = new NetworkService({
      publicPort: 7420,
      advertisedUrlOverride: null,
      database,
      listInterfaces: () => current,
    });
    service.setCustomUrl('http://192.168.10.20:7420');
    current = [iface({ iface: 'en0', address: '192.168.10.44' })];
    expect(service.refresh()).toBe(true);
    expect(service.advertisedBaseUrl()).toBe('http://192.168.10.20:7420');
    expect(service.snapshot().selection.warnings.some((warning) => warning.includes('not currently assigned'))).toBe(
      true,
    );
    database.close();
  });

  it('updates the advertised URL when automatic selection sees a new address', () => {
    const database = openDatabase(':memory:');
    let current = [iface({ iface: 'en0', address: '192.168.10.20' })];
    const service = new NetworkService({
      publicPort: 7420,
      advertisedUrlOverride: null,
      database,
      listInterfaces: () => current,
    });
    current = [iface({ iface: 'en0', address: '192.168.10.44' })];
    expect(service.refresh()).toBe(true);
    expect(service.advertisedBaseUrl()).toBe('http://192.168.10.44:7420');
    database.close();
  });

  it('treats a localhost environment override as local-only mode', () => {
    const database = openDatabase(':memory:');
    const service = new NetworkService({
      publicPort: 7420,
      advertisedUrlOverride: 'http://127.0.0.1:7420',
      database,
      listInterfaces: () => [iface({ iface: 'en0', address: '192.168.10.20' })],
    });
    expect(service.snapshot().selection.mode).toBe('local-only');
    expect(service.advertisedBaseUrl()).toBe('http://127.0.0.1:7420');
    database.close();
  });
});
