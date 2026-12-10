# Marginalia

Flashcards made from the sentences you read. Read a sentence aloud from a book,
and Marginalia translates it into Russian, highlights the words you probably
don't know, and saves it as a spaced-repetition card. Later you see the sentence
with those words highlighted and recall what they mean in that context.

iPhone and iPad app (runs on Apple Silicon Macs as an iPad app), written in
TypeScript end to end.

## How it works

1. **Add**: tap the microphone and read a sentence, or type a sentence or a
   single word. A single word gets an example sentence written around it.
2. **Mark**: the sentence comes back with a Russian translation and suggested
   highlights for your level. Tap any word to highlight it or to clear it.
   Words you clear are remembered as known and are not suggested again.
3. **Review**: cards come back on an SM-2 schedule (Again / Hard / Good / Easy,
   the same ladder Anki uses). The card shows the sentence with highlights;
   reveal the translation and the meaning of each highlighted word.

Cards live on the device first and sync to your account, so the phone and the
Mac share one deck and reviewing works offline.

## Layout

| Path | What |
| --- | --- |
| `apps/mobile` | Expo (React Native) app: screens in `src/app`, features in `src/features` |
| `apps/server` | Hono API: accounts, sync, and the Claude calls that translate and pick words |
| `packages/core` | Shared card model, scheduler, highlight logic and the HTTP contract (zod) |

## Run it locally

Requires Node 22+ and pnpm 10.

```sh
pnpm install
cp apps/server/.env.example apps/server/.env   # set ANTHROPIC_API_KEY
pnpm dev:server                                # http://localhost:8787, embedded database
pnpm --filter @marginalia/mobile web           # browser preview on http://localhost:8081
```

The server reads its environment from the process; load `.env` with your shell
or `node --env-file`. Without `DATABASE_URL` it stores data in an embedded
PGlite database under `apps/server/.data`. Without `ANTHROPIC_API_KEY` it
starts, but translating returns an error.

Dictation needs a native build (it does not run in Expo Go):

```sh
cd apps/mobile
npx expo run:ios
```

## Checks

```sh
pnpm test            # unit and API tests (vitest)
pnpm test:coverage
pnpm typecheck
pnpm lint
```

## Deploying the server

**Vercel** (what the hosted instance uses): the project's root directory is
`apps/server` and the framework preset is Hono; the build bundles `src/hosted.ts` into `index.mjs`, which exports the app.
Deploy from the repository root with `vercel deploy --prod`.

**Docker** (any host): build from the repository root. The container runs the
long-lived entry, `src/serve.ts`.

```sh
docker build -f apps/server/Dockerfile -t marginalia-server .
```

Either way production requires `DATABASE_URL` (PostgreSQL) and
`ANTHROPIC_API_KEY`. Set `INVITE_CODE` so strangers cannot register and spend
your API key, and `TRUST_PROXY=1` behind a proxy. See `apps/server/.env.example`.
On Vercel the rate limits are per function instance, not global.

## Shipping to TestFlight

```sh
cd apps/mobile
npx eas-cli@latest login
npx eas-cli@latest build --platform ios --profile production --auto-submit
```

The production build profile in `eas.json` sets `EXPO_PUBLIC_API_URL` to the hosted
server; change it there to use your own. The bundle identifier is `com.izhukau.marginalia` (change it in `app.json`).
On Apple Silicon Macs the same TestFlight build installs as an iPad app.

## License

MIT
