/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { parse } from 'yaml';
import { topicSchema } from './src/content/schema.ts';

/**
 * Treści trzymamy w YAML (wygodne dla LaTeX-a). W buildzie każdy plik jest walidowany
 * schematem (z wartościami domyślnymi) i zamieniany na moduł JSON — zod nie trafia do przeglądarki,
 * a błędny plik treści zatrzymuje build z czytelnym komunikatem.
 */
function yamlContent(): Plugin {
  return {
    name: 'fiszkimatura-yaml',
    transform(code, id) {
      if (!/\.ya?ml$/.test(id)) return null;
      const result = topicSchema.safeParse(parse(code));
      if (!result.success) {
        const issues = result.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n');
        this.error(`Błędny plik treści ${id}\n${issues}`);
      }
      return { code: `export default ${JSON.stringify(result.data)};`, map: null };
    },
  };
}

// Domyślnie adres główny (własna domena). Pod /<nazwa-repo>/ na github.io trzeba ustawić BASE_PATH.
const base = process.env.BASE_PATH ?? '/';

export default defineConfig({
  base,
  plugins: [
    yamlContent(),
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Fiszkimatura',
        short_name: 'Fiszkimatura',
        description: 'Teoria maturalna w formie krótkich gier i quizów',
        lang: 'pl',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#11151c',
        theme_color: '#11151c',
        icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,woff2}'],
        // Baza treści (7 przedmiotów) to jeden chunk ok. 4,3 MB (1,2 MB gzip); musi trafić do cache offline.
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
      },
    }),
  ],
  build: {
    // Baza treści to osobny, duży chunk: świadomie, bez ostrzeżenia.
    chunkSizeWarningLimit: 5000,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'katex', test: /node_modules[\\/]katex[\\/]/ },
            { name: 'react', test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/ },
            // Baza treści osobno: zmiana pytań nie unieważnia w cache kodu aplikacji (i odwrotnie).
            { name: 'content', test: /[\\/]content[\\/].+\.ya?ml$/ },
          ],
        },
      },
    },
  },
  test: {
    include: ['tests/**/*.test.ts'],
  },
});
