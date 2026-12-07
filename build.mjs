import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { build } from 'esbuild';
import { audioAssets } from './sound-assets.mjs';

const style = readFileSync('style.css', 'utf8').trim();
const html = readFileSync('index.html', 'utf8').replace('/* APP_STYLE */', () => style)
  .replace('/* GAME_AUDIO */', () => readFileSync('sound.js', 'utf8'))
  .replace('/* TABLE_VIEW */', () => readFileSync('table-view.js', 'utf8'));
const files = {
  '/hero.jpg': ['hero.jpg', 'image/jpeg'],
  '/walnut.jpg': ['media/walnut.jpg', 'image/jpeg'],
  '/cigar-wrapper.png': ['media/cigar-wrapper.png', 'image/png'],
  '/roles.jpg': ['roles.jpg', 'image/jpeg'],
  '/role-jester.jpg': ['media/role-jester.jpg', 'image/jpeg'],
  '/role-sheriff.jpg': ['media/role-sheriff.jpg', 'image/jpeg'],
  '/avatars.jpg': ['media/avatars.jpg', 'image/jpeg'],
  '/seated-avatars.webp': ['media/seated-avatars.webp', 'image/webp'],
  '/favicon.ico': ['icons/favicon.ico', 'image/vnd.microsoft.icon'],
  '/icons/tab-icon-v2-32.png': ['icons/tab-icon-v2-32.png', 'image/png'],
  '/icons/tab-icon-v2-48.png': ['icons/tab-icon-v2-48.png', 'image/png'],
  '/audio/moil.mp3': ['media/moil.mp3', 'audio/mpeg'],
  '/icons/icon-180.png': ['icons/icon-180.png', 'image/png'],
  '/icons/icon-192.png': ['icons/icon-192.png', 'image/png'],
  '/icons/icon-512.png': ['icons/icon-512.png', 'image/png'],
  '/app.webmanifest': ['app.webmanifest', 'application/manifest+json']
};

mkdirSync('dist/server', { recursive: true });
mkdirSync('dist/client', { recursive: true });
writeFileSync('dist/client/index.html', html);
const assets = {};
for (const [route, [source, type]] of Object.entries(files)) {
  const destination = 'dist/client' + route;
  mkdirSync(dirname(destination), { recursive: true });
  copyFileSync(source, destination);
  assets[route] = { type, data: readFileSync(source).toString('base64') };
}
mkdirSync('dist/client/audio', { recursive: true });
for (const [name, data] of Object.entries(audioAssets())) {
  const route = '/audio/' + name + '.wav';
  writeFileSync('dist/client' + route, data);
  assets[route] = { type: 'audio/wav', data: data.toString('base64') };
}
const moduleRoute = '/table-scene-v3.js';
await build({
  entryPoints: ['table-scene.js'],
  outfile: 'dist/client' + moduleRoute,
  bundle: true,
  minify: true,
  format: 'esm',
  target: 'es2022',
  legalComments: 'inline'
});
assets[moduleRoute] = {
  type: 'text/javascript; charset=utf-8',
  data: readFileSync('dist/client' + moduleRoute).toString('base64')
};

const definitions = 'const html = ' + JSON.stringify(html) + ';\nconst assets = ' + JSON.stringify(assets) + ';\n';
writeFileSync('dist/server/index.js', definitions + readFileSync('game.js', 'utf8'));
