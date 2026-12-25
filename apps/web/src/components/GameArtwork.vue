<script setup lang="ts">
import type { GameCategory } from '@playroom/shared';
import BeyondBeliefArt from './BeyondBeliefArt.vue';
import GameMark from './GameMark.vue';

defineProps<{
  gameId: string;
  category: GameCategory;
  name: string;
  playable?: boolean;
}>();
</script>

<template>
  <div class="artwork" :class="[`cat-${category}`, { playable, soon: !playable, 'belief-artwork': gameId === 'beyond-belief' }]">
    <svg v-if="gameId === 'shake-it'" class="hero-art" viewBox="0 0 240 160" aria-hidden="true">
      <circle cx="120" cy="80" r="68" fill="#794BFA" />
      <path d="M120 0v18M120 142v18M38 80h-20M222 80h-20M62 22l12 14M178 22l-12 14M62 138l12-14M178 138l-12-14" stroke="#FFD83D" stroke-width="7" stroke-linecap="round" />
      <rect x="44" y="42" width="44" height="78" rx="9" fill="#19122E" stroke="#20D9C2" stroke-width="5" transform="rotate(-18 66 81)" />
      <rect x="152" y="42" width="44" height="78" rx="9" fill="#19122E" stroke="#FF527B" stroke-width="5" transform="rotate(18 174 81)" />
      <polygon points="132,12 86,88 120,88 102,150 172,64 134,64" fill="#FFD83D" stroke="#19122E" stroke-width="5" stroke-linejoin="round" />
    </svg>
    <svg v-else-if="gameId === 'word-mischief'" class="hero-art" viewBox="0 0 240 160" aria-hidden="true">
      <rect x="8" y="8" width="224" height="144" rx="6" fill="#d8b98a" />
      <g transform="rotate(-7 62 56)">
        <rect x="24" y="28" width="78" height="52" fill="#fffdf6" />
        <text x="63" y="70" text-anchor="middle" font-family="Georgia, serif" font-size="44" font-weight="700" fill="#1f1d1a">W</text>
      </g>
      <g transform="rotate(6 132 52)">
        <rect x="104" y="20" width="62" height="60" fill="#232220" />
        <text x="135" y="66" text-anchor="middle" font-family="Impact, sans-serif" font-size="46" fill="#fff8ea">O</text>
      </g>
      <g transform="rotate(-4 192 62)">
        <polygon points="166,34 218,30 214,92 170,88" fill="#ffd95a" />
        <text x="192" y="76" text-anchor="middle" font-family="'Marker Felt', cursive" font-size="44" fill="#221a05">R</text>
      </g>
      <g transform="rotate(3 108 116)">
        <rect x="42" y="94" width="156" height="44" fill="#9c2f2f" />
        <text x="120" y="126" text-anchor="middle" font-family="'Arial Black', sans-serif" font-size="30" fill="#fff8ea">MISCHIEF</text>
      </g>
      <rect x="92" y="4" width="50" height="16" fill="#fff8ea" opacity="0.7" transform="rotate(-3 117 12)" />
    </svg>
    <svg v-else-if="gameId === 'lost-in-doodle'" class="hero-art" viewBox="0 0 240 160" aria-hidden="true">
      <rect x="10" y="12" width="220" height="136" rx="16" fill="#373451" />
      <rect x="28" y="28" width="110" height="84" rx="8" fill="#FFFCF5" />
      <path d="M46 86c18-28 36-10 48-24 10 18 22 8 34 22" fill="none" stroke="#F04747" stroke-width="6" stroke-linecap="round" />
      <circle cx="168" cy="58" r="22" fill="#FFCE65" />
      <rect x="150" y="92" width="62" height="28" rx="8" fill="#FF8FBC" />
    </svg>
    <BeyondBeliefArt v-else-if="gameId === 'beyond-belief'" class="hero-art" />
    <GameMark v-else :game-id="gameId" :category="category" :name="name" :size="88" />
  </div>
</template>

<style scoped>
.artwork {
  min-height: 140px;
  display: grid;
  justify-items: center;
  align-content: center;
  gap: 8px;
  color: var(--accent);
  background:
    radial-gradient(circle at 50% 20%, color-mix(in srgb, var(--accent) 28%, transparent), transparent 58%),
    rgba(8, 10, 16, 0.7);
}

.soon {
  filter: saturate(0.45);
  opacity: 0.78;
}

.belief-artwork { background: radial-gradient(ellipse at center, #314f48, #142626 70%); }

.hero-art {
  width: min(280px, 82%);
  height: auto;
}
</style>
