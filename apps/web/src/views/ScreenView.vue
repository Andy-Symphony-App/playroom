<script setup lang="ts">
import { CATEGORY_LABELS, GAME_CATEGORIES, type PublicGame } from '@playroom/shared';
import { computed, onMounted, ref, watch } from 'vue';
import AvatarMark from '../components/AvatarMark.vue';
import BeyondBeliefScreen from '../components/BeyondBeliefScreen.vue';
import LostInDoodleScreen from '../components/LostInDoodleScreen.vue';
import HostCrown from '../components/HostCrown.vue';
import CategoryArt from '../components/CategoryArt.vue';
import GameArtwork from '../components/GameArtwork.vue';
import ShakeItScreen from '../components/ShakeItScreen.vue';
import WordMischiefScreen from '../components/WordMischiefScreen.vue';
import { usePlayroom } from '../composables/usePlayroom';
import { useTransientNotice } from '../composables/useTransientNotice';
import { unlockAudio } from '../lib/audio';
import { contentNoun, playMode } from '../lib/controller';
import { settingHighlights } from '../lib/settings';

const { store } = usePlayroom('screen');
const playerQr = ref<string | null>(null);
const fullscreen = ref(false);

const state = computed(() => store.publicState);
const selectedGame = computed(() => store.selectedGame);
const notice = useTransientNotice(() => state.value?.host);
const hostName = computed(() => state.value?.players.find((player) => player.isHost)?.displayName ?? null);
const playableGames = computed(() => (state.value?.catalogue ?? []).filter((game) => game.availability === 'available'));
const settings = computed(() =>
  selectedGame.value ? settingHighlights(selectedGame.value, state.value?.gameConfig ?? null, state.value?.players.filter((player) => player.connected).length ?? 0) : [],
);
const categoryGames = computed(() =>
  (state.value?.catalogue ?? []).filter((game) => game.category === state.value?.selectedCategory),
);
const showJoin = computed(() => !['welcome', 'lobby', 'playing'].includes(state.value?.screen ?? 'welcome'));
const shakeLobby = computed(
  () => state.value?.screen === 'lobby' && selectedGame.value?.id === 'shake-it',
);
const mischiefLobby = computed(
  () => state.value?.screen === 'lobby' && selectedGame.value?.id === 'word-mischief',
);
const shakeStage = computed(() => (state.value?.screen === 'playing' && state.value.selectedGameId === 'shake-it') || shakeLobby.value);
const mischiefStage = computed(
  () => (state.value?.screen === 'playing' && state.value.selectedGameId === 'word-mischief') || mischiefLobby.value,
);
const beliefStage = computed(() => state.value?.selectedGameId === 'beyond-belief');
const doodleStage = computed(() => state.value?.selectedGameId === 'lost-in-doodle');
const lobbyPlayerCount = computed(() => beliefStage.value
  ? state.value?.players.filter((player) => player.connected).length ?? 0
  : state.value?.players.length ?? 0);
const playableCount = (category: string) =>
  (state.value?.catalogue ?? []).filter((game) => game.category === category && game.availability === 'available').length;

async function refreshPlayerQr() {
  const response = await fetch('/api/player-qr');
  const payload = (await response.json()) as { qr: string | null };
  playerQr.value = payload.qr;
}

onMounted(() => {
  void refreshPlayerQr();
});

watch(
  () => state.value?.playerJoinUrl,
  () => {
    void refreshPlayerQr();
  },
);

async function enterFullscreen() {
  await unlockAudio();
  await document.documentElement.requestFullscreen();
  fullscreen.value = true;
}

function availabilityLabel(game: PublicGame) {
  if (game.availability === 'available') {
    return 'Playable';
  }
  return game.availability === 'preview' ? 'Lobby preview' : 'Coming soon';
}
</script>

<template>
  <main class="tv" :class="{ 'shake-stage': shakeStage, 'mischief-stage': mischiefStage, 'belief-stage-theme': beliefStage }" :data-screen="state?.screen ?? 'welcome'">
    <button
      v-if="!fullscreen && state?.screen !== 'playing'"
      class="fullscreen btn secondary"
      type="button"
      @click="enterFullscreen"
    >
      Full screen
    </button>
    <p v-if="notice" class="host-banner" role="status">{{ notice }}</p>

    <section v-if="!state || state.screen === 'welcome'" class="welcome stage">
      <div>
        <p class="eyebrow">Living-room play</p>
        <h1 class="display">Playroom</h1>
        <p class="lede">
          {{ hostName ? `${hostName} is choosing a game. Scan to join in.` : 'Scan to join. The first player becomes the host.' }}
        </p>
        <div class="welcome-meta">
          <span class="status-dot" :class="{ wait: !state?.host.connected, off: store.connection !== 'connected' }" />
          {{ state?.host.playerId ? (state.host.connected ? 'Host connected' : 'Host reconnecting') : 'Waiting for the first player' }}
        </div>
      </div>
      <aside class="join-hero">
        <img v-if="playerQr" :src="playerQr" alt="Scan to join Playroom" />
        <p v-if="playerQr">Scan to join</p>
        <p v-else class="muted">No LAN joining QR is available. Use the operator dashboard to choose a reachable address.</p>
      </aside>
    </section>

    <section v-else-if="state.screen === 'main-menu'" class="menu stage">
      <header>
        <h1 class="display">Choose a Game</h1>
        <p class="lede">{{ hostName ? `${hostName} is choosing on their phone.` : 'The host chooses on their phone.' }}</p>
      </header>
      <div class="games" :class="{ 'three-up': playableGames.length === 3 }">
        <article v-for="game in playableGames" :key="game.id" class="game-card playable" :data-game="game.id">
          <GameArtwork :game-id="game.id" :category="game.category" :name="game.name" :playable="true" />
          <h2 class="display">{{ game.name }}</h2>
          <p>{{ game.minPlayers }}–{{ game.maxPlayers }} players</p>
        </article>
      </div>
      <div class="categories">
        <article v-for="category in GAME_CATEGORIES" :key="category" class="category" :class="`cat-${category}`">
          <CategoryArt :category="category" />
          <p class="display">{{ CATEGORY_LABELS[category] }}</p>
          <span>{{ playableCount(category) ? `${playableCount(category)} playable` : 'Coming soon' }}</span>
        </article>
      </div>
    </section>

    <section v-else-if="state.screen === 'category'" class="menu stage">
      <header>
        <p class="eyebrow">{{ state.selectedCategory ? CATEGORY_LABELS[state.selectedCategory] : 'Games' }}</p>
        <h1 class="display">Select a game</h1>
      </header>
      <div class="games">
        <article
          v-for="game in categoryGames"
          :key="game.id"
          class="game-card"
          :class="{ playable: game.availability === 'available', soon: game.availability !== 'available' }"
        >
          <span class="badge" :class="game.availability === 'available' ? 'available' : game.availability === 'preview' ? 'preview' : 'soon'">
            {{ availabilityLabel(game) }}
          </span>
          <GameArtwork
            :game-id="game.id"
            :category="game.category"
            :name="game.name"
            :playable="game.availability === 'available'"
          />
          <h2 class="display">{{ game.name }}</h2>
          <p>{{ game.description }}</p>
        </article>
      </div>
    </section>

    <template v-else-if="state.screen === 'playing'">
      <BeyondBeliefScreen v-if="beliefStage" :state="state" />
      <LostInDoodleScreen v-else-if="doodleStage" :state="state" />
      <WordMischiefScreen v-else-if="state.selectedGameId === 'word-mischief'" :state="state" />
      <ShakeItScreen v-else :state="state" />
    </template>

    <section v-else-if="state.screen === 'game-info' && selectedGame" class="detail stage centred">
      <GameArtwork
        :game-id="selectedGame.id"
        :category="selectedGame.category"
        :name="selectedGame.name"
        :playable="selectedGame.availability === 'available'"
      />
      <h1 class="display">{{ selectedGame.name }}</h1>
      <p class="lede">{{ selectedGame.description }}</p>
      <p class="big-line">{{ selectedGame.minPlayers }}–{{ selectedGame.maxPlayers }} players · {{ availabilityLabel(selectedGame) }}</p>
      <p v-if="selectedGame.availability === 'coming-soon'" class="notice">This game is coming soon and cannot be started.</p>
      <p v-else-if="selectedGame.id === 'beyond-belief'" class="notice">Hear the stories, question the storytellers, and decide what really happened.</p>
      <p v-else-if="selectedGame.id === 'lost-in-doodle'" class="notice">Draw it. Continue someone else's story. Watch everything go wrong.</p>
      <p v-else class="notice">
        {{ selectedGame.id === 'word-mischief' ? 'Word Mischief is playable with private word tiles and anonymous reveals.' : 'Shake It! is playable with touchscreen buzzers. Motion controls arrive later.' }}
      </p>
    </section>

    <section v-else-if="state.screen === 'game-config' && selectedGame" class="detail stage centred">
      <p class="eyebrow">Setting up</p>
      <h1 class="display">{{ selectedGame.name }}</h1>
      <div class="settings">
        <article v-for="item in settings" :key="item.label">
          <strong class="display">{{ item.value }}</strong>
          <span>{{ item.label }}</span>
        </article>
      </div>
      <p class="big-line">
        {{ state.matchingContentCount ?? '—' }} matching {{ contentNoun(selectedGame.id) }}
      </p>
    </section>

    <section v-else-if="state.screen === 'lobby' && selectedGame" class="lobby stage" :class="{ 'shake-lobby': shakeLobby, 'mischief-lobby': mischiefLobby }">
      <div class="lobby-main">
        <header>
          <p class="eyebrow">{{ playMode(selectedGame.id, lobbyPlayerCount) }} lobby</p>
          <h1 class="display">{{ selectedGame.name }}</h1>
        </header>
        <div class="settings">
          <article v-for="item in settings" :key="item.label">
            <strong class="display">{{ item.value }}</strong>
            <span>{{ item.label }}</span>
          </article>
        </div>
        <p v-if="state.players.length === 0" class="big-line">Waiting for players to join.</p>
        <div class="lobby-players" :class="{ crowded: state.players.length > 6 }">
          <article v-for="player in state.players" :key="player.id">
            <AvatarMark
              :avatar="player.avatar"
              :colour="player.colour"
              :size="state.players.length > 6 ? 64 : 104"
              :host="player.isHost"
              :disconnected="!player.connected"
            />
            <strong>
              {{ player.displayName }}
              <HostCrown v-if="player.isHost" />
            </strong>
          </article>
        </div>
        <p class="start-line" role="status">{{ hostName ?? 'The host' }} starts the game from their phone</p>
      </div>
      <aside class="join-hero">
        <img v-if="playerQr" :src="playerQr" alt="Scan to join Playroom" />
        <p v-if="playerQr">Scan to join</p>
        <p v-else>No LAN joining QR is available.</p>
      </aside>
    </section>

    <footer v-if="showJoin && state && state.screen !== 'welcome'" class="join-strip">
      <div class="room">
        <div class="chips">
          <span v-if="state.players.length === 0" class="muted">Waiting for players to join.</span>
          <span v-for="player in state.players" :key="player.id" class="chip">
            <AvatarMark :avatar="player.avatar" :colour="player.colour" :size="44" :host="player.isHost" :disconnected="!player.connected" />
            {{ player.displayName }}
            <HostCrown v-if="player.isHost" />
          </span>
        </div>
      </div>
      <div class="join-mini">
        <img v-if="playerQr" :src="playerQr" alt="Scan to join Playroom" />
        <div>
          <p v-if="playerQr">Scan to join</p>
          <p v-if="store.connection !== 'connected'" class="muted">Display reconnecting</p>
        </div>
      </div>
    </footer>
  </main>
</template>

<style scoped>
.tv {
  --tv-ink: #f3eee4;
  --tv-muted: #cfc8ba;
  --tv-accent: var(--gold);
  height: 100dvh;
  padding: 3.5vh 3.5vw 2.5vh;
  background: var(--tv-stage);
  color: var(--tv-ink);
  overflow: hidden;
  display: grid;
  grid-template-rows: minmax(0, 1fr) auto;
}
.shake-stage {
  --tv-muted: #dcd5f7;
  --tv-accent: var(--shake-yellow);
  --tv-ink: var(--shake-ink);
  background:
    radial-gradient(circle at 12% 0%, rgba(121, 75, 250, 0.38), transparent 34%),
    radial-gradient(circle at 90% 100%, rgba(255, 82, 123, 0.22), transparent 32%),
    repeating-linear-gradient(135deg, rgba(255, 216, 61, 0.05) 0 18px, transparent 18px 36px),
    var(--shake-midnight);
}
.mischief-stage {
  --tv-ink: #2b2a28;
  --tv-muted: #4c463c;
  --tv-accent: #8c2323;
  --tv-card: #fff8ea;
  --line: rgba(43, 42, 40, 0.5);
  background: #f3e6cc;
}
.belief-stage-theme {
  --tv-ink: #faedce;
  --tv-muted: #c4d2c3;
  --tv-accent: #ffbf82;
  --tv-card: #233a37;
  --line: #718b80;
  background: #142626;
}
.tv.belief-stage-theme[data-screen='playing'] { padding: 0; }
.shake-stage { --tv-card: rgba(25, 18, 46, 0.82); --line: rgba(199, 180, 255, 0.45); }
.tv[data-screen='playing'] { grid-template-rows: minmax(0, 1fr); }
.mischief-stage[data-screen='playing'] { padding: 0; }

.tv .fullscreen {
  position: absolute;
  top: 16px;
  right: 20px;
  z-index: 2;
  color: var(--tv-ink);
}
.host-banner {
  position: absolute;
  top: 16px;
  left: 50%;
  translate: -50% 0;
  z-index: 3;
  margin: 0;
  padding: 10px 24px;
  border-radius: 999px;
  background: var(--gold);
  color: var(--gold-ink);
  font-size: clamp(22px, 2vw, 40px);
  font-weight: 800;
  animation: drop-in 0.3s ease-out;
}

.stage {
  display: grid;
  align-content: center;
  gap: 2.4vh;
  min-height: 0;
  animation: stage-in 0.4s ease-out;
}
@keyframes stage-in { from { opacity: 0; transform: translateY(16px); } }
@keyframes drop-in { from { opacity: 0; transform: translateY(-16px); } }

h1 {
  font-size: min(8.5vw, 15vh);
  line-height: 0.9;
  margin: 0;
}
h2, p { margin: 0; }
.eyebrow {
  color: var(--tv-accent);
  font-size: min(2.2vw, 3.8vh);
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.14em;
}
.lede, .big-line { font-size: min(2.4vw, 4.2vh); color: var(--tv-muted); }
.notice { color: var(--tv-accent); font-size: min(2vw, 3.6vh); }
.muted { color: var(--tv-muted); }

.welcome { grid-template-columns: 1.2fr 0.8fr; align-items: center; }
.welcome > div { display: grid; gap: 2vh; }
.welcome-meta { display: flex; align-items: center; gap: 12px; font-size: min(2vw, 3.6vh); }

.category, .game-card, .lobby-players article, .settings article, .join-strip {
  background: var(--tv-card);
  border: 2px solid var(--line);
  border-radius: 24px;
}

.menu { align-content: start; padding-top: 2vh; gap: 1.5vh; }
.menu h1 { font-size: min(6.2vw, 9vh); }
.games { display: grid; grid-template-columns: 1fr 1fr; gap: 2vw; }
.games.three-up { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1vw; }
.games.three-up h2 { font-size: min(3.2vw, 6vh); text-align: center; }
.game-card { padding: 1.6vh 1.2vw; display: grid; justify-items: center; gap: 1vh; font-size: min(1.8vw, 3.2vh); }
.game-card h2 { font-size: min(4vw, 7vh); line-height: 1; }
.game-card :deep(.artwork) { width: 100%; height: 16vh; min-height: 0; border-radius: 18px; background-color: #10121a; }
.game-card :deep(.hero-art) { height: 90%; width: auto; }
.game-card.soon { opacity: 0.72; }

.categories { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 1vw; }
.category {
  display: grid;
  justify-items: center;
  align-content: center;
  gap: 4px;
  padding: 0.7vh 0.5vw;
  text-align: center;
  font-size: min(1.3vw, 2.3vh);
  border-color: color-mix(in srgb, var(--accent) 55%, transparent);
}
.category p { font-size: min(2vw, 3.2vh); }
.category :deep(svg) { height: 5.2vh; width: auto; }

.centred { justify-items: center; text-align: center; }
.centred { gap: 1.6vh; }
.centred h1 { font-size: min(7vw, 12vh); }
.centred :deep(.artwork) { width: min(560px, 50vw); height: 18vh; min-height: 0; border-radius: 24px; background-color: #10121a; }
.centred :deep(.hero-art) { height: 90%; width: auto; }

.settings { display: flex; flex-wrap: wrap; gap: 1.4vw; }
.centred .settings { justify-content: center; }
.settings article { display: grid; justify-items: center; padding: 1.4vh 2.4vw; min-width: 11vw; }
.settings strong { font-size: min(5vw, 9vh); line-height: 1; color: var(--tv-accent); }
.settings span { font-size: min(1.7vw, 3vh); color: var(--tv-muted); }

.lobby { grid-template-columns: minmax(0, 1fr) auto; gap: 3vw; align-items: center; }
.lobby-main { display: grid; gap: 2.4vh; min-width: 0; }
.lobby-players { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 1.2vw; }
.lobby-players.crowded { grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 0.8vw; }
.lobby-players article { display: grid; justify-items: center; gap: 1vh; padding: 1.4vh 0.6vw; min-width: 0; }
.lobby-players strong { font-size: min(2.2vw, 3.8vh); max-width: 100%; overflow-wrap: anywhere; text-align: center; }
.lobby-players.crowded strong { font-size: min(1.5vw, 2.6vh); }
.start-line { font-size: min(2.6vw, 4.6vh); font-weight: 800; color: var(--tv-accent); }

.join-hero {
  background: #f7f1e4;
  color: #16120a;
  border-radius: 28px;
  padding: 2vh 1.4vw;
  text-align: center;
  font-size: min(2.2vw, 3.8vh);
  font-weight: 800;
}
.join-hero img { display: block; margin: 0 auto; width: min(34vw, 62vh); border-radius: 12px; }
.lobby .join-hero img { width: min(28vw, 48vh); }

.join-strip {
  display: flex;
  justify-content: space-between;
  gap: 20px;
  align-items: center;
  padding: 10px 18px;
  margin-top: 1.6vh;
}
.chips, .chip, .join-mini, .room { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
.chip { font-size: min(1.8vw, 3.2vh); font-weight: 700; padding-right: 10px; }
.join-mini { flex-wrap: nowrap; font-size: min(1.8vw, 3.2vh); font-weight: 800; }
.join-mini img { width: min(10vw, 17vh); background: #f4efe4; border-radius: 12px; }

@media (max-height: 800px) {
  .tv { padding: 2.2vh 3vw 1.6vh; }
  h1 { font-size: min(6.4vw, 9.5vh); }
  .stage { gap: 1.4vh; align-content: start; padding-top: 1vh; }
  .game-card { padding: 1vh 1vw; gap: 0.6vh; }
  .game-card h2 { font-size: min(3.4vw, 5.4vh); }
  .game-card :deep(.artwork) { height: 14vh; }
  .category { padding: 0.6vh 0.4vw; }
  .category :deep(svg) { height: 4.6vh; }
  .join-strip { margin-top: 1vh; padding: 8px 14px; }
  .join-mini img { width: min(8vw, 12vh); }
  .host-banner { top: 10px; font-size: min(2.4vw, 3.4vh); padding: 8px 18px; }
}

@media (max-width: 900px) {
  .tv { height: auto; min-height: 100dvh; overflow: auto; }
  .welcome, .games, .games.three-up, .lobby { grid-template-columns: 1fr; }
  .games.three-up h2 { font-size: clamp(24px, 5vw, 42px); }
  .categories, .lobby-players, .lobby-players.crowded { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
