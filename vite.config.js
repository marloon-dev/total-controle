import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { readFileSync } from 'node:fs';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

// Política de segurança de conteúdo da versão publicada (site e Android).
// Só carrega scripts do próprio app e do Google (login e seletor de ficheiros do Drive),
// e só fala com as APIs do Google e do GitHub (aviso de nova versão).
// Fica fora do modo de desenvolvimento (o Vite usa WebSocket), do APK (TOTALCONTROLE_NO_CSP=1: em WebView
// antigo o Capacitor injeta um script inline) e do app de computador, que usa a política de src-tauri/tauri.conf.json.
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval' https://accounts.google.com/gsi/client https://apis.google.com",
  "style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style",
  "img-src 'self' data: blob: https://*.googleusercontent.com https://*.gstatic.com",
  "font-src 'self' data:",
  "connect-src 'self' ipc: http://ipc.localhost https://www.googleapis.com https://oauth2.googleapis.com https://accounts.google.com https://api.github.com",
  'frame-src https://accounts.google.com https://docs.google.com https://drive.google.com https://content.googleapis.com',
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');
const cspPlugin = {
  name: 'total-controle-csp',
  apply: (_, { command }) => command === 'build' && process.env.TOTALCONTROLE_NO_CSP !== '1' && !process.env.TAURI_ENV_PLATFORM,
  transformIndexHtml: (html) => html.replace('<head>', `<head>\n<meta http-equiv="Content-Security-Policy" content="${CSP}">`),
};

export default defineConfig({
  // O jsPDF traz o html2canvas antigo; usamos só o html2canvas-pro (cores modernas do CSS).
  resolve: { alias: { html2canvas: 'html2canvas-pro' } },
  base: './',
  define: { __APP_VERSION__: JSON.stringify(version) },
  server: { port: 5750, strictPort: true },
  build: { target: 'es2022' },
  plugins: [
    cspPlugin,
    VitePWA({
      injectRegister: null,
      registerType: 'autoUpdate',
      includeAssets: ['icons/logo.svg', 'icons/logo-192.png', 'icons/logo-512.png'],
      manifest: {
        name: 'Total Controle',
        short_name: 'Total Controle',
        description: 'Pedidos, orçamentos, finanças, agenda, clientes e stock, com os dados no seu Google Drive.',
        lang: 'pt-PT',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#0d1e2b',
        theme_color: '#11ae9d',
        icons: [
          { src: 'icons/logo.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: 'icons/logo-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/logo-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Só os ficheiros da app; chamadas ao Google nunca passam pela cache.
        globPatterns: ['**/*.{js,css,html,svg,png}'],
        // A página de lançamento é um site à parte: não entra na cache offline da app.
        globIgnores: ['lancamento/**', 'privacidade.html'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallback: 'index.html',
        navigateFallbackDenylist: [/\/lancamento\//, /privacidade\.html$/],
      },
    }),
  ],
});
