import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    target: 'es2022',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('src/data/courses/spanish/phase-')) {
            const match = id.match(/phase-(\d)/);
            if (match) return `course-es-phase-${match[1]}`;
          }
          if (id.includes('src/data/courses/trilingual/sets-')) {
            const match = id.match(/sets-(\d)/);
            if (match) return `course-tri-sets-${match[1]}`;
          }
          if (id.includes('src/data/courses/french/')) return 'course-fr-parallels';
          if (id.includes('src/data/courses/everyday-scenarios')) return 'course-everyday-scenarios';
        },
      },
    },
  },
});
