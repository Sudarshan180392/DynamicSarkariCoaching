import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = import.meta.dirname;
const partialsDir = resolve(root, 'partials');

const pages = ['index', 'courses', 'branches', 'free-materials', 'videos', 'contact'];

/**
 * Tiny HTML include plugin.
 *
 * In a page:     <!-- @include header.html active="courses" -->
 * In a partial:  class="nav-link{{active:courses}}"
 *
 * {{active:NAME}} becomes " active" when NAME matches the page's active="..." value,
 * and {{key}} is replaced with any other attribute passed to the include.
 */
function htmlIncludes() {
  const includeRe = /<!--\s*@include\s+([\w./-]+)((?:\s+[\w-]+="[^"]*")*)\s*-->/g;

  const render = (html) =>
    html.replace(includeRe, (_, file, rawAttrs) => {
      const attrs = Object.fromEntries(
        [...rawAttrs.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]])
      );
      const partial = readFileSync(resolve(partialsDir, file), 'utf8');
      return partial
        .replace(/\{\{active:([\w-]+)\}\}/g, (_, name) => (name === attrs.active ? ' active' : ''))
        .replace(/\{\{([\w-]+)\}\}/g, (_, key) => attrs[key] ?? '')
        .trimEnd();
    });

  return {
    name: 'html-includes',
    transformIndexHtml: { order: 'pre', handler: render },
    configureServer(server) {
      // Reload the browser when a partial changes.
      server.watcher.add(partialsDir);
      server.watcher.on('change', (file) => {
        if (file.startsWith(partialsDir)) server.ws.send({ type: 'full-reload' });
      });
    },
  };
}

export default defineConfig({
  plugins: [htmlIncludes()],
  build: {
    outDir: 'dist',
    // Keep Vite's hashed bundles separate from the images in public/assets.
    assetsDir: 'static',
    rollupOptions: {
      input: Object.fromEntries(pages.map((p) => [p, resolve(root, `${p}.html`)])),
    },
  },
});
