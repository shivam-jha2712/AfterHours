import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import game from './dist/server/index.js';

const db = new DatabaseSync('after-hours.sqlite');
const migration = readFileSync('drizzle/0000_rooms.sql', 'utf8');
db.exec(migration.replace('CREATE TABLE rooms', 'CREATE TABLE IF NOT EXISTS rooms'));
const DB = {
  prepare(sql) {
    const statement = db.prepare(sql);
    return {
      bind(...args) {
        return {
          first: () => statement.get(...args),
          run: () => ({ meta: statement.run(...args) })
        };
      }
    };
  }
};
const port = Number(process.env.PORT || 8787);
createServer(async (incoming, outgoing) => {
  const method = incoming.method;
  const body = method === 'POST' ? incoming : undefined;
  const request = new Request('http://' + incoming.headers.host + incoming.url,
    { method, headers: incoming.headers, body, duplex: 'half' });
  const response = await game.fetch(request, { DB });
  outgoing.writeHead(response.status, Object.fromEntries(response.headers));
  outgoing.end(Buffer.from(await response.arrayBuffer()));
}).listen(port, '0.0.0.0', () => console.log('After Hours at http://localhost:' + port));
