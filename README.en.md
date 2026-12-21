<p align="center">
  <img src="docs/imagens/faixa.webp" alt="Wolf Press — the open-source content management system for editorial websites" width="100%">
</p>

<p align="center">
  <a href="README.md">Português</a> · <b>English</b> · <a href="README.it.md">Italiano</a> · <a href="README.es.md">Español</a>
</p>

<p align="center">
  <a href="LICENSE"><img alt="License GPL-3.0" src="https://img.shields.io/badge/license-GPL--3.0-c4d428?style=flat-square&labelColor=3b3327"></a>
  <img alt="Runs on Cloudflare" src="https://img.shields.io/badge/runs%20on-Cloudflare-418e8e?style=flat-square&labelColor=3b3327">
  <img alt="Also on Node.js" src="https://img.shields.io/badge/also%20on-Node.js-5a4e3c?style=flat-square&labelColor=3b3327">
</p>

<p align="center">
  <b>Write in one language. Wolf Press does the rest:</b><br>
  it publishes, translates, optimizes for Google and keeps the site fast all over the world.
</p>

---

## What it is

**Wolf Press** is a system to build and run content websites (blogs, magazines, portals, sites for teachers, researchers and firms), with a dashboard that feels like WordPress, but light, secure and modern.

- 🐺 **A complete, familiar dashboard** — side menu, list screens with filters and bulk actions, an editor with side boxes, help on every screen.
- 🌍 **Four languages with no effort** — you write in Portuguese; AI translates into English, Italian and Spanish, checking that links and images stay the same.
- 🔎 **Made for Google** — title, description and image per page, an SEO score while you write, sitemap, structured data and language-specific addresses.
- 🎨 **Your way** — colors, fonts, logo, emblem, tab icon, mascot and footer credit change from the dashboard, with live preview and contrast warnings.
- ⚡ **Fast and secure** — the site runs on Cloudflare's network, with Content Security Policy, secure sessions and a score of 100 in accessibility, best practices and SEO.

## Getting started

There are three ways to have a Wolf Press site, all with the `/instalar` setup wizard on first visit and one-click updates from the dashboard afterwards:

- **Cloudflare, no terminal:** the [Deploy to Cloudflare](#a-new-site-on-cloudflare) button.
- **Cloudflare, from the terminal:** `pnpm instalar "Site name"` (same section).
- **Regular hosting with Node.js** (such as cPanel): [see below](#regular-hosting-with-nodejs-cpanel).

A new site starts empty and neutral; to see the system working, load the demo content from the dashboard.

### On your computer (to try it or develop)

You need [Node.js](https://nodejs.org) 22.13 or newer and [pnpm](https://pnpm.io).

```bash
git clone https://github.com/raulelgreco/wolf-press.git
cd wolf-press
pnpm install
echo "KEK=$(openssl rand -base64 32)" >> .dev.vars              # master key that protects the AI keys
echo "CODIGO_INSTALACAO=$(openssl rand -hex 8)" >> .dev.vars    # code asked by the setup wizard
pnpm db:migrate                                                # creates the local database
pnpm preview                                                   # opens at http://localhost:8787
```

Open `http://localhost:8787`: it takes you to the `/instalar` wizard. Use the code in `.dev.vars` (outside git) and create the administrator.

### Automatic translation

In the dashboard, under **Settings → AI and translation**, add an AI key (Anthropic, OpenAI, Gemini, Groq, NVIDIA or Z.ai). Every time a post is saved, translations are redone in the background; whatever fails is retried every 10 minutes.

### Demo content

On a new site, open **Tools → Demo content** in the dashboard. One click loads the "Wolf Press Demo" site: nine posts with categories, news, portfolio, shop, FAQ, about and contact, with menus and images of its own (made for the project, free to use). It only loads on an **empty** site, so it never mixes with your content.

### A site's own pieces (extensions)

Whatever belongs to one site only (a drawn mascot, a page's artwork, custom section names) lives in `extensoes/<name>/`, outside the core. An extension can bring its own page designs, item pages and home page; its own page types go in `extensoes/tipos.ts`. Updates replace the core and keep the `extensoes/` folder.

## A new site on Cloudflare

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/raulelgreco/wolf-press)

**The easiest way, no terminal:** click the button above, sign in to Cloudflare (and GitHub) and pick the site's name. It creates a copy of Wolf Press on your GitHub, the database, the image storage and automatic publishing. For the secrets, type:

- **KEK:** a long random phrase (32 characters or more); you don't need to remember it.
- **CODIGO_INSTALACAO:** a code you make up and keep until setup is finished.

When it's done, open the site's address, go to `/instalar`, type the code and follow the five steps.

**From the terminal:**

1. Copy Wolf Press into a folder just for the site: `git clone https://github.com/raulelgreco/wolf-press.git my-site && cd my-site && pnpm install`.
2. Sign in to Cloudflare: `npx wrangler login`.
3. Run `pnpm instalar "Site name"` (with your own domain: `--dominio https://yoursite.com`; to only see the steps: `--simular`). It asks for confirmation, creates the database and image storage, publishes the site and stores the secrets.
4. At the end it shows the address and a **setup code**. Open `address/instalar`, type the code and follow the steps.

**Updates on Cloudflare:** in **Tools → Updates**, connect the site's GitHub copy once (with a fine-grained key limited to that repository, Contents: read and write). From then on, **Update now** writes the new signed version to the copy, without touching the site's own files, and Cloudflare publishes it. **Go back** undoes the last update.

## Regular hosting with Node.js (cPanel)

Wolf Press also runs on any hosting with **Node.js 22.13 or newer** (the database is the SQLite built into Node).

1. Download `wolf-press-X.Y.Z-node.zip` from the [releases page](https://github.com/raulelgreco/wolf-press/releases) and unzip it on the server (you get `servidor.js`, `versoes/` and the rest).
2. In cPanel, under **Setup Node.js App**: version 22.13 or newer, startup file **`servidor.js`**.
3. Environment variables: `SITE_URL` (e.g. `https://yoursite.com`) and, for email notices, `SMTP_HOST` and `SMTP_USER`.
4. Start the app. On first start it creates the `dados/` folder with the database, images, `segredos.json` (mode 600) and `CODIGO-DE-INSTALACAO.txt`.
5. Open the site's address: it takes you to the `/instalar` wizard. Use the code from `CODIGO-DE-INSTALACAO.txt`.
6. **Updating:** in the dashboard, Tools → Updates → **Update now**. The system checks the signature, backs up the database in `dados/copias/`, installs the new version in `versoes/` and restarts; if it doesn't start, it goes back to the previous one by itself.

## Themes

Under **Appearance → Themes**. A theme changes only **colors, fonts and background image**; it never carries code or CSS. Three ready-made themes, preview before activating, one-click return to the previous look, export/import as `.zip`, colors and fonts imported from WordPress block themes, and more than 1,900 Google fonts copied to the site itself (visitors never load anything from Google).

## Roadmap

- [x] WordPress-style dashboard in 4 languages; typed pages, menus, themes, demo content and extensions
- [x] Installation on Node.js hosting, setup wizard and Deploy to Cloudflare button
- [x] Signed versions and updates from the dashboard, with backup and automatic rollback
- [ ] Full WordPress theme converter (page templates and parts)
- [ ] User roles, comments, backups and more

## How it's built

**Front end:** React Router and Tailwind CSS · **Server:** Hono · **Data:** Cloudflare D1 and R2, or SQLite and a folder on Node.js · **Tests:** Vitest on Cloudflare's runtime and on Node.js.

## Contributing

Ideas, bug reports and improvements are welcome: open an issue or a pull request. Database changes must only **add** (tables and columns), so updates never delete anyone's content. Every new dashboard text must exist in the four languages (`app/admin/textos.ts`).

## License

Wolf Press is free software under the [GNU General Public License v3.0](LICENSE).

---

<p align="center">
  <img src="public/wolf-press-192.webp" alt="" width="72"><br>
  Created by <b>Raul Greco Júnior</b>
</p>
