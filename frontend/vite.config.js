import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Serve index.html for browser SPA page reloads on routes that share a prefix
// with backend APIs (e.g. /auth, /squad/:roomCode).
const bypassHtmlNavigation = (req) => {
  if (req.method === 'GET' && req.headers.accept && req.headers.accept.includes('text/html')) {
    return '/index.html';
  }
  return undefined;
};

const silenceProxyAbort = (proxy) => {
  proxy.on('error', (err) => {
    if (err && (err.code === 'ECONNABORTED' || err.code === 'ECONNRESET')) {
      return;
    }
    console.warn('[vite proxy]', err?.message || err);
  });
};

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/auth': { target: 'http://127.0.0.1:8000', changeOrigin: true, bypass: bypassHtmlNavigation, configure: silenceProxyAbort },
      '/api': { target: 'http://127.0.0.1:8000', changeOrigin: true, configure: silenceProxyAbort },
      '/dsa': { target: 'http://127.0.0.1:8000', changeOrigin: true, bypass: bypassHtmlNavigation, configure: silenceProxyAbort },
      '/company-tracks': { target: 'http://127.0.0.1:8000', changeOrigin: true, configure: silenceProxyAbort },
      '/judge': { target: 'http://127.0.0.1:8000', changeOrigin: true, configure: silenceProxyAbort },
      '/squad': { target: 'http://127.0.0.1:8000', changeOrigin: true, bypass: bypassHtmlNavigation, configure: silenceProxyAbort },
      '/contest': { target: 'http://127.0.0.1:8000', changeOrigin: true, bypass: bypassHtmlNavigation, configure: silenceProxyAbort },
      '/mock-test': { target: 'http://127.0.0.1:8000', changeOrigin: true, bypass: bypassHtmlNavigation, configure: silenceProxyAbort },
      '/match': { target: 'http://127.0.0.1:8000', changeOrigin: true, configure: silenceProxyAbort },
      '/health': { target: 'http://127.0.0.1:8000', changeOrigin: true, configure: silenceProxyAbort },
      '/uploads': { target: 'http://127.0.0.1:8000', changeOrigin: true, configure: silenceProxyAbort },
      '/ws': { target: 'http://127.0.0.1:8000', ws: true, changeOrigin: true, configure: silenceProxyAbort },
    },
  },
});
