<script setup lang="ts">
import type { Artwork } from '@playroom/drawing';
import type { PublicSessionState } from '@playroom/shared';
import { computed, watch } from 'vue';
import { playCue } from '../lib/audio';
import ArtworkPreview from './ArtworkPreview.vue';

const props = defineProps<{ state: PublicSessionState }>();
const game = computed(() => props.state.gameplay);
const doodle = computed(() => game.value?.doodle ?? null);
const remaining = computed(() => (game.value?.remainingMs != null ? Math.ceil(game.value.remainingMs / 1000) : null));
const premiere = computed(() => doodle.value?.premiere ?? null);

watch(
  () => game.value?.audioCue?.id,
  () => playCue(game.value?.audioCue ?? null, game.value?.audioVolume ?? 0.8, game.value?.audioMuted ?? false, `playroom.audioCue.lost-in-doodle.${props.state.sessionId}`),
);
</script>

<template>
  <section class="doodle-stage">
    <p class="eyebrow">Lost in Doodle</p>
    <template v-if="game?.phase === 'intro' || game?.phase === 'howto'">
      <h1>Draw it. Continue someone else's story. Watch everything go wrong.</h1>
      <p class="lede">{{ game.prompt }}</p>
    </template>
    <template v-else-if="game?.phase === 'draw' || game?.phase === 'write'">
      <h1>{{ game.phase === 'draw' ? 'Drawing…' : game.prompt }}</h1>
      <p class="timer">{{ remaining ?? '—' }}</p>
      <div class="grid">
        <article v-for="player in doodle?.playerStatuses ?? []" :key="player.playerId" :class="{ done: player.finished }">
          <strong>{{ player.displayName }}</strong>
          <span>{{ player.finished ? 'Finished' : game.phase === 'draw' ? 'Drawing…' : 'Writing…' }}</span>
        </article>
      </div>
    </template>
    <template v-else-if="game?.phase === 'premiere-intro'">
      <h1>It's premiere time!</h1>
      <p class="lede">{{ doodle?.premiere?.storyCount ?? 0 }} stories are ready. The host will start the reveal.</p>
    </template>
    <template v-else-if="game?.phase === 'premiere-story' && premiere?.current">
      <h1>{{ premiere.title }}</h1>
      <p class="lede">{{ premiere.current.label }}</p>
      <p v-if="premiere.current.challengeLabel" class="challenge">{{ premiere.current.challengeLabel }}</p>
      <ArtworkPreview
        v-if="premiere.current.kind === 'draw'"
        :artwork="(premiere.current.artwork as Artwork | null)"
        :replay="true"
        :skip="premiere.skipAnimation"
        :revision="premiere.replayRevision"
      />
      <p v-else-if="premiere.current.kind === 'write' || premiere.current.kind === 'prompt'" class="caption">
        {{ premiere.current.prompt || premiere.current.text }}
      </p>
      <div v-else class="comic">
        <p>The whole story is on the table. The host can open the next premiere.</p>
      </div>
      <p v-if="premiere.current.authorName" class="byline">{{ premiere.current.authorName }}</p>
    </template>
    <template v-else-if="game?.phase === 'awards-vote'">
      <h1>Audience awards</h1>
      <p>{{ doodle?.awards?.votesIn ?? 0 }} of {{ doodle?.awards?.eligibleVotes ?? 0 }} votes in. Skipping is allowed.</p>
    </template>
    <template v-else-if="game?.phase === 'awards-results'">
      <h1>Shared favourites</h1>
      <article v-for="result in doodle?.awards?.results ?? []" :key="result.category">
        <strong>{{ result.label }}</strong>
        <p>{{ result.winners.map((winner) => winner.label).join(' · ') }}</p>
      </article>
    </template>
    <template v-else>
      <h1>That's a wrap!</h1>
      <p class="lede">Open the private gallery on a phone to replay stories or download a comic.</p>
    </template>
  </section>
</template>

<style scoped>
.doodle-stage {
  min-height: 100%;
  max-height: 100%;
  overflow: hidden;
  padding: 4vh 5vw;
  background: #22203c;
  color: #fffcf5;
  display: grid;
  align-content: start;
  gap: 16px;
}
.eyebrow { color: #ffce65; letter-spacing: 0.08em; text-transform: uppercase; }
h1 { font-size: clamp(2.2rem, 5vw, 4.4rem); margin: 0; }
.lede, .caption { font-size: clamp(1.4rem, 2.4vw, 2.2rem); }
.timer { font-size: clamp(3rem, 8vw, 6rem); color: #ff8fbc; margin: 0; }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 12px; }
.grid article { background: #373451; border-radius: 16px; padding: 16px; }
.grid .done { outline: 3px solid #70e3c5; }
.challenge { color: #a7a2fc; font-size: 1.4rem; }
.byline { color: #70e3c5; }
.caption { background: #fffcf5; color: #22203c; padding: 24px; border-radius: 16px; }
</style>
