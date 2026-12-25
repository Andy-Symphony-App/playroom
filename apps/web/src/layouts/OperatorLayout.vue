<script setup lang="ts">
import { computed, provide, ref } from 'vue';
import { RouterLink, RouterView, useRoute } from 'vue-router';
import PrStatus from '../components/ui/PrStatus.vue';
import { operatorApiKey } from '../composables/useOperator';
import { usePlayroom } from '../composables/usePlayroom';
import { connectionLabel } from '../lib/labels';
import { writeOperatorToken } from '../lib/storage';

const api = usePlayroom('operator');
provide(operatorApiKey, api);
const { store } = api;
const route = useRoute();
const operatorTokenDraft = ref('');
const menuOpen = ref(false);

const links = computed(() => {
  const items = [
    { to: '/', label: 'Home' },
    { to: '/operator/games', label: 'Games' },
    { to: '/operator/players', label: 'Players' },
    { to: '/operator/household', label: 'Household' },
    { to: '/operator/content', label: 'Content' },
    { to: '/operator/settings', label: 'Settings' },
    { to: '/operator/diagnostics', label: 'Diagnostics' },
  ];
  if (store.publicState?.simulationEnabled) {
    items.push({ to: '/operator/test-lab', label: 'Test Lab' });
  }
  return items;
});

const connectionTone = computed(() =>
  store.connection === 'connected' ? 'ok' : store.connection === 'reconnecting' ? 'wait' : 'off',
);

function saveOperatorToken() {
  writeOperatorToken(operatorTokenDraft.value.trim());
  window.location.reload();
}
</script>

<template>
  <a class="skip-link" href="#operator-main">Skip to content</a>
  <div class="operator-shell">
    <header class="topbar">
      <button class="pr-btn secondary menu" type="button" @click="menuOpen = !menuOpen">Menu</button>
      <RouterLink class="brand display" to="/">Playroom</RouterLink>
      <PrStatus :tone="connectionTone" :label="connectionLabel(store.connection)" />
    </header>

    <aside class="sidebar" :class="{ open: menuOpen }">
      <RouterLink class="brand display" to="/">Playroom</RouterLink>
      <p class="muted">Mac operator</p>
      <nav aria-label="Operator">
        <RouterLink
          v-for="link in links"
          :key="link.to"
          :to="link.to"
          :aria-current="route.path === link.to ? 'page' : undefined"
          @click="menuOpen = false"
        >
          {{ link.label }}
        </RouterLink>
      </nav>
    </aside>

    <main id="operator-main" class="content">
      <p v-if="store.lastError" class="error" role="alert">{{ store.lastError }}</p>

      <section v-if="!store.diagnostics && store.connection === 'reconnecting'" class="pr-card">
        <h1 class="page-title">Playroom</h1>
        <p class="muted">Connecting to this Mac…</p>
      </section>

      <section v-else-if="!store.diagnostics && store.connection === 'disconnected'" class="pr-card">
        <h1 class="page-title">Disconnected</h1>
        <p class="muted">This dashboard cannot reach Playroom right now. Check that the Mac server is running.</p>
      </section>

      <section v-else-if="!store.diagnostics" class="pr-card">
        <h1 class="page-title">Operator access</h1>
        <p class="muted">This page is locked until Playroom recognises the operator. Open it on the Mac, or paste the operator token printed in the server log.</p>
        <input v-model="operatorTokenDraft" class="pr-field" placeholder="Operator token" />
        <button class="pr-btn" type="button" @click="saveOperatorToken">Unlock dashboard</button>
      </section>

      <RouterView v-else />
    </main>
  </div>
</template>

<style scoped>
.operator-shell {
  min-height: 100dvh;
  display: grid;
  grid-template-columns: var(--sidebar) 1fr;
  grid-template-rows: auto 1fr;
}

.topbar {
  display: none;
}

.sidebar {
  grid-row: 1 / span 2;
  padding: 28px 20px;
  border-right: 1px solid var(--line);
  background: #0e1016;
}

.brand {
  color: var(--ink);
  text-decoration: none;
  font-size: 2rem;
}

nav {
  display: grid;
  gap: 6px;
  margin-top: 24px;
}

nav a {
  color: var(--muted);
  text-decoration: none;
  padding: 10px 12px;
  border-radius: 10px;
}

nav a.router-link-active {
  background: var(--bg-soft);
  color: var(--ink);
}

.content {
  padding: 32px;
  display: grid;
  align-content: start;
  gap: 20px;
}

.menu {
  display: none;
}

@media (max-width: 900px) {
  .operator-shell {
    grid-template-columns: 1fr;
  }

  .topbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    padding: calc(12px + var(--safe-top)) 16px 12px;
    border-bottom: 1px solid var(--line);
  }

  .menu {
    display: inline-flex;
  }

  .sidebar {
    display: none;
    grid-row: auto;
    border-right: 0;
    border-bottom: 1px solid var(--line);
  }

  .sidebar.open {
    display: block;
  }

  .content {
    padding: 20px 16px calc(24px + var(--safe-bottom));
  }
}
</style>
