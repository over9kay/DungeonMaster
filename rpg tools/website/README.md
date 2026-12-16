# The Table's download page

The page at https://thetable.liquidbrain.games/: what the Table is, the Setup download and how to install it.
It is reached from the Table's card on https://liquidbrain.games/ (that card lives in the repository
`over9kay/liquidbrain-start`).

- **`site\`** is what is published: `index.html` (plain HTML, no build step), `icon.svg` (a copy of
  `table-app\build-resources\icon.svg`), `evening.webp` (a screenshot of the running Table with a stand-in Game
  Master and an invented party) and `_headers` (rules for Cloudflare, not served).
- **`wrangler.jsonc`** describes the Cloudflare Worker `the-table`, which only serves `site\`. Cloudflare
  (Workers Builds, connected to this repository with the root folder `rpg tools/website`) publishes it when `main`
  changes. Its address `thetable.liquidbrain.games` is a custom domain assigned to the Worker in Cloudflare.
- **The Setup file is not in this folder** (about 300 MB, and `Installer\` is not in git). It is a release asset
  in the public repository `over9kay/the-table-setup`; the page links to it.
- **A new Setup:** publish a release there (tag `v<version>`, the Setup file attached), then in `site\index.html`
  find the comment `SETUP:` and change the version and the address in the line below it, change the version in the
  footer, merge to `main`, and add a dated note under What's new on the start page (`liquidbrain-start`).
  GitHub writes the file's spaces as dots: `The Table Setup 2.2.0.exe` becomes `The.Table.Setup.2.2.0.exe`.
- **Not listed in search engines** on purpose (`noindex`).
- The install steps follow `Playing at a friend's place.md`; keep the two in step.
