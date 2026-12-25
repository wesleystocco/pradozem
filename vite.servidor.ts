import { defineConfig } from 'vite'
/** Servidor compilado: em produção roda direto no Node, sem o tsx: gasta menos memória e abre mais rápido. */
export default defineConfig({
  publicDir: false,
  logLevel: 'warn',
  build: { ssr: 'server/index.ts', outDir: 'dist/servidor', target: 'node22', minify: false },
})
