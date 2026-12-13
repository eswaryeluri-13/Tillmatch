import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
export default defineConfig({
  base: './',
  publicDir: false,
  plugins: [tailwindcss(), viteSingleFile(), {
    name:'local-engine-interop',
    apply:'serve',
    transform(code,id) {
      if (id.endsWith('/src/match.js')) return code.replace(/if \(typeof module [^\n]+module\.exports = Tillmatch;/,'export default Tillmatch;')
    }
  }],
  esbuild: { jsx: 'automatic' },
  build: {
    target: 'es2022', outDir: 'release', emptyOutDir: false,
    commonjsOptions: { include: [/node_modules/, /match\.js$/] },
    rollupOptions: { input: 'Tillmatch.html' }
  }
})
