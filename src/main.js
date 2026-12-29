import './app.css';
import { platformName } from './platform.js';

document.documentElement.dataset.platform = platformName();

// Service worker (funcionamento offline) só no navegador/PWA; os apps nativos já trazem os ficheiros.
if (platformName() === 'web' && import.meta.env.PROD) {
  import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true })).catch(() => {});
}

import('./app.js')
  .then(() => import('./update.js'))
  .then((m) => m.checkForUpdates())
  .catch(() => {});
