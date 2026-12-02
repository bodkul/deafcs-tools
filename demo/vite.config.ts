import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, type Plugin } from 'vite';

// `pnpm demo`: the captain pick and map veto of a deafcs.net match, mocked, with the real
// match-stats module on it and made-up stats (see "Demo" in README.md). Not part of the extension build.

// Map posters at the site's paths (/img/maps/screenshots/de_mirage.webp: match-stats reads the map
// from there), drawn here: a gradient in the map's own hue (the tile shows the name).
function mapPosters(): Plugin {
  return {
    name: 'demo-map-posters',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const map = req.url?.match(/^\/img\/maps\/screenshots\/(de_\w+)\.webp$/)?.[1];
        if (!map) return next();
        const hue = [...map].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
        res.setHeader('content-type', 'image/svg+xml');
        res.end(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="hsl(${hue} 45% 38%)"/><stop offset="1" stop-color="hsl(${(hue + 40) % 360} 35% 14%)"/>
  </linearGradient></defs>
  <rect width="400" height="300" fill="url(#g)"/>
</svg>`);
      });
    },
  };
}

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  resolve: {
    alias: { '@': fileURLToPath(new URL('..', import.meta.url)) },
  },
  plugins: [tailwindcss(), mapPosters()],
  server: {
    port: 5190,
    // match-stats only runs on /matches/<id>; the SPA fallback serves index.html there.
    open: '/matches/demo',
  },
});
