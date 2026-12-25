<script setup lang="ts">
import { CATEGORY_LABELS, GAME_CATEGORIES, type GameCategory } from '@playroom/shared';
import { computed, ref } from 'vue';
import GameMark from '../../components/GameMark.vue';
import { useOperator } from '../../composables/useOperator';
import { contentNoun } from '../../lib/controller';

const { store } = useOperator();
const category = ref<GameCategory | 'all'>('all');
const selectedId = ref<string | null>(null);

const games = computed(() => {
  const catalogue = store.publicState?.catalogue ?? [];
  return category.value === 'all' ? catalogue : catalogue.filter((game) => game.category === category.value);
});

const selected = computed(() => games.value.find((game) => game.id === selectedId.value) ?? games.value[0] ?? null);

function availabilityLabel(availability: string) {
  if (availability === 'available') return 'Playable';
  return availability === 'preview' ? 'Lobby preview' : 'Coming soon';
}
</script>

<template>
  <header>
    <h1 class="page-title">Games</h1>
    <p class="muted">Playable titles can be started by the host. Coming-soon games stay in the catalogue only.</p>
  </header>

  <div class="row">
    <button class="pr-btn secondary" type="button" :aria-pressed="category === 'all'" @click="category = 'all'">All</button>
    <button
      v-for="entry in GAME_CATEGORIES"
      :key="entry"
      class="pr-btn secondary"
      type="button"
      :aria-pressed="category === entry"
      @click="category = entry"
    >
      {{ CATEGORY_LABELS[entry] }}
    </button>
  </div>

  <section class="layout">
    <div class="catalogue">
      <button
        v-for="game in games"
        :key="game.id"
        class="game pr-card"
        type="button"
        @click="selectedId = game.id"
      >
        <GameMark :game-id="game.id" :category="game.category" :name="game.name" />
        <div>
          <strong>{{ game.name }}</strong>
          <p class="muted">{{ CATEGORY_LABELS[game.category] }} · {{ game.minPlayers }}–{{ game.maxPlayers }} players</p>
        </div>
        <span class="badge" :class="game.availability === 'available' ? 'available' : game.availability === 'preview' ? 'preview' : 'soon'">
          {{ availabilityLabel(game.availability) }}
        </span>
      </button>
    </div>

    <article v-if="selected" class="pr-card">
      <GameMark :game-id="selected.id" :category="selected.category" :name="selected.name" />
      <h2>{{ selected.name }}</h2>
      <p>{{ selected.description }}</p>
      <p>{{ selected.minPlayers }}–{{ selected.maxPlayers }} players</p>
      <p v-if="selected.availability !== 'available'" class="muted">This game is not playable yet.</p>
      <template v-else>
        <p>The host configures and starts this game from their phone.</p>
        <ul v-if="selected.configFields.length">
          <li v-for="field in selected.configFields" :key="field.key">{{ field.label }}</li>
        </ul>
        <p v-if="store.publicState?.selectedGameId === selected.id && store.publicState.matchingContentCount !== null">
          Matching {{ contentNoun(selected.id) }} for the current session: {{ store.publicState.matchingContentCount }}
        </p>
      </template>
    </article>
  </section>
</template>

<style scoped>
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(260px, 0.8fr);
  gap: 16px;
  align-items: start;
}

.catalogue {
  display: grid;
  gap: 12px;
}

.game {
  grid-template-columns: auto 1fr auto;
  align-items: center;
  text-align: left;
  color: inherit;
  width: 100%;
}

@media (max-width: 900px) {
  .layout {
    grid-template-columns: 1fr;
  }
}
</style>
