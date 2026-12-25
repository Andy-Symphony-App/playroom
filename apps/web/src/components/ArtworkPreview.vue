<script setup lang="ts">
import { emptyArtwork, type Artwork } from '@playroom/drawing';
import { renderArtwork, renderArtworkProgress, replayDurationMs } from '@playroom/drawing/render';
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';

const props = defineProps<{
  artwork: Artwork | null | undefined;
  replay?: boolean;
  skip?: boolean;
  revision?: number;
}>();

const canvas = ref<HTMLCanvasElement | null>(null);
let frame = 0;
let started = 0;

function paint(progress = 1) {
  const node = canvas.value;
  if (!node) return;
  const ratio = window.devicePixelRatio || 1;
  const box = node.getBoundingClientRect();
  node.width = Math.max(1, Math.round(box.width * ratio));
  node.height = Math.max(1, Math.round(box.height * ratio));
  const ctx = node.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  const art = props.artwork ?? emptyArtwork();
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!props.replay || props.skip || reduced || progress >= 1) {
    renderArtwork({ width: box.width, height: box.height, getContext: () => ctx }, art);
    return;
  }
  renderArtworkProgress({ width: box.width, height: box.height, getContext: () => ctx }, art, progress);
}

function tick(now: number) {
  const art = props.artwork ?? emptyArtwork();
  const duration = replayDurationMs(art, window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  if (!started) started = now;
  const progress = duration === 0 ? 1 : Math.min(1, (now - started) / duration);
  paint(progress);
  if (progress < 1) frame = requestAnimationFrame(tick);
}

function start() {
  cancelAnimationFrame(frame);
  started = 0;
  if (props.replay && !props.skip) frame = requestAnimationFrame(tick);
  else paint(1);
}

watch(() => [props.artwork, props.replay, props.skip, props.revision], start, { deep: true });
onMounted(() => {
  start();
  window.addEventListener('resize', start);
});
onBeforeUnmount(() => {
  cancelAnimationFrame(frame);
  window.removeEventListener('resize', start);
});
</script>

<template>
  <canvas ref="canvas" class="preview" aria-label="Drawing" />
</template>

<style scoped>
.preview {
  width: min(100%, 92vw);
  max-height: min(52vh, 640px);
  aspect-ratio: 4 / 3;
  object-fit: contain;
  background: #fffcf5;
  border: 3px solid #22203c;
  border-radius: 12px;
  display: block;
  margin: 0 auto;
}
</style>
