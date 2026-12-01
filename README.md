# After Hours

A browser-based social deduction game for 4 to 16 players. Guests join with a four-digit room code.

## Run locally

Use Node.js 24.

```sh
npm ci
npm run build
npm start
```

Open http://localhost:8787. The local server creates a SQLite database in the project directory.

## Deploy on Vercel

1. Create a GitHub repository with the contents of this directory at its root.
2. In Vercel, choose **Add New > Project** and import that repository.
3. Deploy with the included `vercel.json`. It builds the browser app into `dist/client` and routes `/api` through the Vercel function.

The Vercel deployment uses the existing After Hours backend at https://after-hours-deduction.intactlamp8.chatgpt.site. Both URLs share live rooms. Keep that backend public and running while using this setup. Its Worker source is in `game.js` and its database schema is in `drizzle/`.

To check a deployment, host a room on the Vercel URL, then use its code to join from a second browser. Join from the original URL as well to confirm both deployments share room state.

## Deploy directly on Cloudflare

This option runs the website, game API, and room database in your Cloudflare
account. Each deployment with its own D1 database has its own room codes.

1. Sign in with `npx wrangler login`.
2. Create the database with `npx wrangler d1 create after-hours-db`.
   Copy the returned database ID into the existing `DB` entry in `wrangler.jsonc`.
   If Wrangler offers to add a binding automatically, keep only the existing
   entry so its migration directory stays set to `drizzle`.
3. Apply the schema and deploy.

```sh
npx wrangler d1 migrations apply DB --remote
npx wrangler deploy
```

Open the Workers URL Wrangler prints and try hosting and joining a room in
two separate browser sessions. To deploy future commits from GitHub, import
the repository in Cloudflare Workers Builds with this folder as the project
root. Apply any pending D1 migrations before deploying changes that use them.

## Audio credit

The background track is [Moil by Ruskerdax](https://opengameart.org/content/moil),
released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).
The bundled MP3 is compressed and lowered in volume for gameplay. Phase cues
are synthesized during the build.


## Seated avatars

The table uses a WebP atlas of seated characters based on the sixteen noir
portraits. Each character is drawn on a contoured, depth-mapped mesh.
`tools/bake-seated-avatars.py` regenerates the atlas and depth fields from a
transparent 4x4 sprite sheet and the [Depth Anything V2 Small ONNX model](https://huggingface.co/onnx-community/depth-anything-v2-small).
The bake uses Pillow, NumPy, and ONNX Runtime. Only the atlas and baked
depth fields ship to the browser.
