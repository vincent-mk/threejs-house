import { readFileSync, readdirSync } from 'node:fs'
import { defineConfig } from 'vite'

function dataUrl(path, mime) {
  return 'data:image/' + mime + ';base64,' + readFileSync('public/' + path).toString('base64')
}

// Keep the deployed viewer self-contained. A preview host can require a
// separate sign-in for subrequests, and file viewers may lose sibling paths.
function standaloneViewer() {
  return {
    name: 'standalone-viewer',
    apply: 'build',
    enforce: 'post',
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const output = Object.values(bundle)
        const js = output.filter((item) => item.type === 'chunk')
        const css = output.filter((item) => item.fileName.endsWith('.css'))
        const page = bundle['index.html']
        if (js.length !== 1 || css.length !== 1 || !page)
          this.error('Expected one viewer script and stylesheet, got ' + Object.keys(bundle))

        const images = {}
        for (const dir of ['maps', 'rooms']) {
          for (const name of readdirSync('public/' + dir)) {
            if (!/\.(webp|png)$/.test(name)) continue
            const path = dir + '/' + name
            images[path] = dataUrl(path, name.split('.').pop())
          }
        }
        const code = 'window.houseImages=' + JSON.stringify(images) + ';\n' + js[0].code
        page.source = page.source
          .replaceAll('./mark.svg', dataUrl('mark.svg', 'svg+xml'))
          .replace(/<link [^>]*href="[^"]+\.css"[^>]*>/, () => '<style>' + css[0].source + '</style>')
          .replace(/<script [^>]*src="[^"]+\.js"[^>]*><\/script>/, '')
          .replace('</body>', () => '<script>' + code.replace(/<\/script/gi, '<\\/script') + '</script></body>')
        if (/<(?:script|img|link)\b[^>]+(?:src|href)="(?!data:)/i.test(page.source)) {
          this.error('Unexpected external asset in viewer HTML')
        }
        delete bundle[js[0].fileName]
        delete bundle[css[0].fileName]
      },
    },
  }
}

export default defineConfig({
  root: 'src',
  publicDir: '../public',
  base: './',
  plugins: [standaloneViewer()],
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    copyPublicDir: false,
    cssCodeSplit: false,
    modulePreload: false,
    rollupOptions: {
      output: { format: 'iife', inlineDynamicImports: true },
    },
  },
})
