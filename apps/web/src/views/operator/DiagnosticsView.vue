<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useOperator } from '../../composables/useOperator';
import { buildDiagnosticReport } from '../../lib/diagnostics';
import { televisionStatusLabel } from '../../lib/labels';
import { operatorFetch } from '../../lib/operator';

const { store } = useOperator();
const localHealth = ref<'checking' | 'ok' | 'failed'>('checking');
const copied = ref(false);
const events = ref<string[]>([]);
const galleries = ref<Array<{ id: string; createdAt: number; storyCount: number }>>([]);
const galleryError = ref<string | null>(null);

async function loadGalleries() {
  try {
    const payload = await operatorFetch<{ galleries: Array<{ id: string; createdAt: number; storyCount: number }> }>('/api/operator/doodle/galleries');
    galleries.value = payload.galleries;
    galleryError.value = null;
  } catch (error) {
    galleryError.value = error instanceof Error ? error.message : 'Could not load saved doodle galleries.';
  }
}

async function deleteGallery(id: string) {
  await operatorFetch(`/api/operator/doodle/galleries/${encodeURIComponent(id)}`, { method: 'DELETE' });
  await loadGalleries();
}

onMounted(() => {
  events.value.push(`${new Date().toLocaleTimeString()} · Diagnostics opened`);
  void fetch('/api/health')
    .then((response) => {
      localHealth.value = response.ok ? 'ok' : 'failed';
      events.value.push(`${new Date().toLocaleTimeString()} · Local HTTP health ${response.ok ? 'ok' : 'failed'}`);
    })
    .catch(() => {
      localHealth.value = 'failed';
      events.value.push(`${new Date().toLocaleTimeString()} · Local HTTP health failed`);
    });
  void loadGalleries();
});

async function copyDiagnostics() {
  const diagnostics = store.diagnostics;
  if (!diagnostics) return;
  const report = buildDiagnosticReport({
    advertisedBaseUrl: diagnostics.advertisedBaseUrl,
    bindHost: diagnostics.bindHost,
    bindPort: diagnostics.bindPort,
    publicPort: diagnostics.publicPort,
    networkMode: diagnostics.networkMode,
    selectedInterface: diagnostics.selectedInterface,
    playerJoinUrl: diagnostics.playerJoinUrl,
    connectTestUrl: diagnostics.connectTestUrl,
    warnings: diagnostics.networkWarnings,
  });
  await navigator.clipboard.writeText(report);
  copied.value = true;
}
</script>

<template>
  <header class="row">
    <div>
      <h1 class="page-title">Diagnostics</h1>
      <p class="muted">Technical details stay here. Pairing credentials are omitted from copied reports.</p>
    </div>
    <button class="pr-btn secondary" type="button" @click="copyDiagnostics">Copy diagnostic report</button>
  </header>
  <p v-if="copied" class="muted">Copied a redacted diagnostic report.</p>

  <section class="pr-card">
    <h2>Server</h2>
    <p>Bind {{ store.diagnostics?.bindHost }}:{{ store.diagnostics?.bindPort }}</p>
    <p>Public port {{ store.diagnostics?.publicPort }}</p>
    <p>Local HTTP health: {{ localHealth === 'ok' ? 'reachable from this Mac' : localHealth }}</p>
    <p>Advertised URL: {{ store.diagnostics?.advertisedBaseUrl }}</p>
    <p>Mode: {{ store.diagnostics?.networkMode }}</p>
    <p>Selected interface: {{ store.diagnostics?.selectedInterface ?? 'None' }}</p>
    <p>Physical player connection not yet verified</p>
  </section>

  <section class="pr-card">
    <h2>Network interfaces</h2>
    <ul>
      <li v-for="entry in store.diagnostics?.discoveredInterfaces ?? []" :key="`${entry.iface}-${entry.address}`">
        {{ entry.iface }} · {{ entry.address }} · {{ entry.kind }}
        <span v-if="!entry.suitableForLan"> · {{ entry.exclusionReason }}</span>
      </li>
    </ul>
    <p v-for="warning in store.diagnostics?.networkWarnings ?? []" :key="warning" class="error">{{ warning }}</p>
  </section>

  <section class="pr-card">
    <h2>Phone connection test</h2>
    <img v-if="store.connectTestQr" :src="store.connectTestQr" alt="Connection test QR code" />
    <p>{{ store.diagnostics?.connectTestUrl }}</p>
    <p class="muted">A local health check does not prove that a phone can reach this Mac.</p>
  </section>

  <section class="pr-card">
    <h2>Television displays</h2>
    <p>{{ televisionStatusLabel(store.diagnostics?.sessionSummary.televisionDisplays ?? 0) }}</p>
    <p class="muted">This counts display browsers connected to Playroom. Physical HDMI output is not verified.</p>

    <h2>Socket.IO connections</h2>
    <ul>
      <li v-for="client in store.diagnostics?.connectedClients ?? []" :key="client.id">
        {{ client.role }} · {{ client.id }}
      </li>
    </ul>
  </section>

  <section class="pr-card">
    <h2>Event log</h2>
    <ul>
      <li v-for="event in events" :key="event">{{ event }}</li>
    </ul>
  </section>

  <section class="pr-card">
    <h2>Saved Lost in Doodle galleries</h2>
    <p class="muted">Private saves stay on this Mac. Session galleries are not kept after the game. Downloaded comics cannot be recalled.</p>
    <p v-if="galleryError" class="error">{{ galleryError }}</p>
    <p v-else-if="galleries.length === 0">No private doodle galleries are saved.</p>
    <ul v-else>
      <li v-for="gallery in galleries" :key="gallery.id">
        {{ new Date(gallery.createdAt).toLocaleString() }} · {{ gallery.storyCount }} stories
        <button class="pr-btn secondary" type="button" @click="deleteGallery(gallery.id)">Delete gallery</button>
      </li>
    </ul>
  </section>

  <section class="pr-card">
    <h2>Troubleshooting</h2>
    <ul>
      <li>Confirm the Mac and phone share the same Wi-Fi, Ethernet, or hotspot.</li>
      <li>Allow incoming connections for Node if macOS asks. Do not disable the firewall unless you choose to.</li>
      <li>Disconnect VPNs if they hide the LAN address.</li>
      <li>Shared Wi-Fi may isolate clients. That is not confirmed unless a phone still cannot open a correct LAN URL.</li>
    </ul>
  </section>
</template>

<style scoped>
img {
  width: min(220px, 100%);
  background: #f4efe4;
  border-radius: 12px;
}
</style>
