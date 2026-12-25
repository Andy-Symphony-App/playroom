<script setup lang="ts">
import { computed } from 'vue';
import { tileStyle } from '../lib/mischief-draft';

const props = defineProps<{ seed: string; value: string; button?: boolean }>();
const variant = computed(() => tileStyle(props.seed));
</script>

<template>
  <component :is="button ? 'button' : 'span'" class="cutout" :class="`paper-${variant}`" :type="button ? 'button' : undefined">
    {{ value }}
  </component>
</template>

<style>
/* Original cut-out typography: six paper treatments, shared by phones and the television. */
.cutout {
  display: inline-block;
  min-height: 44px;
  min-width: 44px;
  padding: 8px 12px;
  border: 0;
  border-radius: 2px;
  font-weight: 800;
  font-size: 1.05rem;
  line-height: 1.6;
  text-align: center;
  box-shadow: 2px 3px 0 rgba(43, 42, 40, 0.28);
}
.cutout.paper-0 { background: #fffdf6; color: #1f1d1a; font-family: Georgia, "Times New Roman", serif; rotate: -1.4deg; border: 1px solid #b9ad94; }
.cutout.paper-1 { background: #232220; color: #fff8ea; font-family: Impact, "Arial Narrow", sans-serif; letter-spacing: 0.04em; rotate: 1.2deg; }
.cutout.paper-2 { background: #ffd95a; color: #221a05; font-family: "Marker Felt", "Comic Sans MS", cursive; rotate: -0.6deg; clip-path: polygon(0 6%, 100% 0, 97% 100%, 3% 94%); }
.cutout.paper-3 { background: #9c2f2f; color: #fff8ea; font-family: "Arial Black", Arial, sans-serif; rotate: 1.6deg; clip-path: polygon(3% 0, 100% 5%, 98% 95%, 0 100%); }
.cutout.paper-4 {
  background: repeating-linear-gradient(0deg, transparent 0 9px, rgba(49, 92, 150, 0.22) 9px 10px), #dcebfa;
  color: #14304f;
  font-family: "Trebuchet MS", sans-serif;
  rotate: -1deg;
}
.cutout.paper-5 { background: #d8b98a; color: #2b1d0b; font-family: "American Typewriter", "Courier New", monospace; rotate: 0.8deg; }
button.cutout:active { translate: 1px 2px; box-shadow: none; }
button.cutout[aria-pressed='true'] { outline: 3px solid #9c2f2f; outline-offset: 2px; }
</style>
