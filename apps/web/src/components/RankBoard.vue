<script setup lang="ts">
import type { PublicGameplayRanking, PublicPlayer } from '@playroom/shared';
import { computed } from 'vue';
import AvatarMark from './AvatarMark.vue';
import { winnerHeadline } from '../lib/winners';

const props = defineProps<{
  players: PublicPlayer[];
  rankings: PublicGameplayRanking[];
  celebrate?: boolean;
  theme?: 'playroom' | 'shake' | 'mischief';
}>();

function playerById(id: string): PublicPlayer | undefined {
  return props.players.find((player) => player.id === id);
}

const winners = computed(() =>
  props.rankings.filter((entry) => entry.rank === 1).map((entry) => playerById(entry.playerId)?.displayName ?? 'Player'),
);

const podium = computed(() => {
  const first = props.rankings.filter((entry) => entry.rank === 1);
  const second = props.rankings.filter((entry) => entry.rank === 2);
  const third = props.rankings.filter((entry) => entry.rank === 3);
  return { first, second, third };
});

const rest = computed(() => props.rankings.filter((entry) => entry.rank > 3));
</script>

<template>
  <section class="board" :class="{ celebrate, crowded: players.length > 6, shake: theme === 'shake', mischief: theme === 'mischief' }">
    <p class="eyebrow">{{ celebrate ? (winners.length > 1 ? 'Winners' : 'Winner') : 'Leaderboard' }}</p>
    <h1 class="display">{{ celebrate ? winnerHeadline(winners) : 'Current standings' }}</h1>
    <div class="podium">
      <article v-for="entry in podium.second" :key="entry.playerId" class="step second">
        <AvatarMark
          v-if="playerById(entry.playerId)"
          :avatar="playerById(entry.playerId)?.avatar ?? '🦊'"
          :colour="playerById(entry.playerId)?.colour ?? '#f5c542'"
          :size="players.length > 8 ? 56 : 72"
          :host="Boolean(playerById(entry.playerId)?.isHost)"
          :disconnected="playerById(entry.playerId)?.connected === false"
        />
        <strong>{{ playerById(entry.playerId)?.displayName }}</strong>
        <span>{{ entry.score }}</span>
        <em>2</em>
      </article>
      <article v-for="entry in podium.first" :key="entry.playerId" class="step first">
        <AvatarMark
          v-if="playerById(entry.playerId)"
          :avatar="playerById(entry.playerId)?.avatar ?? '🦊'"
          :colour="playerById(entry.playerId)?.colour ?? '#f5c542'"
          :size="players.length > 8 ? 72 : 96"
          :host="Boolean(playerById(entry.playerId)?.isHost)"
          :winner="celebrate"
          :disconnected="playerById(entry.playerId)?.connected === false"
        />
        <strong>{{ playerById(entry.playerId)?.displayName }}</strong>
        <span>{{ entry.score }}</span>
        <em>1</em>
      </article>
      <article v-for="entry in podium.third" :key="entry.playerId" class="step third">
        <AvatarMark
          v-if="playerById(entry.playerId)"
          :avatar="playerById(entry.playerId)?.avatar ?? '🦊'"
          :colour="playerById(entry.playerId)?.colour ?? '#f5c542'"
          :size="players.length > 8 ? 48 : 64"
          :host="Boolean(playerById(entry.playerId)?.isHost)"
          :disconnected="playerById(entry.playerId)?.connected === false"
        />
        <strong>{{ playerById(entry.playerId)?.displayName }}</strong>
        <span>{{ entry.score }}</span>
        <em>3</em>
      </article>
    </div>
    <ol v-if="rest.length" class="rest">
      <li v-for="entry in rest" :key="entry.playerId">
        <span>{{ entry.rank }}</span>
        <AvatarMark
          v-if="playerById(entry.playerId)"
          :avatar="playerById(entry.playerId)?.avatar ?? '🦊'"
          :colour="playerById(entry.playerId)?.colour ?? '#f5c542'"
          :size="36"
          :host="Boolean(playerById(entry.playerId)?.isHost)"
          :disconnected="playerById(entry.playerId)?.connected === false"
        />
        <strong>{{ playerById(entry.playerId)?.displayName }}</strong>
        <em>{{ entry.score }}</em>
      </li>
    </ol>
  </section>
</template>

<style scoped>
.board {
  display: grid;
  gap: 20px;
  align-content: center;
  min-height: calc(100dvh - 80px);
}

.eyebrow {
  margin: 0;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--gold);
  font-size: clamp(18px, 1.6vw, 28px);
}

h1 {
  margin: 0;
  font-size: clamp(56px, 8vw, 180px);
  line-height: 0.9;
}

.podium {
  display: flex;
  justify-content: center;
  align-items: end;
  gap: 16px;
  flex-wrap: wrap;
}

.step {
  min-width: 140px;
  display: grid;
  justify-items: center;
  gap: 8px;
  padding: 18px 16px 12px;
  border-radius: 24px 24px 8px 8px;
  background: var(--tv-card);
  border: 1px solid var(--line);
}

.step strong {
  font-size: clamp(20px, 2vw, 32px);
  max-width: 16ch;
  overflow-wrap: anywhere;
  text-align: center;
}

.step span,
.step em {
  font-style: normal;
  color: var(--muted);
}

.first {
  min-height: 240px;
  background: linear-gradient(180deg, rgba(240, 193, 75, 0.28), rgba(12, 14, 20, 0.9));
  border-color: color-mix(in srgb, var(--gold) 55%, transparent);
}

.second {
  min-height: 190px;
}

.third {
  min-height: 160px;
}

.celebrate .first {
  box-shadow: 0 0 48px rgba(240, 193, 75, 0.28);
}

.rest {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 10px;
}

.rest li {
  display: grid;
  grid-template-columns: 32px auto 1fr auto;
  gap: 10px;
  align-items: center;
  padding: 10px 14px;
  border-radius: 14px;
  background: var(--tv-card);
}

.crowded .step {
  min-width: 110px;
  padding: 12px;
}

.crowded h1 {
  font-size: clamp(42px, 6vw, 88px);
}

.shake .eyebrow,
.shake .step span,
.shake .step em {
  color: var(--shake-yellow);
}

.shake h1,
.shake .step strong {
  color: var(--shake-ink);
}

.shake .step,
.shake .rest li {
  background: rgba(25, 18, 46, 0.72);
  border: 2px solid rgba(121, 75, 250, 0.45);
}

.shake .first {
  background: linear-gradient(180deg, rgba(255, 216, 61, 0.28), rgba(25, 18, 46, 0.92));
  border-color: var(--shake-yellow);
}

.shake .celebrate .first {
  box-shadow: 0 0 48px rgba(255, 216, 61, 0.28);
}

.step strong { font-size: clamp(26px, 2.6vw, 56px); }
.step span { font-size: clamp(32px, 3.4vw, 72px); font-weight: 800; }
.rest li { font-size: clamp(20px, 1.8vw, 36px); }

.mischief .eyebrow { color: #8c2323; }
.mischief .step span, .mischief .step em { color: #4c463c; }
.mischief .step, .mischief .rest li { background: #fff8ea; border: 2px solid #2b2a28; }
.mischief .first { background: #ffe9a8; border-color: #8c2323; }

@media (min-width: 3000px) {
  .first {
    min-height: 420px;
  }

  .second,
  .third {
    min-height: 320px;
  }

  .step {
    min-width: 240px;
  }
}
</style>
