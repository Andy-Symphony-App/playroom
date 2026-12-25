import {
  DEFAULT_HOST_GRACE_MS,
  DEFAULT_MIN_PLAYERS,
  PLAYER_COLOURS,
  normalizeAvatar,
  pickUnusedAvatar,
  type ClientRole,
  type ContentProfileId,
  type DeviceCapabilityReport,
  type GameCategory,
  type OperatorDiagnostics,
  type PlayerAvatar,
  type PlayerCredentials,
  type PublicPlayer,
  type PublicGameplayState,
  type PublicSessionState,
  type TvScreen,
} from '@playroom/shared';
import { getGame, listPublicGames, parseGameConfig } from '@playroom/game-engine';
import type { HostCommand } from '@playroom/shared';
import { PlayroomError } from './errors.js';
import { createToken, tokensEqual } from './tokens.js';

interface PlayerRecord extends PublicPlayer {
  reconnectToken: string;
  socketId: string | null;
  capabilities: DeviceCapabilityReport | null;
  localPlayerKey: string | null;
}

export interface PlayerJoinInput {
  displayName: string;
  avatar: PlayerAvatar;
  colour: string;
  householdProfileId?: string | null | undefined;
  localPlayerKey?: string | null | undefined;
}

export interface SessionManagerOptions {
  maxPlayers: number;
  hostGraceMs?: number;
  now?: () => number;
  advertisedBaseUrl: string;
  simulationEnabled?: boolean;
  getContentProfile?: () => ContentProfileId;
  countMatchingContent?: (config: Record<string, string | number> | null, players: PublicPlayer[], gameId: string | null) => number | null;
  listQuizPacks?: () => PublicSessionState['quizPacks'];
}

export class SessionManager {
  private readonly now: () => number;
  private readonly maxPlayers: number;
  private readonly hostGraceMs: number;
  private readonly simulationEnabled: boolean;
  private readonly getContentProfile: () => ContentProfileId;
  private readonly countMatchingContent: NonNullable<SessionManagerOptions['countMatchingContent']>;
  private readonly listQuizPacks: () => PublicSessionState['quizPacks'];
  private advertisedBaseUrl: string;
  private sessionId = createToken(16);
  private screen: TvScreen = 'welcome';
  private selectedCategory: GameCategory | null = null;
  private selectedGameId: string | null = null;
  private gameConfig: Record<string, string | number> | null = null;
  private players = new Map<string, PlayerRecord>();
  private hostPlayerId: string | null = null;
  private hostDisconnectedAt: number | null = null;
  private hostNotice: string | null = null;
  private hostNoticeId = 0;
  private skippedPromptIds = new Set<string>();
  private gameplay: PublicGameplayState | null = null;

  constructor(options: SessionManagerOptions) {
    this.maxPlayers = options.maxPlayers;
    this.hostGraceMs = options.hostGraceMs ?? DEFAULT_HOST_GRACE_MS;
    this.advertisedBaseUrl = options.advertisedBaseUrl;
    this.now = options.now ?? Date.now;
    this.simulationEnabled = options.simulationEnabled ?? false;
    this.getContentProfile = options.getContentProfile ?? (() => 'all-ages');
    this.countMatchingContent = options.countMatchingContent ?? (() => null);
    this.listQuizPacks = options.listQuizPacks ?? (() => []);
  }

  getSessionId(): string {
    return this.sessionId;
  }

  getAdvertisedBaseUrl(): string {
    return this.advertisedBaseUrl;
  }

  setAdvertisedBaseUrl(url: string): void {
    this.advertisedBaseUrl = url.replace(/\/$/, '');
  }

  getPlayerJoinUrl(): string {
    return `${this.advertisedBaseUrl}/play`;
  }

  getHostGraceMs(): number {
    return this.hostGraceMs;
  }

  isHostSocket(socketId: string): boolean {
    const host = this.getHostRecord();
    return Boolean(host?.connected && host.socketId === socketId);
  }

  getHostSocketId(): string | null {
    return this.getHostRecord()?.socketId ?? null;
  }

  getHostPlayerId(): string | null {
    return this.hostPlayerId;
  }

  joinPlayer(input: PlayerJoinInput, socketId: string, options: { simulated?: boolean } = {}): PlayerCredentials {
    if (this.players.size >= this.maxPlayers) {
      throw new PlayroomError('SESSION_FULL', `This session already has ${this.maxPlayers} players.`);
    }
    this.assertNameAvailable(input.displayName);

    const player: PlayerRecord = {
      id: createToken(12),
      displayName: input.displayName,
      avatar: normalizeAvatar(input.avatar),
      colour: input.colour,
      connected: true,
      joinedAt: this.now(),
      householdProfileId: input.householdProfileId ?? null,
      localPlayerKey: input.localPlayerKey ?? null,
      simulated: options.simulated ?? false,
      isHost: false,
      reconnectToken: createToken(24),
      socketId,
      capabilities: null,
    };
    this.players.set(player.id, player);
    if (!this.hostPlayerId) {
      this.assignHost(player.id, `${player.displayName} is now the host.`);
    }
    if (this.screen === 'welcome') {
      this.screen = 'main-menu';
    }
    return {
      sessionId: this.sessionId,
      playerId: player.id,
      reconnectToken: player.reconnectToken,
    };
  }

  updatePlayer(socketId: string, input: PlayerJoinInput): PublicPlayer {
    const playerId = this.findPlayerIdBySocket(socketId);
    if (!playerId) {
      throw new PlayroomError('PLAYER_UNAUTHORISED', 'Join the session before editing a profile.');
    }
    const player = this.players.get(playerId);
    if (!player) {
      throw new PlayroomError('UNKNOWN_PLAYER', 'That player is not in the session.');
    }
    this.assertNameAvailable(input.displayName, player.id);
    player.displayName = input.displayName;
    player.avatar = normalizeAvatar(input.avatar);
    player.colour = input.colour;
    player.householdProfileId = input.householdProfileId ?? null;
    if (input.localPlayerKey) {
      player.localPlayerKey = input.localPlayerKey;
    }
    return this.toPublicPlayer(player);
  }

  simulateJoin(input?: Partial<PlayerJoinInput>): PlayerCredentials {
    this.assertSimulationEnabled();
    const index = this.players.size;
    return this.joinPlayer(
      {
        displayName: input?.displayName ?? `Sim ${index + 1}`,
        avatar: input?.avatar ?? pickUnusedAvatar([...this.players.values()].map((player) => player.avatar)),
        colour: input?.colour ?? PLAYER_COLOURS.find((colour) => ![...this.players.values()].some((player) => player.colour === colour)) ?? PLAYER_COLOURS[index % PLAYER_COLOURS.length]!,
        householdProfileId: input?.householdProfileId ?? null,
      },
      `simulated-${createToken(6)}`,
      { simulated: true },
    );
  }

  simulateDisconnect(playerId: string): void {
    this.assertSimulationEnabled();
    const player = this.requireSimulatedPlayer(playerId);
    this.markPlayerRecordDisconnected(player);
  }

  simulateReconnect(playerId: string): void {
    this.assertSimulationEnabled();
    const player = this.requireSimulatedPlayer(playerId);
    player.connected = true;
    player.socketId = `simulated-${player.id}`;
    if (this.hostPlayerId === player.id) {
      this.hostDisconnectedAt = null;
    }
  }

  simulateRemove(playerId: string): void {
    this.assertSimulationEnabled();
    this.requireSimulatedPlayer(playerId);
    if (playerId === this.hostPlayerId) {
      throw new PlayroomError('HOST_KICK_FORBIDDEN', 'Transfer hosting before removing the current host.');
    }
    this.players.delete(playerId);
  }

  resumePlayer(
    sessionId: string,
    playerId: string,
    reconnectToken: string,
    socketId: string,
  ): { credentials: PlayerCredentials; previousSocketId: string | null } {
    this.assertCurrentSession(sessionId);
    const player = this.players.get(playerId);
    if (!player || !tokensEqual(player.reconnectToken, reconnectToken)) {
      throw new PlayroomError('PLAYER_UNAUTHORISED', 'Player credentials are invalid.');
    }
    const previousSocketId = player.socketId;
    player.socketId = socketId;
    player.connected = true;
    if (this.hostPlayerId === player.id) {
      this.hostDisconnectedAt = null;
    }
    return {
      credentials: {
        sessionId: this.sessionId,
        playerId: player.id,
        reconnectToken: player.reconnectToken,
      },
      previousSocketId,
    };
  }

  markPlayerDisconnected(socketId: string): void {
    for (const player of this.players.values()) {
      if (player.socketId === socketId) {
        this.markPlayerRecordDisconnected(player);
      }
    }
  }

  setPlayerCapabilities(playerId: string, report: DeviceCapabilityReport): void {
    const player = this.players.get(playerId);
    if (player) {
      player.capabilities = report;
    }
  }

  transferHost(socketId: string, playerId: string): void {
    if (!this.isHostSocket(socketId)) {
      throw new PlayroomError('HOST_UNAUTHORISED', 'Only the current host can transfer hosting.');
    }
    const target = this.players.get(playerId);
    if (!target) {
      throw new PlayroomError('UNKNOWN_PLAYER', 'That player is not in the session.');
    }
    if (!target.connected) {
      throw new PlayroomError('HOST_TRANSFER_UNAVAILABLE', 'Hosting can only be transferred to a connected player.');
    }
    if (target.id === this.hostPlayerId) {
      throw new PlayroomError('HOST_TRANSFER_UNAVAILABLE', 'That player is already the host.');
    }
    this.assignHost(target.id, `${target.displayName} is now the host.`);
  }

  assignHostByOperator(playerId: string): void {
    const target = this.players.get(playerId);
    if (!target) {
      throw new PlayroomError('UNKNOWN_PLAYER', 'That player is not in the session.');
    }
    if (target.id === this.hostPlayerId) {
      throw new PlayroomError('HOST_TRANSFER_UNAVAILABLE', 'That player is already the host.');
    }
    this.assignHost(target.id, `${target.displayName} is now the host.`);
  }

  tickHost(): boolean {
    if (!this.hostPlayerId || this.hostDisconnectedAt === null) {
      return false;
    }
    if (this.now() - this.hostDisconnectedAt < this.hostGraceMs) {
      return false;
    }
    const replacement = this.pickReplacementHost();
    if (!replacement) {
      return false;
    }
    this.assignHost(replacement.id, `${replacement.displayName} is now the host.`);
    return true;
  }

  applyHostCommand(socketId: string, command: HostCommand): void {
    if (!this.isHostSocket(socketId)) {
      throw new PlayroomError('HOST_UNAUTHORISED', 'Only the current host can control the session.');
    }

    if (this.screen === 'playing' && command.type.startsWith('navigate.')) {
      throw new PlayroomError('GAME_IN_PROGRESS', 'Finish or abort the game before navigating.');
    }

    switch (command.type) {
      case 'navigate.welcome':
        this.screen = 'welcome';
        return;
      case 'navigate.main-menu':
        this.screen = 'main-menu';
        this.selectedCategory = null;
        this.selectedGameId = null;
        return;
      case 'navigate.category':
        this.selectedCategory = command.category;
        this.selectedGameId = null;
        this.screen = 'category';
        return;
      case 'navigate.game': {
        const game = getGame(command.gameId);
        if (!game) {
          throw new PlayroomError('UNKNOWN_GAME', 'That game is not in the catalogue.');
        }
        this.selectedGameId = game.id;
        this.selectedCategory = game.category;
        this.gameConfig = { ...game.defaultConfig };
        this.screen = 'game-info';
        return;
      }
      case 'navigate.config': {
        const game = this.requireSelectedGame();
        if (game.availability === 'coming-soon') {
          throw new PlayroomError('GAME_UNAVAILABLE', 'This game is not available yet.');
        }
        this.gameConfig = this.gameConfig ?? { ...game.defaultConfig };
        this.screen = 'game-config';
        return;
      }
      case 'navigate.lobby': {
        const game = this.requireSelectedGame();
        if (game.availability === 'coming-soon') {
          throw new PlayroomError('GAME_UNAVAILABLE', 'This game is not available yet.');
        }
        if (command.config) {
          // Validate before navigating so an invalid setting keeps the host on the settings screen.
          this.gameConfig = this.readGameConfig(game.id, command.config);
        }
        this.screen = 'lobby';
        return;
      }
      case 'navigate.back':
        this.goBack();
        return;
      case 'config.update': {
        const game = this.requireSelectedGame();
        if (game.availability === 'coming-soon') {
          throw new PlayroomError('GAME_UNAVAILABLE', 'This game is not available yet.');
        }
        this.gameConfig = this.readGameConfig(game.id, command.config);
        return;
      }
      case 'player.kick': {
        if (command.playerId === this.hostPlayerId) {
          throw new PlayroomError('HOST_KICK_FORBIDDEN', 'Transfer hosting before removing the current host.');
        }
        if (!this.players.delete(command.playerId)) {
          throw new PlayroomError('UNKNOWN_PLAYER', 'That player is not in the session.');
        }
        return;
      }
      case 'host.transfer':
        this.transferHost(socketId, command.playerId);
        return;
      case 'prompt.skip':
        this.skippedPromptIds.add(command.promptId);
        return;
      case 'game.start':
      case 'game.pause':
      case 'game.resume':
      case 'game.skip':
      case 'game.advance':
      case 'game.belief-extend':
      case 'game.doodle-extend':
      case 'game.doodle-finish':
      case 'game.doodle-previous':
      case 'game.doodle-replay':
      case 'game.doodle-skip-replay':
      case 'game.doodle-hide':
      case 'game.doodle-skip-awards':
      case 'game.signals-extend':
      case 'game.signals-void':
      case 'game.abort':
      case 'game.return-menu':
      case 'game.rematch':
      case 'game.audio':
      case 'content.flag':
        throw new PlayroomError('GAME_RUNTIME', 'Game commands are handled by the active game.');
      default: {
        const exhaustive: never = command;
        throw new PlayroomError('UNKNOWN_COMMAND', `Unsupported command: ${String(exhaustive)}`);
      }
    }
  }

  setGameplay(gameplay: PublicGameplayState | null): void {
    this.gameplay = gameplay;
    if (gameplay && gameplay.phase !== 'complete' && gameplay.phase !== 'aborted') {
      this.screen = 'playing';
    }
  }

  enterPlaying(): void {
    this.screen = 'playing';
  }

  enterLobby(): void {
    this.gameplay = null;
    this.screen = 'lobby';
  }

  returnToMenu(): void {
    this.gameplay = null;
    this.screen = 'main-menu';
    this.selectedCategory = null;
    this.selectedGameId = null;
    this.gameConfig = null;
  }

  listPlayers(): PublicPlayer[] {
    return [...this.players.values()].map((player) => this.toPublicPlayer(player));
  }

  playerIdentityKey(playerId: string): string {
    const player = this.players.get(playerId);
    if (!player) {
      return `player:${playerId}`;
    }
    if (player.householdProfileId) {
      return `household:${player.householdProfileId}`;
    }
    if (player.localPlayerKey) {
      return `guest:${player.localPlayerKey}`;
    }
    return `name:${player.displayName.toLowerCase()}`;
  }

  getSkippedPromptIds(): string[] {
    return [...this.skippedPromptIds];
  }

  skipPrompt(promptId: string): void {
    this.skippedPromptIds.add(promptId);
  }

  reset(): void {
    this.sessionId = createToken(16);
    this.screen = 'welcome';
    this.selectedCategory = null;
    this.selectedGameId = null;
    this.gameConfig = null;
    this.players.clear();
    this.hostPlayerId = null;
    this.hostDisconnectedAt = null;
    this.hostNotice = null;
    this.hostNoticeId = 0;
    this.skippedPromptIds.clear();
    this.gameplay = null;
  }

  getPublicState(): PublicSessionState {
    const host = this.getHostRecord();
    return {
      sessionId: this.sessionId,
      screen: this.screen,
      selectedCategory: this.selectedCategory,
      selectedGameId: this.selectedGameId,
      gameConfig: this.gameConfig,
      players: [...this.players.values()].map((player) => this.toPublicPlayer(player)),
      host: {
        playerId: this.hostPlayerId,
        connected: Boolean(host?.connected),
        notice: this.hostNotice,
        noticeId: this.hostNoticeId,
      },
      catalogue: listPublicGames(),
      advertisedBaseUrl: this.advertisedBaseUrl,
      playerJoinUrl: this.getPlayerJoinUrl(),
      maxPlayers: this.maxPlayers,
      matchingContentCount: this.screen === 'playing' ? null : this.countMatchingContent(this.gameConfig, this.listPlayers().filter((player) => player.connected), this.selectedGameId),
      quizPacks: this.screen === 'playing' ? [] : this.listQuizPacks(),
      contentProfile: this.getContentProfile(),
      simulationEnabled: this.simulationEnabled,
      gameplay: this.gameplay,
    };
  }

  getOperatorDiagnostics(input: {
    serverStartedAt: number;
    bindHost: string;
    bindPort: number;
    publicPort: number;
    detectedAddresses: OperatorDiagnostics['detectedAddresses'];
    connectedClients: OperatorDiagnostics['connectedClients'];
    networkMode?: OperatorDiagnostics['networkMode'];
    selectedInterface?: string | null;
    selectedInterfaceKind?: OperatorDiagnostics['selectedInterfaceKind'];
    discoveredInterfaces?: OperatorDiagnostics['discoveredInterfaces'];
    networkWarnings?: string[];
    lastNetworkChangeAt?: number;
    connectTestUrl?: string;
    lanQrAvailable?: boolean;
    listeningOnLan?: boolean;
    advertisedAddressValid?: boolean;
    remoteClientObserved?: boolean;
    lastRemoteClientAt?: number | null;
    lastRemoteClientAddress?: string | null;
    sessionSummary?: OperatorDiagnostics['sessionSummary'];
  }): OperatorDiagnostics {
    const players = [...this.players.values()];
    const host = this.getHostRecord();
    return {
      serverStartedAt: input.serverStartedAt,
      bindHost: input.bindHost,
      bindPort: input.bindPort,
      publicPort: input.publicPort,
      advertisedBaseUrl: this.advertisedBaseUrl,
      detectedAddresses: input.detectedAddresses,
      playerJoinUrl: this.getPlayerJoinUrl(),
      hostGraceMs: this.hostGraceMs,
      connectedClients: input.connectedClients,
      httpsRequiredForSensors: true,
      localOnly: true,
      networkMode: input.networkMode ?? 'automatic',
      selectedInterface: input.selectedInterface ?? null,
      selectedInterfaceKind: input.selectedInterfaceKind ?? null,
      discoveredInterfaces: input.discoveredInterfaces ?? [],
      networkWarnings: input.networkWarnings ?? [],
      lastNetworkChangeAt: input.lastNetworkChangeAt ?? 0,
      connectTestUrl: input.connectTestUrl ?? `${this.advertisedBaseUrl}/connect-test`,
      lanQrAvailable: input.lanQrAvailable ?? true,
      health: {
        serverRunning: true,
        listeningOnLan: input.listeningOnLan ?? input.bindHost === '0.0.0.0',
        advertisedAddressValid: input.advertisedAddressValid ?? true,
        localServerReachable: true,
        remoteClientObserved: input.remoteClientObserved ?? false,
        physicalPlayerVerified: false,
      },
      lastRemoteClientAt: input.lastRemoteClientAt ?? null,
      lastRemoteClientAddress: input.lastRemoteClientAddress ?? null,
      sessionSummary: input.sessionSummary ?? {
        registeredPlayers: players.length,
        connectedPlayers: players.filter((player) => player.connected).length,
        disconnectedPlayers: players.filter((player) => !player.connected).length,
        hostControllers: host?.connected ? 1 : 0,
        televisionDisplays: 0,
        operatorDashboards: 0,
        unregisteredBrowsers: 0,
      },
    };
  }

  getMinPlayers(): number {
    return DEFAULT_MIN_PLAYERS;
  }

  findPlayerIdBySocket(socketId: string): string | null {
    for (const player of this.players.values()) {
      if (player.socketId === socketId) {
        return player.id;
      }
    }
    return null;
  }

  getPlayerSocketId(playerId: string): string | null {
    return this.players.get(playerId)?.socketId ?? null;
  }

  private assignHost(playerId: string, notice: string): void {
    for (const player of this.players.values()) {
      player.isHost = player.id === playerId;
    }
    this.hostPlayerId = playerId;
    const host = this.players.get(playerId);
    this.hostDisconnectedAt = host?.connected ? null : this.now();
    this.hostNotice = notice;
    this.hostNoticeId += 1;
  }

  private pickReplacementHost(): PlayerRecord | null {
    return (
      [...this.players.values()]
        .filter((player) => player.connected && player.id !== this.hostPlayerId)
        .sort((left, right) => left.joinedAt - right.joinedAt)[0] ?? null
    );
  }

  private markPlayerRecordDisconnected(player: PlayerRecord): void {
    player.socketId = null;
    player.connected = false;
    if (this.hostPlayerId === player.id) {
      this.hostDisconnectedAt = this.now();
    }
  }

  private getHostRecord(): PlayerRecord | null {
    return this.hostPlayerId ? (this.players.get(this.hostPlayerId) ?? null) : null;
  }

  private toPublicPlayer(player: PlayerRecord): PublicPlayer {
    return {
      id: player.id,
      displayName: player.displayName,
      avatar: player.avatar,
      colour: player.colour,
      connected: player.connected,
      joinedAt: player.joinedAt,
      householdProfileId: player.householdProfileId,
      simulated: player.simulated,
      isHost: player.isHost,
    };
  }

  private assertNameAvailable(displayName: string, ignorePlayerId?: string): void {
    const duplicateName = [...this.players.values()].some(
      (player) =>
        player.id !== ignorePlayerId && player.displayName.toLowerCase() === displayName.toLowerCase(),
    );
    if (duplicateName) {
      throw new PlayroomError('NAME_TAKEN', 'That display name is already in use.');
    }
  }

  private assertSimulationEnabled(): void {
    if (!this.simulationEnabled) {
      throw new PlayroomError('SIMULATION_DISABLED', 'Simulated players are available only in development.');
    }
  }

  private requireSimulatedPlayer(playerId: string): PlayerRecord {
    const player = this.players.get(playerId);
    if (!player?.simulated) {
      throw new PlayroomError('UNKNOWN_PLAYER', 'That simulated player is not in the session.');
    }
    return player;
  }

  private readGameConfig(gameId: string, config: Record<string, string | number>): Record<string, string | number> {
    try {
      return parseGameConfig(gameId, config);
    } catch {
      throw new PlayroomError('INVALID_PAYLOAD', 'Check the game settings. One of the values is out of range.');
    }
  }

  private requireSelectedGame() {
    if (!this.selectedGameId) {
      throw new PlayroomError('NO_GAME_SELECTED', 'Select a game first.');
    }
    const game = getGame(this.selectedGameId);
    if (!game) {
      throw new PlayroomError('UNKNOWN_GAME', 'That game is not in the catalogue.');
    }
    return game;
  }

  private goBack(): void {
    const previous: Record<TvScreen, TvScreen> = {
      welcome: 'welcome',
      'main-menu': 'welcome',
      category: 'main-menu',
      'game-info': 'category',
      'game-config': 'game-info',
      lobby: 'game-config',
      playing: 'lobby',
    };
    this.screen = previous[this.screen];
    if (this.screen === 'main-menu') {
      this.selectedCategory = null;
      this.selectedGameId = null;
    }
    if (this.screen === 'category') {
      this.selectedGameId = null;
    }
  }

  private assertCurrentSession(sessionId: string): void {
    if (sessionId !== this.sessionId) {
      throw new PlayroomError('SESSION_EXPIRED', 'This session is no longer active.');
    }
  }
}

export function roleFromUnknown(value: string | undefined): ClientRole | 'unknown' {
  if (value === 'operator' || value === 'screen' || value === 'host' || value === 'player') {
    return value;
  }
  return 'unknown';
}
