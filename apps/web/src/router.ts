import { createRouter, createWebHistory } from 'vue-router';
import OperatorLayout from './layouts/OperatorLayout.vue';
import ContentView from './views/operator/ContentView.vue';
import DiagnosticsView from './views/operator/DiagnosticsView.vue';
import GamesView from './views/operator/GamesView.vue';
import HomeView from './views/operator/HomeView.vue';
import HouseholdView from './views/operator/HouseholdView.vue';
import PlayersView from './views/operator/PlayersView.vue';
import SettingsView from './views/operator/SettingsView.vue';
import SetupView from './views/operator/SetupView.vue';
import TestLabView from './views/operator/TestLabView.vue';
import PlayView from './views/PlayView.vue';
import ScreenView from './views/ScreenView.vue';

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      component: OperatorLayout,
      children: [
        { path: '', component: HomeView },
        { path: 'operator/games', component: GamesView },
        { path: 'operator/players', component: PlayersView },
        { path: 'operator/household', component: HouseholdView },
        { path: 'operator/household/:profileId', component: HouseholdView },
        { path: 'operator/content', component: ContentView },
        { path: 'operator/settings', component: SettingsView },
        { path: 'operator/diagnostics', component: DiagnosticsView },
        { path: 'operator/setup', component: SetupView },
        { path: 'operator/test-lab', component: TestLabView },
      ],
    },
    { path: '/screen', component: ScreenView },
    { path: '/host', redirect: '/play' },
    { path: '/play', component: PlayView },
  ],
});
