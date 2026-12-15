# Nakhlati platform prototype — website version

An interactive, offline prototype of the platform described in [`../PLATFORM.md`](../PLATFORM.md), built as a
**responsive website** rather than a phone app: wide layouts on a desktop, a bottom tab bar on a phone, and every
page has its own address, so the NFC token, alerts and WhatsApp messages can link straight to it.

| Address | Page |
| --- | --- |
| `#/` | Home: what is ripe right now, the farms, how it works, latest posts |
| `#/t/oasis` | The page a visitor's phone opens from the farm's NFC token at Liwa Festival |
| `#/farms` | Search across all farms (“Where can I get Barhi right now?”) |
| `#/farm/oasis` (`/posts`, `/reviews`) | Farm page: banner, tabs, adopt a palm, sidebar with varieties + ripeness alerts, trust |
| `#/film` | **The demo film**: one year of one farm and one buyer, both sides at once, played like a video |
| `#/palm/oasis` | The buyer's adopted palm: its stage, the farmer's notes about it, and how to collect the harvest |
| `#/feed` | Posts from followed farms, with a sidebar of farms, ripe varieties and alerts |
| `#/messages/<id>` | Two-pane chat with the farmer: text, voice with live translation, order requests |
| `#/orders` | Orders and reviews |
| `#/studio` | **Farm Studio**, the farmer's page: composer, Majlis Live, ripeness board, posts |
| `#/coop` | Co-op dashboard |

The **Demo** button opens a side console with what is not part of the website: the farmer's **WhatsApp**
(simulated), the **Nakhlati server log**, the walkthrough, `+24 h` and `Reset`. The avatar menu switches the
demo buyer: Anna (English), Omar (Egyptian Arabic) and Ravi (Hindi).

## The demo film (`#/film`)

Every visit and every reload of the site starts with a full-screen offer to **Play the demo**; one click opens
the film, the other goes to the site. The film is also under **Demo film** in the header.

It runs about two minutes. Salem's WhatsApp is on the left, Anna's phone on the right, and between them what
Nakhlati does with each message. It follows the brief's year in Al Dhafra and shows every part of the platform:

| Chapter | Scenes |
| --- | --- |
| December · Liwa Festival | the token opens the farm page and follows the farm |
| Between visits | voice command → offer post for every follower · voice command → Majlis Live with translated captions · adopt a palm, approved with one tap |
| July · Harvest | the voice note read by the assistant (variety, stage, quantity, timing) · the update in three languages, the palm turns ripe · the assistant answers “what’s ready” · pickup or delivery · a question only Salem can answer, answered with “tell Anna …” |
| All year | an order confirmed with one tap and a verified review · the co-op overview · the list of voice commands |

It is drawn live from a clock, not recorded: **Space** play/pause, **← →** scenes, **R** restart, **F** full
screen, **Esc** back to the site. The controls hide while it plays. The 1600 × 900 stage scales to any screen,
so a screen recording of it in full screen gives a video file. The words and timings are in
`src/film/script.ts`; the farm, the voice notes, the commands and their extraction come from the platform's
own seed data, phrasebook and extractor.

## Voice commands on WhatsApp

Everything Salem can do on the farm page can be said in a voice note. The assistant reads the Emirati Arabic,
decides what it is and who needs it (`detectCommand` in `src/data/extract.ts`, handled in `farmerSend`):

| Said | Done |
| --- | --- |
| «البرحي رطب هالأسبوع وايد» | harvest update: status, palms and alerts change, every follower is told in their language |
| «نزّل عرض: الخلاص بعشرين درهم للكيلو لين الخميس» | offer post on the farm page, followers notified |
| «قول للمتابعين: …» | news post, followers notified |
| «افتح بث من المزرعة» | Majlis Live: the bot sends a start button, captions are translated per viewer |
| «ثبّت آخر منشور» | the latest post is pinned |
| «قول لآنا: …» / «رد على عمر: …» | the rest goes only to that buyer, translated |
| anything else | a reply to the open question, or the farm diary |

In the demo console, 🎤 → **Voice commands** sends each of them. In the full product an LLM classifies the
intent; the rules cover the short forms used in the demo.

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
- **Adopt a palm**: a buyer picks a variety and asks the farmer for one palm. The request reaches the farmer's
  WhatsApp with two buttons; when he says yes the palm gets a number (other farms approve at once in the demo).
  The palm follows the farmer's updates and the Studio ripeness board through kimri, khalal, rutab and tamr, and
  the buyer is told at each step. 5 kg of its dates are kept for the buyer: when it is rutab or tamr, a box with
  the palm's number appears at its foot and the buyer chooses pickup at the farm, at the Liwa Festival booth or
  delivery; the farmer is told on WhatsApp. **Play the season** on the palm page previews every stage.
  The palm is an animated SVG drawing (no 3D).

## Design

The look is taken from Al Sadu, the Emirati Bedouin weaving: madder red for actions, near-black, saffron for ripe
dates and indigo for information, on an undyed-wool background. Headings use Fraunces, the interface Inter, Arabic
Noto Naskh. The one ornament is the Sadu sawtooth band under the header, above the footer and under the farm banner.
Tokens are at the top of `src/index.css`; `src/site/theme.css` holds the type and the band.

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
- `src/site/theme.css`, `src/site/palm.css` — the Al Sadu look; the palm's styles
- `src/components/FarmPosts.tsx` — posts, comments, ripeness journey, live viewer
- `src/components/AdoptPalm.tsx` — adopt a palm: invitation, the buyer's palm card, the animated palm drawing
- `src/site/PalmPage.tsx` — the palm's own page and the harvest pickup choice
- `src/film/` — the demo film: `script.ts` (scenes, captions, timings), `Film.tsx`, `film.css`
- `src/site/DemoGate.tsx` — the full-screen “Play the demo” offer on every visit
- `src/data/palm.ts` — a palm's stage, read from the farmer's updates and the ripeness board
- `src/components/FarmStudio.tsx` — farmer's Studio: composer, ripeness board, Majlis Live
- `src/components/Interpreter.tsx` — the record → transcript → translation sheet
- `src/components/FarmerWhatsApp.tsx` — farmer's WhatsApp
- `src/components/ServerPanel.tsx` — server log and co-op dashboard
