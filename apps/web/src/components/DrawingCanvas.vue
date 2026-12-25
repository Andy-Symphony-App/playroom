<script setup lang="ts">
import {
  DRAWING_COLOURS,
  DRAWING_HEIGHT,
  DRAWING_WIDTH,
  DRAWING_WIDTHS,
  downsampleStroke,
  emptyArtwork,
  type Artwork,
  type DrawAction,
} from '@playroom/drawing';
import { renderArtwork } from '@playroom/drawing/render';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';

const props = defineProps<{
  modelValue: Artwork;
  tools: { pen: boolean; eraser: boolean; shapes: boolean; colours: readonly string[]; widths: readonly number[]; oneStroke: boolean };
  disabled?: boolean;
  disappearingInk?: boolean;
  storageKey?: string;
}>();
const emit = defineEmits<{ 'update:modelValue': [artwork: Artwork]; action: [] }>();

const canvas = ref<HTMLCanvasElement | null>(null);
const wrap = ref<HTMLDivElement | null>(null);
const tool = ref<'pen' | 'eraser' | 'rectangle' | 'ellipse' | 'triangle'>('pen');
const colour = ref(props.tools.colours[0] ?? DRAWING_COLOURS[0]);
const width = ref(props.tools.widths[1] ?? DRAWING_WIDTHS[1]);
const redo = ref<DrawAction[]>([]);
const drawing = ref(false);
const confirmClear = ref(false);
let current: DrawAction | null = null;
let startedAt = 0;
let pointerId: number | null = null;
let fadeTimer: number | null = null;

const artwork = computed(() => props.modelValue ?? emptyArtwork());

function logicalPoint(event: PointerEvent) {
  const node = canvas.value;
  if (!node) return { x: 0, y: 0, t: 0 };
  const box = node.getBoundingClientRect();
  const scale = Math.min(box.width / DRAWING_WIDTH, box.height / DRAWING_HEIGHT);
  const ox = (box.width - DRAWING_WIDTH * scale) / 2;
  const oy = (box.height - DRAWING_HEIGHT * scale) / 2;
  return {
    x: (event.clientX - box.left - ox) / scale,
    y: (event.clientY - box.top - oy) / scale,
    t: Date.now() - startedAt,
  };
}

function paint() {
  const node = canvas.value;
  if (!node) return;
  const ratio = window.devicePixelRatio || 1;
  const box = node.getBoundingClientRect();
  node.width = Math.max(1, Math.round(box.width * ratio));
  node.height = Math.max(1, Math.round(box.height * ratio));
  const ctx = node.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  const fadeBefore = props.disappearingInk ? Math.max(0, artwork.value.actions.length - 1) : undefined;
  renderArtwork({ width: box.width, height: box.height, getContext: () => ctx }, artwork.value, fadeBefore === undefined ? {} : { fadeBefore });
}

function commit(next: Artwork) {
  emit('update:modelValue', next);
  emit('action');
  if (props.storageKey) {
    localStorage.setItem(props.storageKey, JSON.stringify(next));
  }
  paint();
}

function push(action: DrawAction) {
  redo.value = [];
  commit({ ...artwork.value, actions: [...artwork.value.actions, action] });
}

function onPointerDown(event: PointerEvent) {
  if (props.disabled || event.button === 2) return;
  const node = canvas.value;
  if (!node) return;
  event.preventDefault();
  node.setPointerCapture(event.pointerId);
  pointerId = event.pointerId;
  drawing.value = true;
  startedAt = Date.now();
  const point = logicalPoint(event);
  if (tool.value === 'pen' || tool.value === 'eraser') {
    current = {
      kind: 'stroke',
      id: `s-${Date.now().toString(36)}`,
      tool: tool.value === 'eraser' && props.tools.eraser ? 'eraser' : 'pen',
      color: colour.value,
      width: width.value,
      points: [point],
    };
  } else if (props.tools.shapes) {
    current = {
      kind: 'shape',
      id: `h-${Date.now().toString(36)}`,
      shape: tool.value,
      color: colour.value,
      width: width.value,
      start: point,
      end: point,
    };
  }
}

function onPointerMove(event: PointerEvent) {
  if (!drawing.value || !current || event.pointerId !== pointerId) return;
  event.preventDefault();
  const point = logicalPoint(event);
  if (current.kind === 'stroke') {
    current = { ...current, points: [...current.points, point] };
    const preview = { ...artwork.value, actions: [...artwork.value.actions, current] };
    const node = canvas.value;
    const ctx = node?.getContext('2d');
    if (node && ctx) {
      const box = node.getBoundingClientRect();
      renderArtwork({ width: box.width, height: box.height, getContext: () => ctx }, preview);
    }
  } else if (current.kind === 'shape') {
    current = { ...current, end: point };
  }
}

function onPointerUp(event: PointerEvent) {
  if (!drawing.value || event.pointerId !== pointerId) return;
  drawing.value = false;
  pointerId = null;
  if (!current) return;
  if (current.kind === 'stroke') {
    current = { ...current, points: downsampleStroke(current.points) };
    if (props.tools.oneStroke) {
      commit({ ...artwork.value, actions: [current] });
    } else {
      push(current);
    }
  } else {
    push(current);
  }
  current = null;
}

function undo() {
  const actions = [...artwork.value.actions];
  const last = actions.pop();
  if (!last) return;
  redo.value.push(last);
  commit({ ...artwork.value, actions });
}

function redoAction() {
  const next = redo.value.pop();
  if (!next) return;
  commit({ ...artwork.value, actions: [...artwork.value.actions, next] });
}

function clearCanvas() {
  if (!confirmClear.value) {
    confirmClear.value = true;
    return;
  }
  confirmClear.value = false;
  push({ kind: 'clear', id: `c-${Date.now().toString(36)}` });
}

function restoreLocal() {
  if (!props.storageKey) return;
  const raw = localStorage.getItem(props.storageKey);
  if (!raw || artwork.value.actions.length > 0) return;
  try {
    const parsed = JSON.parse(raw) as Artwork;
    if (parsed?.schemaVersion === 1) emit('update:modelValue', parsed);
  } catch {
    localStorage.removeItem(props.storageKey);
  }
}

watch(() => props.tools, (tools) => {
  if (!tools.pen && tools.shapes) tool.value = 'rectangle';
  if (tools.pen) tool.value = 'pen';
  if (!tools.colours.includes(colour.value)) colour.value = tools.colours[0] ?? DRAWING_COLOURS[0];
}, { immediate: true });

watch(() => props.modelValue, () => paint(), { deep: true });

onMounted(() => {
  restoreLocal();
  paint();
  window.addEventListener('resize', paint);
  window.addEventListener('orientationchange', paint);
  fadeTimer = window.setInterval(() => {
    if (props.disappearingInk) paint();
  }, 700);
});

onBeforeUnmount(() => {
  window.removeEventListener('resize', paint);
  window.removeEventListener('orientationchange', paint);
  if (fadeTimer) window.clearInterval(fadeTimer);
});
</script>

<template>
  <div ref="wrap" class="draw-wrap">
    <canvas
      ref="canvas"
      class="draw-canvas"
      aria-label="Drawing canvas"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
    />
    <div class="draw-tools" role="toolbar" aria-label="Drawing tools">
      <button v-if="tools.pen" type="button" class="tool" :aria-pressed="tool === 'pen'" @click="tool = 'pen'">Pencil</button>
      <button v-if="tools.eraser" type="button" class="tool" :aria-pressed="tool === 'eraser'" @click="tool = 'eraser'">Eraser</button>
      <button v-if="tools.shapes" type="button" class="tool" :aria-pressed="tool === 'rectangle'" @click="tool = 'rectangle'">Box</button>
      <button v-if="tools.shapes" type="button" class="tool" :aria-pressed="tool === 'ellipse'" @click="tool = 'ellipse'">Oval</button>
      <button v-if="tools.shapes" type="button" class="tool" :aria-pressed="tool === 'triangle'" @click="tool = 'triangle'">Triangle</button>
      <button type="button" class="tool" @click="undo">Undo</button>
      <button type="button" class="tool" @click="redoAction">Redo</button>
      <button type="button" class="tool" @click="clearCanvas">{{ confirmClear ? 'Confirm clear' : 'Clear' }}</button>
    </div>
    <div class="draw-palette" aria-label="Ink colours">
      <button
        v-for="swatch in tools.colours"
        :key="swatch"
        type="button"
        class="swatch"
        :style="{ background: swatch }"
        :aria-label="`Colour ${swatch}`"
        :aria-pressed="colour === swatch"
        @click="colour = swatch"
      />
      <button v-for="size in tools.widths" :key="size" type="button" class="tool" :aria-pressed="width === size" @click="width = size">
        {{ size === 2 ? 'Fine' : size === 5 ? 'Medium' : 'Bold' }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.draw-wrap { display: grid; gap: 8px; min-height: 0; }
.draw-canvas {
  width: 100%;
  aspect-ratio: 4 / 3;
  max-height: min(42dvh, 420px);
  background: #fffcf5;
  border: 3px solid #22203c;
  border-radius: 12px;
  touch-action: none;
  display: block;
}
.draw-tools, .draw-palette { display: flex; flex-wrap: wrap; gap: 6px; }
@media (max-height: 740px) {
  .draw-canvas { max-height: min(24dvh, 200px); }
  .tool, .swatch { min-height: 40px; min-width: 40px; }
  .draw-palette { flex-wrap: nowrap; overflow-x: auto; }
}
.tool, .swatch {
  min-height: 44px;
  min-width: 44px;
  border: 2px solid #22203c;
  border-radius: 10px;
  background: #fff8ea;
  color: #22203c;
  font-weight: 700;
}
.tool[aria-pressed='true'], .swatch[aria-pressed='true'] { outline: 3px solid #ff8fbc; }
.swatch { width: 44px; }
</style>
