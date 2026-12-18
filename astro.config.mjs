import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: process.env.PUBLIC_SITE_URL || 'https://example.com',
  base: process.env.BASE_PATH || '/',
  // Flat file output (page.html) so hosts without directory-index support
  // (e.g. 花生壳 Drop) can serve every page.
  build: { format: 'file' },
  integrations: [react()],
  vite: { plugins: [tailwindcss()] },
});
