import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';
import { currentMonth } from './src/lib/clock';
import { fillRulesDate } from './src/shareMetadata';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // Link previews run no script, so the rules date goes into the HTML here.
    { name: 'rules-date', transformIndexHtml: (html) => fillRulesDate(html, currentMonth()) },
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    rollupOptions: {
      output: {
        // Recharts is the heaviest dependency by far; keep it in its own chunk so
        // the input column can paint before the chart bundle arrives.
        manualChunks: {
          charts: ['recharts'],
          motion: ['framer-motion'],
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    // NumberFlow registers its custom element only when `esm-env` says it is
    // in a browser, and Vitest's `development` condition always says no. Use
    // the runtime check instead, so jsdom tests get the real element and the
    // Node render tests keep the server markup.
    alias: [
      {
        find: /^esm-env\/browser$/,
        replacement: fileURLToPath(new URL('./node_modules/esm-env/browser-fallback.js', import.meta.url)),
      },
    ],
    server: { deps: { inline: ['number-flow', '@number-flow/react', 'esm-env'] } },
  },
});
