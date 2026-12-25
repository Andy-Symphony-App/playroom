import { getPreference, setPreference, type PlayroomDatabase } from '@playroom/storage';
import {
  defaultRouteInterface,
  discoverInterfaces,
  isLoopbackUrl,
  parseAdvertisedUrl,
  resolveNetworkSelection,
  type DiscoveredInterface,
  type NetworkMode,
  type NetworkSelection,
} from './network.js';

const MODE_KEY = 'network.mode';
const IFACE_KEY = 'network.iface';
const CUSTOM_KEY = 'network.customUrl';

export interface NetworkServiceOptions {
  publicPort: number;
  advertisedUrlOverride: string | null;
  database: PlayroomDatabase;
  listInterfaces?: () => DiscoveredInterface[];
  now?: () => number;
}

export class NetworkService {
  private readonly publicPort: number;
  private readonly advertisedUrlOverride: string | null;
  private readonly database: PlayroomDatabase;
  private readonly listInterfaces: () => DiscoveredInterface[];
  private readonly now: () => number;
  private mode: NetworkMode;
  private iface: string | null;
  private customUrl: string | null;
  private interfaces: DiscoveredInterface[] = [];
  private selection: NetworkSelection;
  private lastChangeAt: number;
  private lastRemoteClientAt: number | null = null;
  private lastRemoteClientAddress: string | null = null;
  private timer: NodeJS.Timeout | null = null;

  constructor(options: NetworkServiceOptions) {
    this.publicPort = options.publicPort;
    this.advertisedUrlOverride = options.advertisedUrlOverride;
    this.database = options.database;
    this.listInterfaces = options.listInterfaces ?? (() => discoverInterfaces());
    this.now = options.now ?? Date.now;
    const persistedMode = getPreference(this.database.db, MODE_KEY) as NetworkMode | null;
    this.mode = this.advertisedUrlOverride
      ? isLoopbackUrl(this.advertisedUrlOverride)
        ? 'local-only'
        : 'custom'
      : persistedMode && ['automatic', 'interface', 'custom', 'local-only'].includes(persistedMode)
        ? persistedMode
        : 'automatic';
    this.iface = getPreference(this.database.db, IFACE_KEY) || null;
    this.customUrl = this.advertisedUrlOverride ?? (getPreference(this.database.db, CUSTOM_KEY) || null);
    this.interfaces = this.listInterfaces();
    this.selection = this.compute();
    this.lastChangeAt = this.now();
  }

  start(onChange: () => void, intervalMs = 3000): void {
    this.stop();
    this.timer = setInterval(() => {
      if (this.refresh()) {
        onChange();
      }
    }, intervalMs);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  snapshot(): {
    interfaces: DiscoveredInterface[];
    selection: NetworkSelection;
    lastChangeAt: number;
    lastRemoteClientAt: number | null;
    lastRemoteClientAddress: string | null;
  } {
    return {
      interfaces: this.interfaces,
      selection: this.selection,
      lastChangeAt: this.lastChangeAt,
      lastRemoteClientAt: this.lastRemoteClientAt,
      lastRemoteClientAddress: this.lastRemoteClientAddress,
    };
  }

  advertisedBaseUrl(): string {
    return this.selection.advertisedBaseUrl;
  }

  noteRemoteClient(address: string | undefined): void {
    if (!address || address === '127.0.0.1' || address === '::1' || address === '::ffff:127.0.0.1') {
      return;
    }
    this.lastRemoteClientAt = this.now();
    this.lastRemoteClientAddress = address.replace('::ffff:', '');
  }

  setAutomatic(): NetworkSelection {
    this.mode = 'automatic';
    this.persist();
    return this.apply();
  }

  setInterface(iface: string): NetworkSelection {
    this.mode = 'interface';
    this.iface = iface;
    this.persist();
    return this.apply();
  }

  setCustomUrl(url: string): NetworkSelection {
    const normalised = url.replace(/\/$/, '');
    if (!parseAdvertisedUrl(normalised)) {
      throw new Error('Enter a valid advertised URL.');
    }
    this.mode = isLoopbackUrl(normalised) ? 'local-only' : 'custom';
    this.customUrl = normalised;
    this.persist();
    return this.apply();
  }

  setLocalOnly(): NetworkSelection {
    this.mode = 'local-only';
    this.persist();
    return this.apply();
  }

  refresh(): boolean {
    const previous = JSON.stringify({
      interfaces: this.interfaces,
      url: this.selection.advertisedBaseUrl,
      warnings: this.selection.warnings,
    });
    this.interfaces = this.listInterfaces();
    this.selection = this.compute();
    const next = JSON.stringify({
      interfaces: this.interfaces,
      url: this.selection.advertisedBaseUrl,
      warnings: this.selection.warnings,
    });
    if (previous !== next) {
      this.lastChangeAt = this.now();
      return true;
    }
    return false;
  }

  private apply(): NetworkSelection {
    this.interfaces = this.listInterfaces();
    this.selection = this.compute();
    this.lastChangeAt = this.now();
    return this.selection;
  }

  private compute(): NetworkSelection {
    return resolveNetworkSelection({
      mode: this.mode,
      iface: this.iface,
      customUrl: this.customUrl,
      publicPort: this.publicPort,
      interfaces: this.interfaces,
      defaultIface: defaultRouteInterface(),
    });
  }

  private persist(): void {
    if (this.advertisedUrlOverride) {
      return;
    }
    setPreference(this.database.db, MODE_KEY, this.mode);
    setPreference(this.database.db, IFACE_KEY, this.iface ?? '');
    setPreference(this.database.db, CUSTOM_KEY, this.customUrl ?? '');
  }
}
