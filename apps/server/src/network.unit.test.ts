import type { NetworkInterfaceInfo } from 'node:os';
import { describe, expect, it } from 'vitest';
import {
  buildAdvertisedUrl,
  chooseAutomaticInterface,
  chooseDefaultAdvertisedUrl,
  classifyInterface,
  discoverInterfaces,
  isLoopbackAddress,
  resolveNetworkSelection,
} from './network.js';

function ipv4(address: string, internal = false): NetworkInterfaceInfo {
  return {
    address,
    netmask: '255.255.255.0',
    family: 'IPv4',
    mac: '11:22:33:44:55:66',
    internal,
    cidr: `${address}/24`,
  };
}

describe('network helpers', () => {
  it('does not invent a LAN address when none are detected', () => {
    expect(chooseDefaultAdvertisedUrl([], 3000, null)).toBe('http://127.0.0.1:3000');
  });

  it('honours an advertised URL override', () => {
    expect(
      chooseDefaultAdvertisedUrl(
        [{ iface: 'en0', address: '192.168.1.20', family: 'IPv4' }],
        3000,
        'http://playroom.local:3000/',
      ),
    ).toBe('http://playroom.local:3000');
  });

  it('builds an HTTP advertised URL from a selected address', () => {
    expect(buildAdvertisedUrl('10.0.0.8', 5173)).toBe('http://10.0.0.8:5173');
  });

  it('recognises loopback addresses', () => {
    expect(isLoopbackAddress('127.0.0.1')).toBe(true);
    expect(isLoopbackAddress('192.168.1.20')).toBe(false);
  });

  it('excludes loopback, link-local, VPN, and virtual interfaces from automatic LAN selection', () => {
    const discovered = discoverInterfaces(
      {
        lo0: [ipv4('127.0.0.1', true)],
        en0: [ipv4('192.168.10.20')],
        en5: [ipv4('169.254.12.4')],
        utun2: [ipv4('10.8.0.2')],
        bridge0: [ipv4('192.168.2.1')],
      },
      new Map([
        ['en0', 'Wi-Fi'],
        ['en5', 'USB Ethernet'],
        ['bridge0', 'Thunderbolt Bridge'],
      ]),
    );

    expect(discovered.find((entry) => entry.iface === 'lo0')?.suitableForLan).toBe(false);
    expect(discovered.find((entry) => entry.iface === 'en5')?.suitableForLan).toBe(false);
    expect(discovered.find((entry) => entry.iface === 'utun2')?.kind).toBe('tunnel');
    expect(discovered.find((entry) => entry.iface === 'bridge0')?.suitableForLan).toBe(false);
    expect(chooseAutomaticInterface(discovered, 'en0')?.address).toBe('192.168.10.20');
  });

  it('does not assume en0 is Wi-Fi and can prefer Ethernet on the default route', () => {
    expect(classifyInterface('en0', 'Ethernet')).toBe('ethernet');
    const discovered = discoverInterfaces(
      {
        en0: [ipv4('10.0.0.8')],
        en1: [ipv4('192.168.50.4')],
      },
      new Map([
        ['en0', 'Ethernet'],
        ['en1', 'Wi-Fi'],
      ]),
    );
    expect(chooseAutomaticInterface(discovered, 'en0')?.iface).toBe('en0');
  });

  it('presents alternatives when multiple suitable interfaces exist', () => {
    const discovered = discoverInterfaces(
      {
        en0: [ipv4('192.168.10.20')],
        en7: [ipv4('10.0.0.8')],
      },
      new Map([
        ['en0', 'Wi-Fi'],
        ['en7', 'USB 10/100/1000 LAN'],
      ]),
    );
    const selection = resolveNetworkSelection({
      mode: 'automatic',
      publicPort: 7420,
      interfaces: discovered,
      defaultIface: 'en0',
    });
    expect(selection.advertisedBaseUrl).toBe('http://192.168.10.20:7420');
    expect(selection.suitable).toHaveLength(2);
    expect(selection.warnings.some((warning) => warning.includes('More than one LAN interface'))).toBe(true);
  });

  it('warns and keeps local operator use when no suitable LAN address exists', () => {
    const discovered = discoverInterfaces({
      lo0: [ipv4('127.0.0.1', true)],
      utun0: [ipv4('10.8.0.2')],
    });
    const selection = resolveNetworkSelection({
      mode: 'automatic',
      publicPort: 7420,
      interfaces: discovered,
      defaultIface: null,
    });
    expect(selection.advertisedBaseUrl).toBe('http://127.0.0.1:7420');
    expect(selection.warnings[0]).toMatch(/No suitable LAN address/);
  });

  it('keeps a valid custom override even when it uses localhost', () => {
    const discovered = discoverInterfaces(
      { en0: [ipv4('192.168.10.20')] },
      new Map([['en0', 'Wi-Fi']]),
    );
    const selection = resolveNetworkSelection({
      mode: 'custom',
      customUrl: 'http://127.0.0.1:7420',
      publicPort: 7420,
      interfaces: discovered,
    });
    expect(selection.mode).toBe('custom');
    expect(selection.advertisedBaseUrl).toBe('http://127.0.0.1:7420');
    expect(selection.warnings.some((warning) => warning.includes('localhost'))).toBe(true);
  });

  it('warns when a manual interface becomes unavailable without changing the selected mode', () => {
    const discovered = discoverInterfaces(
      { en0: [ipv4('192.168.10.20')] },
      new Map([['en0', 'Wi-Fi']]),
    );
    const selection = resolveNetworkSelection({
      mode: 'interface',
      iface: 'en7',
      publicPort: 7420,
      interfaces: discovered,
      defaultIface: 'en0',
    });
    expect(selection.mode).toBe('interface');
    expect(selection.iface).toBe('en7');
    expect(selection.advertisedBaseUrl).toBe('http://192.168.10.20:7420');
    expect(selection.warnings[0]).toMatch(/unavailable/);
  });
});
