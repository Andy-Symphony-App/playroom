<script setup lang="ts">
import type { PublicGame, PublicSessionState } from '@playroom/shared';
import { computed } from 'vue';
import { contentNoun, playMode, startBlockedReason } from '../../lib/controller';
import PlayerList from './PlayerList.vue';
import ScreenLayout from './ScreenLayout.vue';
import SettingsSummary from './SettingsSummary.vue';

const props = defineProps<{ state: PublicSessionState; game: PublicGame; busy: boolean; connection: string; error: string | null }>();
defineEmits<{ start: []; settings: []; back: []; manage: [] }>();
const reason = computed(() => startBlockedReason(props.state, props.game, props.connection));
const playerCount = computed(() => props.game.id === 'beyond-belief'
  ? props.state.players.filter((player) => player.connected).length
  : props.state.players.length);
</script>

<template>
  <ScreenLayout>
    <button class="ctl-link" type="button" :disabled="busy" @click="$emit('back')">‹ All games</button>
    <h2 class="display ctl-title">{{ game.name }} lobby</h2>
    <div class="ctl-card">
      <strong>{{ state.players.length }} player{{ state.players.length === 1 ? '' : 's' }} in the room</strong>
      <PlayerList :players="state.players" />
      <button v-if="state.players.length > 1" class="btn secondary small" type="button" @click="$emit('manage')">Manage players</button>
    </div>
    <div class="ctl-card">
      <strong>{{ playMode(game.id, playerCount) }}</strong>
      <SettingsSummary :state="state" :game="game" />
      <p v-if="state.matchingContentCount !== null" class="muted">
        {{ state.matchingContentCount }} approved {{ contentNoun(game.id) }} are ready.
      </p>
      <button class="btn secondary small" type="button" :disabled="busy" @click="$emit('settings')">Change settings</button>
    </div>
    <template #actions>
      <p v-if="error" class="ctl-error" role="alert">{{ error }}</p>
      <p v-if="reason" class="ctl-reason">{{ reason }}</p>
      <p v-else class="ctl-reason muted">Start when everyone has joined.</p>
      <button class="btn big" type="button" :disabled="busy || Boolean(reason)" @click="$emit('start')">
        Start {{ game.name }}
      </button>
    </template>
  </ScreenLayout>
</template>
