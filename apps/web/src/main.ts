import { createPinia } from 'pinia';
import { createApp } from 'vue';
import App from './App.vue';
import { router } from './router';
import '@fontsource/bebas-neue/400.css';
import '@fontsource/outfit/400.css';
import '@fontsource/outfit/500.css';
import '@fontsource/outfit/700.css';
import './styles.css';
import './controller.css';

createApp(App).use(createPinia()).use(router).mount('#app');
