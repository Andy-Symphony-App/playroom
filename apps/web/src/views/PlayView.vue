<script setup lang="ts">
import type { HostCommand } from '@playroom/shared';
import { computed, ref, watch } from 'vue';
import BeyondBeliefPlayer from '../components/BeyondBeliefPlayer.vue';
import LostInDoodlePlayer from '../components/LostInDoodlePlayer.vue';
import ChooseGame from '../components/controller/ChooseGame.vue';
import ConnectionNotice from '../components/controller/ConnectionNotice.vue';
import ControllerHeader from '../components/controller/ControllerHeader.vue';
import GameIntro from '../components/controller/GameIntro.vue';
import GameLobby from '../components/controller/GameLobby.vue';
import GameSettings from '../components/controller/GameSettings.vue';
import GuestWaiting from '../components/controller/GuestWaiting.vue';
import HostMenu from '../components/controller/HostMenu.vue';
import ProfileForm from '../components/controller/ProfileForm.vue';
import ResultsActions from '../components/controller/ResultsActions.vue';
import ScreenLayout from '../components/controller/ScreenLayout.vue';
import SheetOverlay from '../components/controller/SheetOverlay.vue';
import ShakeItPlayer from '../components/ShakeItPlayer.vue';
import PrDialog from '../components/ui/PrDialog.vue';
import WordMischiefPlayer from '../components/WordMischiefPlayer.vue';
import { useActionLock } from '../composables/useActionLock';
import { usePlayroom } from '../composables/usePlayroom';
import { useProfileDraft } from '../composables/useProfileDraft';
import { useTransientNotice } from '../composables/useTransientNotice';
import { useViewportHeight } from '../composables/useViewportHeight';
import { canExtendBelief } from '../lib/belief';
import { hostAdvanceLabel, hostView, isFinished } from '../lib/controller';
import { credentialsMatchSession } from '../lib/session-credentials';

const { store, joinPlayer, updatePlayer, sendHostCommand, buzz, answer, saveDraft, submitMessage, voteSubmission, voteBelief, doodleDraft, doodleSubmit, doodleSkipChallenge, doodleVote } =
  usePlayroom('player');
useViewportHeight();

const sheet = ref<'profile' | 'host' | null>(null);
const confirmAbort = ref(false);
const confirmKickId = ref<string | null>(null);
const confirmTransferId = ref<string | null>(null);
const state = computed(() => store.publicState);
const joined = computed(() => credentialsMatchSession(store.playerCredentials, state.value?.sessionId));
const sessionReady = computed(() => Boolean(state.value) && (store.connection === 'connected' || joined.value));
const me = computed(() => state.value?.players.find((player) => player.id === store.playerCredentials?.playerId) ?? null);
const isHost = computed(() => Boolean(me.value?.isHost));
const hostName = computed(() => state.value?.players.find((player) => player.isHost)?.displayName ?? 'the host');
const gameplay = computed(() => (joined.value ? (state.value?.gameplay ?? null) : null));
const beyondBelief = computed(() => gameplay.value?.gameId === 'beyond-belief' || state.value?.selectedGameId === 'beyond-belief');
const lostInDoodle = computed(() => gameplay.value?.gameId === 'lost-in-doodle' || state.value?.selectedGameId === 'lost-in-doodle');
const view = computed(() => hostView(state.value?.screen));
const theme = computed(() => {
  if (!joined.value || !state.value?.selectedGameId) return '';
  if (state.value.screen !== 'playing' && view.value === 'choose') return '';
  if (beyondBelief.value) return 'theme-belief';
  if (lostInDoodle.value) return 'theme-doodle';
  return state.value.selectedGameId === 'word-mischief' ? 'theme-mischief' : 'theme-shake';
});
const kickTarget = computed(() => state.value?.players.find((player) => player.id === confirmKickId.value) ?? null);
const transferTarget = computed(() => state.value?.players.find((player) => player.id === confirmTransferId.value) ?? null);
const advanceLabel = computed(() => (isHost.value ? hostAdvanceLabel(state.value) : null));
const extendBelief = computed(() => isHost.value && beyondBelief.value && canExtendBelief(gameplay.value));
const finished = computed(() => isFinished(gameplay.value?.phase) || (lostInDoodle.value && gameplay.value?.phase === 'gallery'));
const notice = useTransientNotice(() => state.value?.host);

const { draft, apply, payload } = useProfileDraft(
  () => state.value?.players,
  () => joined.value,
);
const usedAvatars = computed(() => (state.value?.players ?? []).filter((p) => p.id !== me.value?.id).map((p) => p.avatar));
const usedColours = computed(() => (state.value?.players ?? []).filter((p) => p.id !== me.value?.id).map((p) => p.colour));

/** Changes whenever the server has acted on a navigation, join or start request. */
const stateKey = () =>
  [
    state.value?.screen,
    state.value?.selectedGameId,
    state.value?.selectedCategory,
    gameplay.value?.phase,
    gameplay.value?.currentSubmissionIndex,
    gameplay.value?.questionId,
    gameplay.value?.belief?.roundId,
    gameplay.value?.belief?.activeStoryId,
    gameplay.value?.doodle?.premiere?.storyIndex,
    gameplay.value?.doodle?.premiere?.stepIndex,
    beyondBelief.value ? gameplay.value?.deadlineAt : null,
    state.value?.players.length,
    joined.value,
  ].join(':');
const lock = useActionLock(stateKey, () => store.lastError);
const busy = computed(() => lock.locked());

watch(
  () => `${state.value?.screen}:${gameplay.value?.phase}:${gameplay.value?.doodle?.premiere?.stepIndex ?? ''}`,
  () => {
    store.lastError = null;
  },
);
watch(
  () => state.value?.screen,
  () => (sheet.value = null),
);

function command(next: HostCommand) {
  store.lastError = null;
  sendHostCommand(next);
}
const guarded = (next: HostCommand) => lock.run(() => command(next));

function join() {
  if (!draft.displayName.trim()) return;
  lock.run(() => {
    store.lastError = null;
    try {
      joinPlayer(payload());
    } catch (error) {
      store.lastError = error instanceof Error ? error.message : 'Could not join the session.';
    }
  });
}

function openProfile() {
  if (me.value) apply(me.value);
  sheet.value = 'profile';
}

function saveProfile() {
  if (!draft.displayName.trim()) return;
  store.lastError = null;
  updatePlayer(payload());
  sheet.value = null;
}

function confirmAndAbort() {
  confirmAbort.value = false;
  sheet.value = null;
  command({ type: 'game.abort' });
}

function confirmAndKick() {
  if (confirmKickId.value) command({ type: 'player.kick', playerId: confirmKickId.value });
  confirmKickId.value = null;
}

function confirmAndTransfer() {
  if (confirmTransferId.value) command({ type: 'host.transfer', playerId: confirmTransferId.value });
  confirmTransferId.value = null;
  sheet.value = null;
}
</script>

<template>
  <main class="ctl play" :class="theme">
    <ControllerHeader :player="joined ? me : null" :connection="store.connection" @profile="openProfile" @host="sheet = 'host'" />
    <p v-if="notice" class="banner" role="status">{{ notice }}</p>
    <p v-if="joined && store.connection !== 'connected'" class="banner" role="status">Reconnecting. Your place is being restored.</p>

    <ScreenLayout v-if="!sessionReady">
      <ConnectionNotice :reconnecting="store.connection === 'reconnecting'" />
    </ScreenLayout>

    <ScreenLayout v-else-if="!joined">
      <h1 class="display ctl-title">Join the room</h1>
      <p class="muted">Type your name, then tap Join.</p>
      <ProfileForm :draft="draft" :used-avatars="usedAvatars" :used-colours="usedColours" @submit="join" />
      <template #actions>
        <p v-if="store.lastError" class="ctl-error" role="alert">{{ store.lastError }}</p>
        <p v-else-if="!draft.displayName.trim()" class="ctl-reason">Enter a display name to join.</p>
        <button class="btn big" type="button" :disabled="!draft.displayName.trim() || busy || store.connection !== 'connected'" @click="join">
          Join
        </button>
      </template>
    </ScreenLayout>

    <BeyondBeliefPlayer
      v-else-if="gameplay && state && beyondBelief"
      :state="state"
      :view="store.playerGameView"
      :player-id="store.playerCredentials?.playerId ?? null"
      :connected="store.connection === 'connected'"
      :error="sheet === 'host' ? null : store.lastError"
      @belief-vote="voteBelief"
    >
      <template v-if="finished || advanceLabel || extendBelief" #footer>
        <ResultsActions
          v-if="finished"
          :is-host="isHost"
          :busy="busy || store.connection !== 'connected'"
          :host-name="hostName"
          @rematch="guarded({ type: 'game.rematch' })"
          @menu="guarded({ type: 'game.return-menu' })"
        />
        <template v-else>
          <button v-if="advanceLabel" class="btn big" type="button" :disabled="busy || store.connection !== 'connected'" @click="guarded({ type: 'game.advance' })">
            {{ advanceLabel }}
          </button>
          <button v-if="extendBelief" class="btn secondary" type="button" :disabled="busy || store.connection !== 'connected'" @click="guarded({ type: 'game.belief-extend' })">
            Add 30 seconds to questioning
          </button>
        </template>
      </template>
    </BeyondBeliefPlayer>

    <LostInDoodlePlayer
      v-else-if="gameplay && state && lostInDoodle"
      :state="state"
      :view="store.playerGameView"
      :player-id="store.playerCredentials?.playerId ?? null"
      :error="sheet === 'host' ? null : store.lastError"
      @draft="doodleDraft"
      @submit="doodleSubmit"
      @skip-challenge="doodleSkipChallenge"
      @vote="({ category, candidateId, lock }) => doodleVote(category, candidateId, lock)"
      @command="guarded"
    >
      <template v-if="finished || advanceLabel" #footer>
        <ResultsActions
          v-if="finished"
          :is-host="isHost"
          :busy="busy || store.connection !== 'connected'"
          :host-name="hostName"
          rematch-label="Play Again"
          @rematch="guarded({ type: 'game.rematch' })"
          @menu="guarded({ type: 'game.return-menu' })"
        />
        <button v-else-if="isHost && advanceLabel" class="btn big" type="button" :disabled="busy" @click="guarded({ type: 'game.advance' })">{{ advanceLabel }}</button>
      </template>
    </LostInDoodlePlayer>

    <template v-else-if="gameplay && state">
      <component
        :is="state.selectedGameId === 'word-mischief' ? WordMischiefPlayer : ShakeItPlayer"
        :state="state"
        :view="store.playerGameView"
        :player-id="store.playerCredentials?.playerId ?? null"
        :error="store.lastError"
        @buzz="buzz"
        @answer="answer"
        @draft="saveDraft"
        @submit="submitMessage"
        @vote="voteSubmission"
      >
        <template v-if="finished || advanceLabel" #footer>
          <ResultsActions
            v-if="finished"
            :is-host="isHost"
            :busy="busy"
            :host-name="hostName"
            @rematch="guarded({ type: 'game.rematch' })"
            @menu="guarded({ type: 'game.return-menu' })"
          />
          <button v-else class="btn big" type="button" :disabled="busy" @click="guarded({ type: 'game.advance' })">
            {{ advanceLabel }}
          </button>
        </template>
      </component>
    </template>

    <template v-else-if="isHost && state">
      <ChooseGame v-if="view === 'choose'" :catalogue="state.catalogue" :busy="busy" @choose="guarded({ type: 'navigate.game', gameId: $event })" />
      <template v-else-if="store.selectedGame">
        <GameIntro
          v-if="view === 'intro'"
          :state="state"
          :game="store.selectedGame"
          :busy="busy"
          :connection="store.connection"
          :error="store.lastError"
          @play="guarded({ type: 'navigate.lobby' })"
          @customise="guarded({ type: 'navigate.config' })"
          @back="guarded({ type: 'navigate.main-menu' })"
        />
        <GameSettings
          v-else-if="view === 'settings'"
          :state="state"
          :game="store.selectedGame"
          :busy="busy"
          :connection="store.connection"
          :error="store.lastError"
          @continue="guarded({ type: 'navigate.lobby', config: $event })"
          @back="guarded({ type: 'navigate.main-menu' })"
        />
        <GameLobby
          v-else
          :state="state"
          :game="store.selectedGame"
          :busy="busy"
          :connection="store.connection"
          :error="store.lastError"
          @start="guarded({ type: 'game.start' })"
          @settings="guarded({ type: 'navigate.config' })"
          @back="guarded({ type: 'navigate.main-menu' })"
          @manage="sheet = 'host'"
        />
      </template>
    </template>

    <GuestWaiting v-else-if="state" :state="state" :me="me" :game="store.selectedGame" @edit="openProfile" />

    <SheetOverlay :open="sheet === 'profile' && joined" title="Your profile" @close="sheet = null">
      <ProfileForm :draft="draft" :used-avatars="usedAvatars" :used-colours="usedColours" @submit="saveProfile" />
      <template #actions>
        <button class="btn big" type="button" :disabled="!draft.displayName.trim()" @click="saveProfile">Save profile</button>
      </template>
    </SheetOverlay>

    <HostMenu
      v-if="state && isHost"
      :open="sheet === 'host'"
      :state="state"
      :error="beyondBelief ? store.lastError : null"
      @command="command"
      @close="sheet = null"
      @kick="confirmKickId = $event"
      @transfer="confirmTransferId = $event"
      @abort="confirmAbort = true"
    />

    <PrDialog :open="confirmAbort" title="End this game?" confirm-label="End game" danger @cancel="confirmAbort = false" @confirm="confirmAndAbort">
      <p>This stops the current match. Players stay in the session.</p>
    </PrDialog>
    <PrDialog
      :open="Boolean(confirmKickId)"
      :title="`Remove ${kickTarget?.displayName ?? 'this player'}?`"
      confirm-label="Remove player"
      danger
      @cancel="confirmKickId = null"
      @confirm="confirmAndKick"
    >
      <p>This removes the player from the current session.</p>
    </PrDialog>
    <PrDialog
      :open="Boolean(confirmTransferId)"
      :title="`Make ${transferTarget?.displayName ?? 'this player'} the host?`"
      confirm-label="Transfer hosting"
      @cancel="confirmTransferId = null"
      @confirm="confirmAndTransfer"
    >
      <p>You will stay in the game as a player. Hosting moves immediately.</p>
    </PrDialog>
  </main>
</template>

<style scoped>
.banner {
  flex: none;
  padding: 6px 12px;
  text-align: center;
  font-weight: 700;
  font-size: 0.9rem;
  border-bottom: 1px solid var(--ctl-line);
  background: var(--ctl-surface);
}
</style>
