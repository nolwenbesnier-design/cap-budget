import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  // Adresses relatives : le site marche à la racine d'un domaine comme dans un sous-dossier (GitHub Pages).
  base: './',
  // « npm run build:claude » : sans Supabase, pour la page publiée sur claude.ai.
  ...(mode === 'claude' && {
    resolve: { alias: { '@supabase/supabase-js': fileURLToPath(new URL('./scripts/sans-supabase.ts', import.meta.url)) } },
    build: { outDir: 'dist-claude', copyPublicDir: false },
  }),
}))
