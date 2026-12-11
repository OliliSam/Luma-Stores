import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';

async function lumaAuthMiddlewarePlugin(): Promise<Plugin> {
  const { handleAuthApiRequest } = await import('./server/authHandler.js');

  return {
    name: 'luma-stores-auth-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const handled = await handleAuthApiRequest(req, res);
        if (!handled) next();
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const handled = await handleAuthApiRequest(req, res);
        if (!handled) next();
      });
    },
  };
}

export default defineConfig(async ({ command }) => ({
  plugins: [
    react(),
    tailwindcss(),
    ...(command === 'serve' && !process.env.VITEST ? [await lumaAuthMiddlewarePlugin()] : []),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    target: 'esnext',
    rollupOptions: {
      output: {
        manualChunks: {
          motion: ['motion'],
          icons: ['lucide-react'],
        },
      },
    },
  },
}));
