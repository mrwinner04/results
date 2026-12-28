import { copyFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages serves 404.html for unknown paths. Making it a copy of the app
// lets /testimonial/:slug open directly, on refresh and from shared links.
const githubPagesFallback = {
  name: 'github-pages-fallback',
  apply: 'build',
  closeBundle() {
    copyFileSync('dist/index.html', 'dist/404.html');
  },
};

export default defineConfig({
  plugins: [react(), githubPagesFallback],
  base: '/',
});
