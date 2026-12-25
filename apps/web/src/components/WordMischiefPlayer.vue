<script setup lang="ts">
import type { PlayerGameplayView, PublicSessionState } from '@playroom/shared';
import { computed, nextTick, onUnmounted, ref, watch } from 'vue';
import { useActionLock } from '../composables/useActionLock';
import { useCountdown } from '../composables/useCountdown';
import {
  canvasDraftIds,
  draftText,
  nextCanvasSlot,
  pruneDraft,
  PUNCTUATION,
  readingOrder,
  reflowCanvas,
  resolveDraftTile,
  type CanvasTile,
} from '../lib/mischief-draft';
import AvatarMark from './AvatarMark.vue';
import ScreenLayout from './controller/ScreenLayout.vue';
import TimerBadge from './controller/TimerBadge.vue';
import WordTile from './WordTile.vue';

const props = defineProps<{
  state: PublicSessionState;
  view: PlayerGameplayView | null;
  error: string | null;
}>();

const emit = defineEmits<{
  draft: [roundId: string, tileIds: string[]];
  submit: [roundId: string, tileIds: string[]];
  vote: [roundId: string, submissionId: string];
}>();

const MIN_ZOOM = 0.7;
const MAX_ZOOM = 2;
const zoomKey = 'playroom.wm.zoom';
const clampZoom = (value: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(value * 100) / 100));

function readZoom(): number {
  try {
    const stored = Number(localStorage.getItem(zoomKey));
    return Number.isFinite(stored) && stored > 0 ? clampZoom(stored) : 1;
  } catch {
    return 1;
  }
}

const placed = ref<CanvasTile[]>([]);
const zoom = ref(readZoom());
const choice = ref<string | null>(null);
const canvasEl = ref<HTMLElement | null>(null);
const drag = ref<{
  pointerId: number;
  source: { kind: 'bank'; id: string } | { kind: 'canvas'; key: string };
  startX: number;
  startY: number;
  x: number;
  y: number;
  active: boolean;
  scrolling: boolean;
} | null>(null);

const game = computed(() => props.state.gameplay);
const roundId = computed(() => props.view?.questionId ?? game.value?.questionId ?? '');
const tiles = computed(() => props.view?.tiles ?? []);
const seconds = useCountdown(() => game.value);
const selected = computed(() => canvasDraftIds(placed.value));
const used = computed(() => new Set(selected.value.filter((id) => !id.startsWith('connector:') && !(PUNCTUATION as readonly string[]).includes(id))));
const bank = computed(() => tiles.value.filter((tile) => !used.value.has(tile.id)));
const selectedTiles = computed(() => readingOrder(placed.value).map((tile) => ({ ...tile, ...resolveDraftTile(tile.id, tiles.value) })));
const message = computed(() => draftText(selected.value, tiles.value));
const submitted = computed(() => new Set(game.value?.submittedPlayerIds ?? []));
const writingPhase = computed(() => game.value?.phase === 'writing' || game.value?.phase === 'submission-lock');
const winnerNames = computed(() =>
  game.value?.competitive
    ? (game.value.rankings ?? [])
        .filter((entry) => entry.rank === 1)
        .map((entry) => props.state.players.find((player) => player.id === entry.playerId)?.displayName ?? 'Player')
        .join(' and ')
    : '',
);
const builder = computed(() => Boolean(game.value && !game.value.paused && props.view?.canWrite));
const voting = computed(() => Boolean(game.value && !game.value.paused && props.view?.canVote));
const lock = useActionLock(
  () => `${roundId.value}:${game.value?.phase}:${props.view?.submitted}:${props.view?.voted}`,
  () => props.error,
);
const draggingCanvasKey = computed(() => (drag.value?.active && drag.value.source.kind === 'canvas' ? drag.value.source.key : null));
const ghost = computed(() => {
  if (!drag.value?.active) return null;
  const source = drag.value.source;
  const id = source.kind === 'bank' ? source.id : placed.value.find((tile) => tile.key === source.key)?.id;
  return id ? resolveDraftTile(id, tiles.value) : null;
});
const canvasHeight = computed(() => {
  const needed = Math.max(0, ...placed.value.map((tile) => tile.y + 56));
  return needed > 0 ? needed * zoom.value : null;
});

const draftKey = (id: string) => `playroom.wm.draft.${id}`;
let tileSerial = 0;

type DragPointer = {
  pointerId: number;
  clientX: number;
  clientY: number;
  button: number;
  preventDefault(): void;
};

/** Canvas width in unzoomed tile units, so new words wrap inside the visible page. */
function canvasWidth(): number {
  return (canvasEl.value?.clientWidth ?? 280) / zoom.value;
}

function saveZoom() {
  try {
    localStorage.setItem(zoomKey, String(zoom.value));
  } catch {
    // Private browsing can refuse storage; the zoom still applies for this visit.
  }
}

type Fingers = ArrayLike<{ clientX: number; clientY: number }>;
type PinchEvent = { touches: Fingers; preventDefault(): void };

let pinch: { distance: number; zoom: number } | null = null;
const fingerGap = (touches: Fingers) =>
  Math.hypot(touches[0]!.clientX - touches[1]!.clientX, touches[0]!.clientY - touches[1]!.clientY);

function onPinchStart(event: PinchEvent) {
  if (event.touches.length !== 2) return;
  // A second finger turns any word drag into a pinch.
  stopDragListeners();
  drag.value = null;
  pinch = { distance: fingerGap(event.touches), zoom: zoom.value };
}

function onPinchMove(event: PinchEvent) {
  if (!pinch || event.touches.length !== 2) return;
  event.preventDefault();
  zoom.value = clampZoom(pinch.zoom * (fingerGap(event.touches) / pinch.distance));
}

function onPinchEnd(event: PinchEvent) {
  if (!pinch || event.touches.length >= 2) return;
  pinch = null;
  saveZoom();
}

function revealOnCanvas(point: { x: number; y: number }) {
  void nextTick(() => {
    const el = canvasEl.value;
    if (!el) return;
    const bottom = (point.y + 56) * zoom.value;
    if (bottom > el.scrollTop + el.clientHeight) el.scrollTop = bottom - el.clientHeight;
  });
}

function readLocalDraft(id: string): { ids: string[]; tiles: CanvasTile[] } {
  try {
    const raw = sessionStorage.getItem(draftKey(id));
    if (!raw) return { ids: [], tiles: [] };
    const parsed = JSON.parse(raw) as string[] | { tiles?: CanvasTile[] };
    if (Array.isArray(parsed)) return { ids: parsed, tiles: [] };
    const stored = (parsed.tiles ?? []).filter((tile) => tile && typeof tile.id === 'string');
    return { ids: canvasDraftIds(stored), tiles: stored };
  } catch {
    return { ids: [], tiles: [] };
  }
}

function persist(next: CanvasTile[]) {
  placed.value = next;
  if (!roundId.value) return;
  sessionStorage.setItem(draftKey(roundId.value), JSON.stringify({ tiles: next }));
  emit('draft', roundId.value, canvasDraftIds(next));
}

function restore(ids: string[], stored: CanvasTile[]) {
  const allowed = new Set(pruneDraft(ids, tiles.value));
  const kept = stored.filter((tile) => allowed.has(tile.id) && (tile.id.startsWith('connector:') || (PUNCTUATION as readonly string[]).includes(tile.id) || tiles.value.some((entry) => entry.id === tile.id)));
  if (kept.length === ids.length && kept.length > 0) {
    placed.value = kept;
    return;
  }
  placed.value = reflowCanvas(pruneDraft(ids, tiles.value), canvasWidth());
}

let loadedRound = '';
watch(
  () => `${roundId.value}#${tiles.value.map((tile) => tile.id).join('|')}`,
  () => {
    if (!roundId.value || tiles.value.length === 0) return;
    if (roundId.value !== loadedRound) {
      loadedRound = roundId.value;
      choice.value = null;
      const serverDraft = [...(props.view?.draftTileIds ?? [])];
      const local = readLocalDraft(roundId.value);
      const ids = serverDraft.length > 0 ? serverDraft : local.ids;
      restore(ids, local.tiles);
      tileSerial = placed.value.length;
      if (serverDraft.length === 0 && local.ids.length > 0 && props.view?.canWrite) persist(placed.value);
      return;
    }
    const keptIds = pruneDraft(selected.value, tiles.value);
    if (keptIds.length !== selected.value.length) {
      persist(placed.value.filter((tile) => keptIds.includes(tile.id) || tile.id.startsWith('connector:') || (PUNCTUATION as readonly string[]).includes(tile.id)));
    }
  },
  { immediate: true },
);

function addTile(id: string, point?: { x: number; y: number }) {
  if (!props.view?.canWrite) return;
  const slot = point ?? nextCanvasSlot(placed.value, canvasWidth());
  tileSerial += 1;
  persist([...placed.value, { key: `${id}#${tileSerial}`, id, x: Math.max(0, slot.x), y: Math.max(0, slot.y) }]);
  if (!point) revealOnCanvas(slot);
}

function pointOnCanvas(clientX: number, clientY: number): { x: number; y: number } | null {
  const el = canvasEl.value;
  const box = el?.getBoundingClientRect();
  if (!el || !box) return null;
  if (clientX < box.left || clientX > box.right || clientY < box.top || clientY > box.bottom) return null;
  return {
    x: (clientX - box.left + el.scrollLeft) / zoom.value - 24,
    y: (clientY - box.top + el.scrollTop) / zoom.value - 18,
  };
}

function onPointerDown(event: DragPointer, source: { kind: 'bank'; id: string } | { kind: 'canvas'; key: string }) {
  if (!props.view?.canWrite || event.button !== 0 || pinch) return;
  drag.value = {
    pointerId: event.pointerId,
    source,
    startX: event.clientX,
    startY: event.clientY,
    x: event.clientX,
    y: event.clientY,
    active: false,
    scrolling: false,
  };
  window.addEventListener('pointermove', onPointerMove, { passive: false });
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
}

function onPointerMove(event: DragPointer) {
  const current = drag.value;
  if (!current || event.pointerId !== current.pointerId || current.scrolling) return;
  const dx = event.clientX - current.startX;
  const dy = event.clientY - current.startY;
  if (!current.active) {
    if (current.source.kind === 'bank' && Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
      current.scrolling = true;
      return;
    }
    if (Math.hypot(dx, dy) < 10) return;
    current.active = true;
  }
  event.preventDefault();
  current.x = event.clientX;
  current.y = event.clientY;
}

function onPointerUp(event: DragPointer) {
  const current = drag.value;
  if (!current || event.pointerId !== current.pointerId) return;
  stopDragListeners();
  drag.value = null;
  if (current.scrolling) return;
  if (!current.active) {
    if (current.source.kind === 'bank') addTile(current.source.id);
    return;
  }
  const drop = pointOnCanvas(event.clientX, event.clientY);
  if (current.source.kind === 'bank') {
    if (drop) addTile(current.source.id, drop);
    return;
  }
  if (current.source.kind !== 'canvas') return;
  const canvasKey = current.source.key;
  if (!drop) {
    persist(placed.value.filter((tile) => tile.key !== canvasKey));
    return;
  }
  persist(placed.value.map((tile) => (tile.key === canvasKey ? { ...tile, x: Math.max(0, drop.x), y: Math.max(0, drop.y) } : tile)));
}

function stopDragListeners() {
  window.removeEventListener('pointermove', onPointerMove);
  window.removeEventListener('pointerup', onPointerUp);
  window.removeEventListener('pointercancel', onPointerUp);
}

onUnmounted(stopDragListeners);

function submit() {
  lock.run(() => {
    if (!roundId.value) return;
    sessionStorage.removeItem(draftKey(roundId.value));
    emit('submit', roundId.value, selected.value);
  });
}

function castVote() {
  lock.run(() => {
    if (roundId.value && choice.value) emit('vote', roundId.value, choice.value);
  });
}
</script>

<template>
  <ScreenLayout v-if="game" class="mischief-player">
    <header class="hud">
      <span>Round {{ game.roundNumber ?? game.questionNumber }}/{{ game.roundCount ?? game.questionCount }}</span>
      <span>Score {{ view?.score ?? 0 }}</span>
      <TimerBadge :seconds="seconds" :paused="game.paused" />
    </header>

    <div v-if="game.paused" class="ctl-card ctl-center grow">
      <h2>Paused</h2>
      <p>The host paused the game. Your draft is saved.</p>
    </div>

    <div v-else-if="['intro', 'howto', 'round-intro', 'prompt'].includes(game.phase)" class="ctl-card ctl-center grow">
      <h2>{{ game.phase === 'howto' ? 'How to play' : 'Watch the television' }}</h2>
      <p v-if="view?.prompt" class="prompt">{{ view.prompt }}</p>
      <p v-else-if="game.phase === 'howto'" class="howto-note">Read the prompt, build a reply from your private words, then vote for your favourite.</p>
      <p v-else>Your private words appear when writing begins.</p>
    </div>

    <div
      v-else-if="builder"
      class="builder grow"
      :style="{ '--wm-zoom': zoom }"
      :data-zoom="zoom"
      @touchstart="onPinchStart"
      @touchmove="onPinchMove"
      @touchend="onPinchEnd"
      @touchcancel="onPinchEnd"
    >
      <div
        ref="canvasEl"
        class="message canvas"
        :class="{ dropping: drag?.active }"
        :style="canvasHeight ? { '--needed-height': `${canvasHeight}px` } : undefined"
        role="group"
        aria-label="Your message"
      >
        <p v-if="placed.length === 0" class="muted">Drag words here. Drag off to remove. Pinch to resize.</p>
        <WordTile
          v-for="tile in selectedTiles"
          :key="tile.key"
          button
          class="in-message"
          :class="{ lifted: draggingCanvasKey === tile.key }"
          :style="{ left: `${tile.x * zoom}px`, top: `${tile.y * zoom}px` }"
          :seed="tile.id"
          :value="tile.value"
          @pointerdown="onPointerDown($event, { kind: 'canvas', key: tile.key })"
        />
      </div>
      <div class="bank" role="group" aria-label="Word bank">
        <WordTile
          v-for="word in view?.reusableConnectors ?? []"
          :key="`connector:${word}`"
          button
          class="word connector"
          :seed="`connector:${word}`"
          :value="word"
          @pointerdown="onPointerDown($event, { kind: 'bank', id: `connector:${word}` })"
        />
        <WordTile
          v-for="tile in bank"
          :key="tile.id"
          button
          class="word"
          :seed="tile.id"
          :value="tile.value"
          @pointerdown="onPointerDown($event, { kind: 'bank', id: tile.id })"
        />
      </div>
    </div>

    <div v-else-if="view?.submitted && writingPhase" class="ctl-card ctl-center grow">
      <p class="stamp" role="status">Message locked in</p>
      <p v-if="message" class="locked-text">“{{ message }}”</p>
      <p>{{ submitted.size }} of {{ state.players.length }} players have submitted.</p>
      <div class="ctl-chips centred">
        <span v-for="player in state.players" :key="player.id" class="ctl-chip">
          <AvatarMark :avatar="player.avatar" :colour="player.colour" :size="28" />
          {{ player.displayName }} {{ submitted.has(player.id) ? '✓' : '…' }}
        </span>
      </div>
    </div>

    <template v-else-if="voting">
      <h2>Vote for your favourite</h2>
      <p v-if="view?.voteOptions?.some((option) => option.mine)" class="muted">Two-player round: you can pick your own.</p>
      <button
        v-for="option in view?.voteOptions ?? []"
        :key="option.id"
        class="vote"
        type="button"
        :aria-pressed="choice === option.id"
        @click="choice = option.id"
      >
        {{ option.text }}
        <span v-if="option.mine" class="mine">Yours</span>
      </button>
    </template>

    <div v-else class="ctl-card ctl-center grow">
      <h2>{{ game.phase === 'complete' ? 'Game over' : view?.voted ? 'Vote saved' : 'Watch the television' }}</h2>
      <p v-if="game.phase === 'complete' && winnerNames">Winner: {{ winnerNames }}</p>
      <p v-if="view?.voted && game.phase === 'voting'">Waiting for the other players.</p>
      <p>Score {{ view?.score ?? 0 }}</p>
    </div>

    <template v-if="builder || voting || $slots.footer" #actions>
      <p v-if="error" class="ctl-error" role="alert">{{ error }}</p>
      <button v-if="builder" class="btn big" type="button" :disabled="selected.length === 0 || lock.locked()" @click="submit">
        Submit Message
      </button>
      <button v-else-if="voting" class="btn big" type="button" :disabled="!choice || lock.locked()" @click="castVote">
        {{ choice ? 'Cast Vote' : 'Choose a message to vote' }}
      </button>
      <slot name="footer" />
    </template>
  </ScreenLayout>

  <Teleport to="body">
    <WordTile
      v-if="ghost && drag"
      class="drag-ghost"
      :style="{ left: `${drag.x}px`, top: `${drag.y}px` }"
      :seed="ghost.id"
      :value="ghost.value"
    />
  </Teleport>
</template>

<style scoped>
.hud { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-weight: 800; }
.prompt { font-size: 1.1rem; font-weight: 800; line-height: 1.25; min-height: 2.5em; }
.mischief-player :deep(.ctl-body) > .builder {
  flex: 1 1 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.builder > * { flex: none; }
.builder { touch-action: pan-x pan-y; }
.message {
  position: relative;
  min-height: max(112px, var(--needed-height, 112px));
  flex: 1 1 36% !important;
  overflow: auto;
  padding: 8px;
  background: repeating-linear-gradient(0deg, transparent 0 25px, rgba(49, 92, 150, 0.18) 25px 26px), #fffdf6;
  border: 2px dashed #2b2a28;
  border-radius: 6px;
  touch-action: pan-x pan-y;
  overscroll-behavior: contain;
}
.message.dropping { border-color: #9c2f2f; background-color: #fff6d8; }
.message .muted { margin: 8px; }
.message :deep(.in-message) {
  position: absolute;
  touch-action: none;
  user-select: none;
  transform-origin: 0 0;
  scale: var(--wm-zoom, 1);
}
.mine {
  float: right;
  font-family: system-ui, sans-serif;
  font-size: 0.75rem;
  font-weight: 800;
  text-transform: uppercase;
  color: #9c2f2f;
}
.message :deep(.in-message.lifted) { opacity: 0.25; }
.bank {
  flex: 1 1 0 !important;
  min-height: 120px;
  overflow-y: auto;
  overscroll-behavior: contain;
  display: flex;
  flex-wrap: wrap;
  align-content: flex-start;
  gap: 10px;
  padding: 8px;
  background: rgba(120, 90, 40, 0.14);
  border-radius: 10px;
}
.bank :deep(.cutout) { touch-action: pan-y; user-select: none; zoom: var(--wm-zoom, 1); }
.vote {
  width: 100%;
  min-height: 56px;
  padding: 14px;
  text-align: left;
  font-family: Georgia, serif;
  font-size: 1.2rem;
  color: #1f1d1a;
  background: #fffdf6;
  border: 2px solid #b9ad94;
  border-radius: 4px;
  box-shadow: 3px 4px 0 rgba(43, 42, 40, 0.22);
}
.vote[aria-pressed='true'] { border-color: #9c2f2f; background: #ffe9a8; box-shadow: inset 0 0 0 2px #9c2f2f; }
.stamp {
  font-family: Impact, sans-serif;
  font-size: 1.9rem;
  text-transform: uppercase;
  color: #9c2f2f;
  border: 4px double #9c2f2f;
  padding: 4px 14px;
  rotate: -3deg;
}
.locked-text { font-family: Georgia, serif; font-size: 1.3rem; }
.centred { justify-content: center; }

/* Phones keep a short writing strip so the private word bank can show every tile. */
@media (max-width: 767px), (max-height: 540px) {
  .mischief-player :deep(.ctl-body) { padding: 6px 8px; gap: 4px; overflow: hidden; }
  .mischief-player :deep(.ctl-actions) { padding-top: 6px; padding-bottom: calc(6px + var(--safe-bottom)); }
  .builder { gap: 4px !important; }
  .prompt { font-size: 0.92rem; min-height: 0; line-height: 1.15; }
  .message {
    flex: none !important;
    height: clamp(96px, 26dvh, 200px);
    min-height: 96px;
    max-height: 200px;
    padding: 4px;
  }
  .message .muted { margin: 2px 4px; font-size: 0.8rem; }
  .bank {
    flex: 1 1 auto !important;
    min-height: 0;
    gap: 3px;
    padding: 4px;
    overflow-y: auto;
  }
  .bank :deep(.cutout) {
    min-height: 36px;
    min-width: 32px;
    padding: 3px 6px;
    font-size: 0.78rem;
    line-height: 1.2;
    box-shadow: 1px 2px 0 rgba(43, 42, 40, 0.28);
  }
  .message :deep(.in-message) {
    min-height: 32px;
    min-width: 32px;
    padding: 2px 6px;
    font-size: 0.78rem;
    line-height: 1.2;
  }
}

/* iPads keep a larger canvas than phones, with the word bank still easy to browse. */
@media (min-width: 768px) and (min-height: 541px) {
  .message {
    flex: none !important;
    height: auto;
    min-height: max(220px, var(--needed-height, 220px));
    max-height: 280px;
  }
  .bank { flex: 1 1 auto !important; min-height: 220px; }
}

@media (min-width: 768px) and (orientation: landscape) and (max-height: 900px) {
  .message { min-height: max(140px, var(--needed-height, 140px)); max-height: 160px; }
  .bank { min-height: 280px; gap: 6px; padding: 6px; }
  .bank :deep(.cutout) {
    min-height: 36px;
    padding: 4px 8px;
    font-size: 0.92rem;
    line-height: 1.3;
  }
}

@media (max-height: 700px) {
  .hud { font-size: 0.85rem; }
  .message { height: clamp(80px, 24dvh, 160px); min-height: 80px; max-height: 160px; }
  .bank { gap: 2px; padding: 3px; }
  .bank :deep(.cutout) {
    min-height: 32px;
    min-width: 28px;
    padding: 2px 5px;
    font-size: 0.72rem;
    line-height: 1.15;
  }
}

@media (max-height: 560px) {
  .mischief-player :deep(.ctl-body) { padding: 4px 6px; gap: 3px; }
  .prompt { font-size: 0.84rem; }
  .message { height: 48px; min-height: 48px; max-height: 48px; }
  .bank { gap: 1px; padding: 2px; }
  .bank :deep(.cutout) {
    min-height: 26px;
    min-width: 24px;
    padding: 1px 4px;
    font-size: 0.66rem;
  }
}

/* Landscape: page on the left, word bank on the right, both scrolling independently. */
@media (orientation: landscape) and (min-aspect-ratio: 13/10) {
  .mischief-player :deep(.ctl-body) > .builder {
    display: grid;
    grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
    grid-template-rows: minmax(0, 1fr);
    gap: 6px !important;
    overflow: hidden;
  }
  .message {
    grid-column: 1;
    grid-row: 1;
    height: auto;
    min-height: 0;
    max-height: none;
  }
  .bank { grid-column: 2; grid-row: 1; min-height: 0; }
}

/* Short landscape phones: slimmer header and button so the page and bank get the height. */
@media (orientation: landscape) and (max-height: 540px) {
  .hud { font-size: 0.8rem; }
  .mischief-player :deep(.ctl-actions) .btn.big { min-height: 40px; padding-block: 4px; }
}
</style>

<style>
.drag-ghost {
  position: fixed;
  z-index: 40;
  pointer-events: none;
  translate: -50% -50%;
  opacity: 0.95;
}
</style>
