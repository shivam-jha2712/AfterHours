import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const html = readFileSync('index.html', 'utf8');
mkdirSync('dist/server', { recursive: true });
writeFileSync('dist/server/index.js', 'const html = ' + JSON.stringify(html) + ';\n' + readFileSync('game.js', 'utf8'));
