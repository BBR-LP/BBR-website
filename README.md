# BBR-website

The four Boat Bike Run sites in one repo, built from one shared template (decisions 007 and 009 in
`BBR-LP/BBR-engagement`).

```
apps/bike          bikelakeplacid.com
apps/run           lakeplacidmarathon.com
apps/boat          mlboatrental.com
apps/mothers-day   mothersdayrunlp.com   (live, Vercel project mothers-day)
packages/ui        shared components (the template)
```

Next.js, pnpm workspaces. `apps/boat` and `apps/bike` are on the shared page template; the others are
placeholder pages for now.

## Local

```bash
pnpm install
pnpm dev:mothers-day   # or dev:bike, dev:run, dev:boat
pnpm build             # builds all four
```

## Vercel

One Vercel project per site, all in the **BikeBoatRun** team, all importing this repo. The only
per-project difference is **Root Directory**, set to that site's `apps/<name>` folder. Vercel
detects Next.js and pnpm on its own; leave build settings at their defaults.

## Public repo

This repo is public so that commits deploy without paid Vercel seats (decision 014 in
`BBR-engagement`). Never commit secrets: keys and passwords go in each Vercel project's
environment variables. Commit with a GitHub no-reply email address.

## Editing screen (Keystatic)

Each site gets an editing screen at `/keystatic`, in GitHub mode: saves are commits to this repo,
made by whoever signs in (they need write access). Proven on `apps/mothers-day` (2026-10-16).

- **GitHub App:** `BBR-LP Keystatic`, owned by the `BBR-LP` organization, installed on this repo
  only. One app serves all four sites; each live address is added as a redirect URI
  (`https://<domain>/api/keystatic/github/oauth/callback`) in the app's settings.
- **Four environment variables per Vercel project** (never in the repo; values in the shared
  Proton Pass item "BBR Keystatic GitHub App"): `KEYSTATIC_GITHUB_CLIENT_ID`,
  `KEYSTATIC_GITHUB_CLIENT_SECRET`, `KEYSTATIC_SECRET`, `NEXT_PUBLIC_KEYSTATIC_GITHUB_APP_SLUG`.
  The same four go in a local, gitignored `.env` in the app folder for local work.
- **Shared editing settings** (`packages/ui/src/cms`): the notice, season, questions, phone and story
  settings are defined once and used by Boat and Bike; each app adds its own hours and prices or rates.
- **Boat's and Bike's editing screens** (`apps/boat`, `apps/bike`) group what the owners change: a notice across the top
  of the page, season, daily hours, prices, questions, phone number, and the story. Season, hours
  and prices are each said once; the hours box, the season question, the booking band and the
  search details follow from them. Title, main heading, search description, booking link, photos,
  address and email are locked in code. To try it without GitHub, run `next dev` with
  `NEXT_PUBLIC_KEYSTATIC_STORAGE=local` (edits write to the content folder; nothing is committed).
- **Name and logo in the editing screen:** each app's `ui.brand` is `keystaticBrand(slug)` from
  `@bbr/ui/cms`, which reads the site registry (name, and a small `mark`: Bike's badge, Boat's symbol
  on blue; a site without a mark gets its first letter on its brand color).
- **Staff login:** every template page's footer has a small "Staff login" link to `/edit`, so
  nobody needs a bookmark. It is `nofollow` and marked `data-untracked` (keep it out of click
  tracking), and each app has a `robots.ts` (`editorRobots` from `@bbr/ui`) that tells crawlers to
  skip `/keystatic`, `/edit` and their APIs; the editing screen and `/edit` are also `noindex`.
- **Sign-in by emailed link** (`packages/ui/src/signin`, `bre/shared/cms-journal/007`): `/edit` asks for an
  email and sends a link (Resend), the same way the photo review page works. The link signs the person in for
  30 days and hands the editing screen the shared `bbr-cms` account's GitHub token, so nobody types a GitHub
  password. Keystatic's own sign-in, refresh and log-out routes are wrapped (`withEmailSignIn`). It stays off
  until `CMS_GITHUB_TOKEN` is set; then these go in each Vercel project too (Proton Pass item "BBR editing sign-in"):
  `CMS_GITHUB_TOKEN` (fine-grained token of `bbr-cms`, resource owner `BBR-LP`, only `BBR-website`, Contents read
  and write; renew before it expires), `CMS_ALLOWED_EMAILS` (comma-separated; removing one locks that person out
  at once), `CMS_RESEND_API_KEY`, `CMS_MAIL_FROM`. The link and session are sealed with `KEYSTATIC_SECRET`.
  turph can still sign in with his own GitHub account at `/api/keystatic/github/login?github=1`.
  Test: build an app, then `node packages/ui/tools/test-cms-signin.mjs <app>` from the repo root.
- **Per app:** `keystatic.config.ts` (with `pathPrefix: "apps/<site>"`), `app/keystatic/*`,
  `app/api/keystatic/[...params]/route.ts`, and a `content/` folder.

## The photo review page (`apps/review`)

A private page for Kristen to choose photos (Use, Keep off, Not sure) with every choice logged. It is **not
public and not deployed**, and it serves nothing until one of two modes is configured:

- **`REVIEW_MODE=local`** with `REVIEW_DATA_DIR=<folder>` (made by `photo-tools review-prep`; never in git):
  no sign-in, for trying it on one machine.
- **`REVIEW_MODE=github`**: **sign in with GitHub** (the GitHub App "BBR-LP Photo Review"), and the page reads
  its batches and writes every choice to the **private repo `BBR-LP/BBR-photo-data`** with the signed-in
  person's own token, so each choice is a commit under their name. Settings in `.env.example`.

How sign-in works: the person goes to GitHub and comes back with a one-time code; the server swaps it for the
person's token, checks that the token can **write to the data repo** (a person who cannot is turned away), and
keeps it in an **encrypted, HttpOnly cookie** (8 hours; no database). Saves must come from the page's own
address. Choices queue in the server and retry if two people save at once.

Live at https://bbr-photo-review.vercel.app (Vercel project `bbr-photo-review`, Root Directory `apps/review`; the
variables from `.env.example` are set for Production only, with a session secret different from any local one).

Pictures: the hosted page asks the business Dropbox for one small JPEG at a time (`get_thumbnail_v2`, read-only
Dropbox app, long-lived refresh token swapped for a short-lived access token), so no copies are stored. Each photo's
Dropbox path comes from the batch (photo-tools `sort --dropbox-root /Photography`), never from the browser's
request. Set `REVIEW_DROPBOX_APP_KEY`, `_APP_SECRET`, `_REFRESH_TOKEN` (the last from
`node --env-file=.env apps/review/tools/dropbox-token.mjs`); without them the page shows "Photo not connected yet".

Test without the real services: `node apps/review/tools/mock-github.mjs --batch <sorted.json>` stands in for GitHub
(sign-in, a person without access, an expired sign-in, a save collision) and `node apps/review/tools/mock-dropbox.mjs
--batch <sorted.json> --thumbs <review-data/thumbs>` for Dropbox (expired token, missing file). Plan and the steps
still to build (publish, the Vercel project): `bre/shared/photo-journal/001-workflow-plan.md`, Part 5.

## The shared page template

`packages/ui/src/template` is the page every site uses: header, hero, booking section, photo carousel,
story, prices and hours, location, Good to know, sister-site cards, footer, plus the search markup
(title, description, business or race details). Styling is Tailwind; each app's `globals.css` has an
`@source` line so it scans the package.

- **`registry.ts`** is the one list of the four sites: name, live address, logo, brand tokens and
  search description. A site's description is also the text on its card on the other sites.
- **Visit counts:** every site's root layout renders `<SiteAnalytics />` (`src/SiteAnalytics.tsx`), Vercel's
  cookieless Web Analytics. The staff screens (`/edit`, `/keystatic`) are not counted. Button clicks are counted
  too: spread `tracked(event, detail)` (`src/template/track.ts`) on a link. Web Analytics also has to be
  switched on in each Vercel project, or the script is a 404.
- **`brands/*.json`** are copies of `bre/{site}/assets/brand-tokens.json` (the source of truth).
- **Each app** supplies only its own content (`apps/boat/boat-content.ts`), its photos in `public/`,
  its fonts in `app/layout.tsx`, and `app/page.tsx`. Apps are hidden from search engines
  (`indexable: false`) until go-live; the old sites stay the public ones until a domain is moved.
  Live and indexable: Boat and the 10K.

