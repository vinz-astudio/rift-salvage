# Cloudflare Pages

The game is served from two addresses, both built from `main`:

- GitHub Pages: https://vinz-astudio.github.io/rift-salvage/ (the old one, kept for now; the repository must stay public while it is used)
- Cloudflare Pages, project `badlands-diner`: https://badlands-diner.pages.dev/

Accounts, saves, friends, mail and boards stay in the same Firebase project.

Settings of the Cloudflare project: production branch `main`, no framework preset, build command `node tools/site.mjs`, output directory `dist`, preview deployments off.
If the project is made through Workers instead (new dashboard): build command `node tools/site.mjs`, deploy command `npx wrangler deploy`; `wrangler.jsonc` holds the rest, and the address ends in `workers.dev`.
`tools/site.mjs` decides which files go online. Firebase Authentication must list the address under its authorized domains, or Google sign-in fails there.

The two addresses do not share what a device stores. A signed-in player gets their progress back by signing in again; a guest has to copy it.
