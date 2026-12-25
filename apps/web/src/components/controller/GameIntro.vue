<script setup lang="ts">
import type { PublicGame, PublicSessionState } from '@playroom/shared';
import { computed } from 'vue';
import { contentNoun, playMode, startBlockedReason } from '../../lib/controller';
import GameArtwork from '../GameArtwork.vue';
import ScreenLayout from './ScreenLayout.vue';
import SettingsSummary from './SettingsSummary.vue';

const props = defineProps<{ state: PublicSessionState; game: PublicGame; busy: boolean; connection: string; error: string | null }>();
defineEmits<{ play: []; customise: []; back: [] }>();
const playable = computed(() => props.game.availability === 'available');
const reason = computed(() => (playable.value ? startBlockedReason(props.state, props.game, props.connection) : ''));
const playerCount = computed(() => props.game.id === 'beyond-belief'
  ? props.state.players.filter((player) => player.connected).length
  : props.state.players.length);
</script>

<template>
  <ScreenLayout>
    <button class="ctl-link" type="button" :disabled="busy" @click="$emit('back')">‹ All games</button>
    <GameArtwork :game-id="game.id" :category="game.category" :name="game.name" :playable="playable" />
    <h2 class="display ctl-title">{{ game.name }}</h2>
    <p>{{ game.description }}</p>
    <template v-if="playable">
      <p class="muted">{{ playMode(game.id, playerCount) }} · recommended settings</p>
      <SettingsSummary :state="state" :game="game" />
      <p v-if="state.matchingContentCount !== null" class="muted">
        {{ state.matchingContentCount }} approved {{ contentNoun(game.id) }} match these settings.
      </p>
    </template>
    <p v-else class="ctl-card">Coming soon. This game cannot be started yet.</p>
    <template #actions>
      <p v-if="error" class="ctl-error" role="alert">{{ error }}</p>
      <p v-if="reason" class="ctl-reason">{{ reason }}</p>
      <template v-if="playable">
        <button class="btn big" type="button" :disabled="busy || Boolean(reason)" @click="$emit('play')">Play Now</button>
        <button class="btn secondary" type="button" :disabled="busy" @click="$emit('customise')">Customise Settings</button>
      </template>
      <button v-else class="btn big" type="button" @click="$emit('back')">Choose another game</button>
    </template>
  </ScreenLayout>
</template>

<style scoped>
:deep(.artwork) { min-height: 0; height: clamp(90px, 18vh, 180px); border-radius: 18px; }
:deep(.hero-art) { height: 90%; width: auto; }
</style>
