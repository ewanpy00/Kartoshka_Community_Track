# Nakhlati platform prototype — website version

An interactive, offline prototype of the platform described in [`../PLATFORM.md`](../PLATFORM.md), built as a
**responsive website** rather than a phone app: wide layouts on a desktop, a bottom tab bar on a phone, and every
page has its own address, so the NFC token, alerts and WhatsApp messages can link straight to it.

| Address | Page |
| --- | --- |
| `#/` | Home: what is ripe right now, the farms, how it works, latest posts |
| `#/t/oasis` | The page a visitor's phone opens from the farm's NFC token at Liwa Festival |
| `#/farms` | Search across all farms (“Where can I get Barhi right now?”) |
| `#/farm/oasis` (`/posts`, `/3d`, `/reviews`) | Farm page: banner, tabs, sidebar with varieties + ripeness alerts, adopt a palm, trust |
| `#/feed` | Posts from followed farms, with a sidebar of farms, ripe varieties and alerts |
| `#/messages/<id>` | Two-pane chat with the farmer: text, voice with live translation, order requests |
| `#/orders` | Orders and reviews |
| `#/studio` | **Farm Studio**, the farmer's page: composer, Majlis Live, ripeness board, posts |
| `#/coop` | Co-op dashboard |

The **Demo** button opens a side console with what is not part of the website: the farmer's **WhatsApp**
(simulated), the **Nakhlati server log**, the walkthrough, `+24 h` and `Reset`. The avatar menu switches the
demo buyer: Anna (English), Omar (Egyptian Arabic) and Ravi (Hindi).

## WhatsApp voice-note ingestion

Run `make ngrok` from the repository root to start the dedicated incoming-audio webhook and get its public callback URL. See the [WhatsApp setup guide](server/whatsapp/README.md) for Meta credentials, sender mapping, stored files and verification.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
```

Live translation by Claude needs Anthropic credentials for the dev server:

```bash
ant auth login     # or set ANTHROPIC_API_KEY (shell or .env.local)
```

Without them everything still works. The badge in the top bar says **offline phrasebook**: demo phrases are
translated and any other free text stays in the original. `npm run build` makes a static build in `dist/`,
which is always offline. State is kept in `localStorage`; **Reset demo** restores it.

## Speech & translation layer (`src/speech/`, `server/`)

```
mic ──► speech-to-text (Web Speech API, ar-AE · ar-EG · hi-IN · en-US, interim results)
          │ interim text ──► debounced live translation of the phrase being spoken
          └ final phrase ──► streamed translation ──► caption / message / post ──► 🔊 voice-over (browser TTS)
```

| File | Role |
| --- | --- |
| `speech/stt.ts` | Web Speech recognition with dialect locales; `simulateSpeech` replays a phrase word by word when there is no mic |
| `speech/translate.ts` | cache → phrasebook → Claude (`/api/translate`, streamed); shares concurrent identical requests |
| `speech/useInterpreter.ts` | the interpreter hook: STT + per-phrase translation as you speak |
| `speech/useAutoTranslate.ts` | translates stored free text (messages, posts, comments, forwarded questions) when it is first shown, saves the result |
| `speech/tts.ts` | reads translations aloud in the listener's language |
| `server/interpreter.ts` | Vite dev middleware: `POST /api/translate` → Claude `claude-opus-5-5`, low effort, streaming, date glossary in the system prompt; server-side fallbacks enabled (`fallbacks: "default"`) |

The API key never reaches the browser. In Chrome, Web Speech sends audio to Google for recognition; a
production build would put a server STT model behind the same `stt.ts` interface.

## Farm page and special features

- **Posts**: harvest, farm diary, news, offers and live replays, with filters and a pinned post. Photos,
  voice notes, reactions and comments; each reader reads every comment in their own language.
- **Ripeness journey** kimri → khalal → rutab → tamr for each variety. Voice updates fill it in and the
  farmer can tap it on the Studio board.
- **Majlis Live**: the farmer talks from the grove. Each viewer reads captions translated phrase by phrase
  into their language and can turn on a voice-over. The replay is saved as a post with the transcript.
- **Adopt a palm**: a buyer picks one palm and follows it through the season. 5 kg of its harvest is held for them,
  and it is marked with a gold ring and name tag in the 3D farm.

## What is real and what is simulated

| Part | In the prototype |
| --- | --- |
| Farmer's voice note | One real recording (`public/audio/elderly.wav`), others are simulated |
| Speech-to-text | Real (Web Speech API) when you press **Speak**; **Demo voice** replays a known phrase |
| Translation | Claude when credentials are set; otherwise the demo phrasebook (`src/data/phrases.ts`) |
| Extraction of variety · stage · quantity · timing | Rule-based (`src/data/extract.ts`); also works on Arabic typed into the farmer's chat |
| Buyer Q&A | Intent detection + answers built from the latest harvest summary |
| WhatsApp | Simulated UI; the server logic models the 24 h window, templates and reply routing |
| Data | Seed data in `src/data/seed.ts` |

## Where things live

- `src/store.ts` — all platform logic: one conversation, two channels
- `src/site/Site.tsx` — website shell: header, navigation, persona menu, demo console
- `src/site/router.ts` — hash routing kept in step with the buyer's state in the store
- `src/site/Buyer.tsx` — home, token landing, farms, farm page, feed, orders
- `src/site/Messages.tsx` — two-pane messages, chat, order dialog
- `src/site/site.css` — website layout and responsive styles
- `src/components/FarmPosts.tsx` — posts, comments, ripeness journey, adopt a palm, live viewer
- `src/components/FarmStudio.tsx` — farmer's Studio: composer, ripeness board, Majlis Live
- `src/components/Interpreter.tsx` — the record → transcript → translation sheet
- `src/components/FarmerWhatsApp.tsx` — farmer's WhatsApp
- `src/components/Farm3D.tsx` — the 3D farm (react-three-fiber)
- `src/components/ServerPanel.tsx` — server log and co-op dashboard
