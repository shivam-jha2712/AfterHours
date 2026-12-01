import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const style = readFileSync('style.css', 'utf8').trim();
const html = readFileSync('index.html', 'utf8').replace('/* APP_STYLE */', () => style)
  .replace('/* GAME_AUDIO */', () => readFileSync('sound.js', 'utf8'));
const hero = readFileSync('hero.jpg').toString('base64');
const rolesArt = readFileSync('roles.jpg').toString('base64');
const definitions = 'const html = ' + JSON.stringify(html) + ';\nconst hero = ' + JSON.stringify(hero) + ';\nconst rolesArt = ' + JSON.stringify(rolesArt) + ';\n';
mkdirSync('dist/server', { recursive: true });
writeFileSync('dist/server/index.js', definitions + readFileSync('game.js', 'utf8'));


