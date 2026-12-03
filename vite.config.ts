import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id: string): string | undefined {
          const normalized = id.replace(/\\/g, '/');
          if (/\/node_modules\/(react|react-dom|scheduler)\//.test(normalized)) {
            return 'react-vendor';
          }
          if (
            /\/node_modules\/(framer-motion|motion-dom|motion-utils|lucide-react)\//.test(
              normalized,
            )
          ) {
            return 'motion-vendor';
          }
          if (normalized.includes('tojeongEngine')) {
            return 'engine-tojeong';
          }
          if (normalized.includes('ichingEngine')) {
            return 'engine-iching';
          }
          if (normalized.includes('manseryeokCalendar')) {
            return 'engine-manseryeok';
          }
          return undefined;
        },
      },
    },
  },
});
