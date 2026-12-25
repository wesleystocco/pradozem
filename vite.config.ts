import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

export default defineConfig(({ mode, isSsrBuild }) => ({
  root: 'web',
  base: mode === 'demo' ? './' : '/',
  plugins: [react(), ...(mode === 'demo' ? [viteSingleFile()] : [])],
  server: { proxy: { '/api': { target: 'http://localhost:8787', changeOrigin: false } } },
  build: { outDir: mode === 'demo' ? '../dist-demo' : '../dist/web', emptyOutDir: true, copyPublicDir: !isSsrBuild && mode !== 'demo', chunkSizeWarningLimit: 900 },
}))
