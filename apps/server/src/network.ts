import { execFileSync } from 'node:child_process';
import os from 'node:os';
import type { NetworkAddress } from '@playroom/shared';

export type InterfaceKind =
  | 'wifi'
  | 'ethernet'
  | 'hotspot'
  | 'vpn'
  | 'tunnel'
  | 'virtual'
  | 'loopback'
  | 'other';

export type NetworkMode = 'automatic' | 'interface' | 'custom' | 'local-only';

export interface DiscoveredInterface {
  iface: string;
  address: string;
  family: 'IPv4';
  internal: boolean;
  mac: string | null;
  kind: InterfaceKind;
  suitableForLan: boolean;
  exclusionReason: string | null;
}

export interface NetworkSelection {
  mode: NetworkMode;
  iface: string | null;
  advertisedBaseUrl: string;
  selected: DiscoveredInterface | null;
  suitable: DiscoveredInterface[];
  warnings: string[];
}

const VPN_PREFIXES = ['utun', 'ipsec', 'ppp', 'tun', 'tap', 'wg', 'gif', 'stf'];
const VIRTUAL_PREFIXES = ['awdl', 'llw', 'anpi', 'ap', 'vmenet', 'vmnet', 'docker', 'veth', 'bridge'];

export function isLoopbackAddress(ip: string | undefined): boolean {
  if (!ip) {
    return false;
  }
  return ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1' || ip.startsWith('127.');
}

export function isLinkLocalAddress(ip: string): boolean {
  return ip.startsWith('169.254.');
}

export function buildAdvertisedUrl(address: string, publicPort: number): string {
  return `http://${address}:${publicPort}`;
}

export function parseAdvertisedUrl(value: string): URL | null {
  try {
    const url = new URL(value);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return null;
    }
    return url;
  } catch {
    return null;
  }
}

export function isLoopbackUrl(value: string): boolean {
  const url = parseAdvertisedUrl(value);
  if (!url) {
    return false;
  }
  return url.hostname === 'localhost' || isLoopbackAddress(url.hostname);
}

function hardwarePorts(): Map<string, string> {
  const ports = new Map<string, string>();
  try {
    const output = execFileSync('networksetup', ['-listallhardwareports'], {
      encoding: 'utf8',
      timeout: 1500,
    });
    let currentPort = '';
    for (const line of output.split('\n')) {
      if (line.startsWith('Hardware Port:')) {
        currentPort = line.slice('Hardware Port:'.length).trim();
      } else if (line.startsWith('Device:')) {
        const device = line.slice('Device:'.length).trim();
        if (device && currentPort) {
          ports.set(device, currentPort);
        }
      }
    }
  } catch {
    return ports;
  }
  return ports;
}

export function defaultRouteInterface(): string | null {
  try {
    const output = execFileSync('route', ['-n', 'get', 'default'], {
      encoding: 'utf8',
      timeout: 1500,
    });
    const match = output.match(/interface:\s+(\S+)/);
    return match?.[1] ?? null;
  } catch {
    return null;
  }
}

export function classifyInterface(iface: string, hardwarePort?: string): InterfaceKind {
  const name = iface.toLowerCase();
  const port = (hardwarePort ?? '').toLowerCase();
  if (name === 'lo0' || name === 'lo' || name.startsWith('lo')) {
    return 'loopback';
  }
  if (VPN_PREFIXES.some((prefix) => name.startsWith(prefix))) {
    return name.startsWith('utun') || name.startsWith('tun') || name.startsWith('tap') || name.startsWith('gif')
      ? 'tunnel'
      : 'vpn';
  }
  if (port.includes('wi-fi') || port.includes('wifi') || port.includes('airport')) {
    return 'wifi';
  }
  if (port.includes('iphone') || port.includes('hotspot') || name === 'bridge100') {
    return 'hotspot';
  }
  if (port.includes('ethernet') || (port.includes('thunderbolt') && !port.includes('bridge'))) {
    return 'ethernet';
  }
  if (port.includes('bridge') || VIRTUAL_PREFIXES.some((prefix) => name.startsWith(prefix))) {
    return 'virtual';
  }
  return 'other';
}

function exclusionReason(entry: DiscoveredInterface): string | null {
  if (entry.internal || entry.kind === 'loopback' || isLoopbackAddress(entry.address)) {
    return 'Loopback addresses cannot be used by phones.';
  }
  if (isLinkLocalAddress(entry.address)) {
    return 'Link-local addresses are not suitable for player connections.';
  }
  if (entry.kind === 'vpn' || entry.kind === 'tunnel') {
    return 'VPN and tunnel interfaces are excluded from automatic selection.';
  }
  if (entry.kind === 'virtual') {
    return 'Virtual interfaces are excluded from automatic selection.';
  }
  return null;
}

export function discoverInterfaces(
  source: NodeJS.Dict<os.NetworkInterfaceInfo[]> = os.networkInterfaces(),
  ports: Map<string, string> = hardwarePorts(),
): DiscoveredInterface[] {
  const discovered: DiscoveredInterface[] = [];
  for (const [iface, entries] of Object.entries(source)) {
    for (const entry of entries ?? []) {
      if (entry.family !== 'IPv4') {
        continue;
      }
      const classified: DiscoveredInterface = {
        iface,
        address: entry.address,
        family: 'IPv4',
        internal: Boolean(entry.internal),
        mac: entry.mac && entry.mac !== '00:00:00:00:00:00' ? entry.mac : null,
        kind: classifyInterface(iface, ports.get(iface)),
        suitableForLan: false,
        exclusionReason: null,
      };
      classified.exclusionReason = exclusionReason(classified);
      classified.suitableForLan = classified.exclusionReason === null;
      discovered.push(classified);
    }
  }
  return discovered;
}

export function listLanAddresses(
  interfaces: DiscoveredInterface[] = discoverInterfaces(),
): NetworkAddress[] {
  return interfaces
    .filter((entry) => entry.suitableForLan)
    .map((entry) => ({
      iface: entry.iface,
      address: entry.address,
      family: 'IPv4' as const,
    }));
}

function rank(entry: DiscoveredInterface, defaultIface: string | null): number {
  let score = 0;
  if (defaultIface && entry.iface === defaultIface) {
    score += 50;
  }
  if (entry.kind === 'wifi') score += 20;
  if (entry.kind === 'ethernet') score += 18;
  if (entry.kind === 'hotspot') score += 16;
  if (entry.kind === 'other') score += 8;
  return score;
}

export function chooseAutomaticInterface(
  interfaces: DiscoveredInterface[],
  defaultIface: string | null = defaultRouteInterface(),
): DiscoveredInterface | null {
  const suitable = interfaces.filter((entry) => entry.suitableForLan);
  if (suitable.length === 0) {
    return null;
  }
  return [...suitable].sort((left, right) => rank(right, defaultIface) - rank(left, defaultIface))[0] ?? null;
}

export function localOnlyUrl(publicPort: number): string {
  return `http://127.0.0.1:${publicPort}`;
}

export function resolveNetworkSelection(input: {
  mode: NetworkMode;
  iface?: string | null;
  customUrl?: string | null;
  publicPort: number;
  interfaces: DiscoveredInterface[];
  defaultIface?: string | null;
}): NetworkSelection {
  const suitable = input.interfaces.filter((entry) => entry.suitableForLan);
  const warnings: string[] = [];

  if (input.mode === 'local-only') {
    warnings.push('Local-only mode is active. Phones cannot use 127.0.0.1.');
    return {
      mode: 'local-only',
      iface: null,
      advertisedBaseUrl: localOnlyUrl(input.publicPort),
      selected: null,
      suitable,
      warnings,
    };
  }

  if (input.mode === 'custom') {
    const custom = input.customUrl?.replace(/\/$/, '') ?? '';
    const parsed = parseAdvertisedUrl(custom);
    if (!parsed) {
      warnings.push('The custom advertised URL is invalid. Automatic selection is being used instead.');
      return resolveNetworkSelection({ ...input, mode: 'automatic', customUrl: null });
    }
    if (isLoopbackUrl(custom)) {
      warnings.push('The custom URL uses localhost. Phones on the LAN cannot open that address.');
    } else {
      const host = parsed.hostname;
      const localMatch = input.interfaces.find((entry) => entry.address === host);
      if (localMatch && !localMatch.suitableForLan) {
        warnings.push(`The custom address ${host} is on ${localMatch.iface}, which is not a normal LAN interface.`);
      }
      if (/^\d+\.\d+\.\d+\.\d+$/.test(host) && !localMatch) {
        warnings.push(`The custom address ${host} is not currently assigned to this Mac.`);
      }
    }
    return {
      mode: 'custom',
      iface: input.interfaces.find((entry) => entry.address === parsed.hostname)?.iface ?? null,
      advertisedBaseUrl: custom,
      selected: input.interfaces.find((entry) => entry.address === parsed.hostname) ?? null,
      suitable,
      warnings,
    };
  }

  if (input.mode === 'interface') {
    const selected =
      input.interfaces.find((entry) => entry.iface === input.iface && entry.suitableForLan) ??
      input.interfaces.find((entry) => entry.iface === input.iface && !entry.internal) ??
      null;
    if (!selected) {
      const fallback = resolveNetworkSelection({ ...input, mode: 'automatic', iface: null });
      return {
        ...fallback,
        mode: 'interface',
        iface: input.iface ?? null,
        warnings: [
          `Interface ${input.iface ?? 'unknown'} is unavailable. Automatic selection is being used until it returns.`,
          ...fallback.warnings,
        ],
      };
    }
    if (!selected.suitableForLan) {
      warnings.push(selected.exclusionReason ?? 'The selected interface is not a normal LAN interface.');
    }
    return {
      mode: 'interface',
      iface: selected.iface,
      advertisedBaseUrl: buildAdvertisedUrl(selected.address, input.publicPort),
      selected,
      suitable,
      warnings,
    };
  }

  const selected = chooseAutomaticInterface(input.interfaces, input.defaultIface ?? null);
  if (!selected) {
    warnings.push('No suitable LAN address is available. Local operator use still works on this Mac.');
    return {
      mode: 'automatic',
      iface: null,
      advertisedBaseUrl: localOnlyUrl(input.publicPort),
      selected: null,
      suitable,
      warnings,
    };
  }
  if (suitable.length > 1) {
    warnings.push('More than one LAN interface is available. Confirm the selected address is the network phones will join.');
  }
  return {
    mode: 'automatic',
    iface: selected.iface,
    advertisedBaseUrl: buildAdvertisedUrl(selected.address, input.publicPort),
    selected,
    suitable,
    warnings,
  };
}

export function chooseDefaultAdvertisedUrl(
  addresses: NetworkAddress[],
  publicPort: number,
  override: string | null,
): string {
  if (override) {
    return override.replace(/\/$/, '');
  }
  const discovered = addresses.map((entry) => ({
    iface: entry.iface,
    address: entry.address,
    family: 'IPv4' as const,
    internal: false,
    mac: null,
    kind: classifyInterface(entry.iface),
    suitableForLan: !isLoopbackAddress(entry.address) && !isLinkLocalAddress(entry.address),
    exclusionReason: null,
  }));
  return resolveNetworkSelection({
    mode: 'automatic',
    publicPort,
    interfaces: discovered,
    defaultIface: null,
  }).advertisedBaseUrl;
}
