<script setup lang="ts">
import { computed } from 'vue';
import { normalizeAvatar } from '@playroom/shared';
import { renderAvatarGlyph } from '../lib/avatar-render';

const props = defineProps<{
  avatar: string;
  colour: string;
  size?: number;
  host?: boolean;
  disconnected?: boolean;
  active?: boolean;
  winner?: boolean;
}>();

const glyph = computed(() => renderAvatarGlyph(normalizeAvatar(props.avatar)));
const pixels = computed(() => props.size ?? 56);
</script>

<template>
  <span
    class="avatar"
    :class="{
      host,
      disconnected,
      active,
      winner,
    }"
    :style="{
      width: `${pixels}px`,
      height: `${pixels}px`,
      background: colour,
      fontSize: `${Math.round(pixels * 0.56)}px`,
    }"
    :aria-label="glyph.value"
  >
    <span class="glyph">{{ glyph.value }}</span>
    <span v-if="host" class="crown" title="Host" aria-hidden="true">♛</span>
  </span>
</template>

<style scoped>
.avatar {
  position: relative;
  display: inline-grid;
  place-items: center;
  border-radius: 50%;
  flex: none;
  line-height: 1;
}

.glyph {
  display: block;
  transform: translateY(1px);
}

.crown {
  position: absolute;
  top: -0.18em;
  right: -0.12em;
  display: grid;
  place-items: center;
  width: 0.46em;
  height: 0.46em;
  min-width: 14px;
  min-height: 14px;
  border-radius: 50%;
  background: #19122e;
  color: #ffd83d;
  font-size: 0.42em;
}

.disconnected {
  opacity: 0.45;
}

.active {
  outline: 3px solid #ffd83d;
  outline-offset: 2px;
}

.winner {
  outline: 3px solid #20d9c2;
  outline-offset: 2px;
}
</style>
