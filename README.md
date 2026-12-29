<div align="center">
  <img src=".github/assets/umai-readme-banner.svg" alt="Umai" width="640" />
</div>

<div align="center">

**A personal recipe-keeping web app - store recipes with ingredients and step-by-step instructions, scale portions up or down, and browse a clean, mobile-friendly recipe list from your phone. Self-hosted, runs on your own server via Docker.**

Built as a learning project to pick up React and Next.js.

</div>

![Recipe overview](.github/assets/screenshots/homepage.jpg)

## Features

- Add, edit, and delete recipes with photos, prep time, tags, and step-by-step instructions
- **Portion scaling** - ingredient amounts (also ranges like "10–12 ks" and amounts inside the steps) recalculate live for any serving count, with spoon and cup amounts converted to grams and millilitres
- **AI import** with Claude from a link, pasted text, or up to 8 photos; an existing recipe can be improved by AI with a reviewable diff
- **Share to Umai** - an iOS Shortcut sends a web page or a YouTube, TikTok, Instagram, or Facebook video to the app, which imports it in the background and reports back by push
- **Cook mode** - one step at a time with swipe, the ingredients for each step, and tap-to-start timers that keep running outside cook mode and notify by push
- Search by name or ingredient, tag and favorite filters, a sort per device, recently cooked recipes, and "Náhodný recept" for a random pick
- Shopping list built from recipes at the chosen portions, merging the same ingredients
- Share a recipe as text, or print it on A4 (as a PDF from the iPhone home screen app)
- Notes for next time after cooking, and the source link of imported recipes
- Device pairing with one-time codes instead of accounts, and a JSON backup of all recipes
- Photo upload or search (via the [Pexels](https://www.pexels.com/api/) API), shrunk and stored locally
- Installable as a PWA, mobile-first UI usable one-handed while cooking

## Tech stack

- [Next.js 16](https://nextjs.org/) (App Router) + [React 19](https://react.dev/)
- TypeScript
- [Tailwind CSS v4](https://tailwindcss.com/) + [Radix UI](https://www.radix-ui.com/) primitives, scaffolded via [shadcn/ui](https://ui.shadcn.com/)
- SQLite via [Drizzle ORM](https://orm.drizzle.team/)
- Docker for deployment

## Screenshots & demos

| Recipe list                                                    | Recipe detail                                                  | Cook mode                                              | Shopping list                                                  |
| -------------------------------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------ | -------------------------------------------------------------- |
| ![Recipe list](.github/assets/screenshots/homepage-mobile.png) | ![Recipe detail](.github/assets/screenshots/recipe-detail.png) | ![Cook mode](.github/assets/screenshots/cook-mode.png) | ![Shopping list](.github/assets/screenshots/shopping-list.png) |

| Portion scaling                                                         | Cook mode with timers                                       | AI import from text                                             |
| ----------------------------------------------------------------------- | ----------------------------------------------------------- | --------------------------------------------------------------- |
| ![Portion scaling demo](.github/assets/screenshots/portion-scaling.gif) | ![Cook mode demo](.github/assets/screenshots/cook-mode.gif) | ![AI import demo](.github/assets/screenshots/recipe-import.gif) |

**Portion scaling** recalculates the ingredients and the amounts inside the steps, and flashes what changed. **Cook mode** shows one step at a time with the ingredients it uses; times in the steps start a timer that keeps running outside cook mode. **AI import** turns a link, a pasted text or photos into a prefilled form to review before saving.

On desktop the detail keeps the ingredients beside the steps:

![Recipe detail on desktop](.github/assets/screenshots/recipe-detail-desktop.png)

## Getting started

### Prerequisites

- Node.js 22+
- An [Anthropic API key](https://console.anthropic.com/) (optional, needed for the AI import, the AI upgrade and Share to Umai)
- A [Pexels API key](https://www.pexels.com/api/) (optional, only needed for the photo-search feature)
- VAPID keys for push notifications (optional): generate them once with `npx web-push generate-vapid-keys` and keep them, new keys break existing subscriptions

### Local development

```bash
npm install
cp .env.example .env.local   # add your API keys and VAPID keys
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The dev server uses a local SQLite file (`umai.db`) created automatically on first run. Every browser has to be paired first: create a code with `npm run pairing-code -- --admin` and enter it on `/pair`.

### Running with Docker

```bash
cp .env.example .env  # add your API keys, VAPID keys and CLOUDFLARE_TUNNEL_TOKEN
docker compose up -d --build
```

This builds the production image and starts the app on port `3333` (see `docker-compose.yml`), persisting the database and uploaded images in `./data` and `./uploads`.

The `transcribe` service turns the speech of shared videos into text. It does not download its model by itself, so after the first start run this once (about 1.5 GB, cached in `./whisper-models`):

```bash
docker compose exec transcribe curl -X POST http://localhost:8000/v1/models/deepdml/faster-whisper-large-v3-turbo-ct2
```

## Project structure

```
app/            Next.js App Router pages and API routes
components/     React components by feature: recipes/, devices/, settings/, shopping/, timers/, layout/ (navigation), brand/ (logo chopsticks), ui/ (shadcn primitives)
hooks/          Shared React hooks
lib/            Server actions (lib/actions/), auth, import, share, push, backup and other logic, with tests next to the code
db/             Drizzle schema and database client
drizzle/        Generated SQL migrations
assets/         Fonts for the recipe PDF
scripts/        Pairing codes, dev seed data, photo shrinking
e2e/            Playwright tests and fake external tools
```

## Deployment

`.github/workflows/deploy.yml` redeploys the app to my home server (NAS) via a self-hosted GitHub Actions runner on every push to `main` - it runs CI first, then checks out the tested commit and rebuilds with `docker compose`. It can also be started manually from the Actions tab.

### Public access

A `cloudflared` container in `docker-compose.yml` connects the app to a Cloudflare Tunnel, so it is reachable over HTTPS from outside the home network without opening a port on the router. There is no Cloudflare Access in front of it: the app's device pairing is the gate.

One-time setup:

1. Cloudflare dashboard -> Zero Trust -> Networks -> Tunnels -> Create a tunnel (type Cloudflared), name it `umai`.
2. Copy the token from the install command (the long string after `--token`) into `CLOUDFLARE_TUNNEL_TOKEN` in `.env` on the NAS. `docker compose` refuses to start without it.
3. Add a public hostname: your subdomain -> service `HTTP`, URL `umai:3000` (the compose service name, not `localhost`).
4. Redeploy, open `https://<your hostname>/pair` on the phone and pair it with a code from `docker compose exec umai node scripts/create-pairing-code.mjs --admin` (the first device has to be an admin to pair the others from settings).

## License

MIT - see [LICENSE](LICENSE).
