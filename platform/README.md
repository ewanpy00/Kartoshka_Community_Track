# Nakhlati: the website

Live: https://web-production-f5ce6963.up.railway.app · the project overview is in [`../README.md`](../README.md).

An interactive, offline-capable version of the platform first sketched in [`../PLATFORM.md`](../PLATFORM.md), kept deliberately simpler, as a
**responsive website** rather than a phone app: wide layouts on a desktop, a bottom tab bar on a phone, and every
page has its own address, so the NFC token, alerts and WhatsApp messages can link straight to it.

| Address | Page |
| --- | --- |
| `#/` | **Farms I follow**: latest updates from followed families, farm filters, and suggestions below the feed |
| `#/farms` | **Explore**: search by family, farm, location or date variety; filter available harvests or followed farms |
| `#/farm/oasis` | The family page. Its banner with the farm's name carries **Follow**, **Adopt a palm** and **Walk the farm in 3D**; below it come adopt a palm, the latest update, the family's harvest, the grove invitation, the story and earlier updates |
| `#/t/oasis` | Direct QR/NFC landing on the family page; following is an explicit choice |
| `#/palm/oasis` | **Your palm**: the palm the farmer gave you, its stage from the farm's own updates, and how to collect its dates |
| `#/film` | **The demo film**: one year of one farm and one buyer, both sides at once, played like a video |
| `#/studio` | Farmer demo tools |
| `#/coop` | Co-op demo tools |

The buyer navigation has two destinations: **Farms I follow** and **Explore**. A shared harvest card opens the same detail view from every buyer page. “See in the farm” opens the illustrated 3D grove with that variety selected; the selected palm uses the same card. Back to page or Escape closes the tour. The 3D bundle loads only on demand, and failure leaves the update interface accessible. The scene illustrates a grove and does not claim to map actual farm trees.

Legacy feed, message and order links return to Farms I follow. Existing farm subsection URLs open the continuous farm page; `/3d` scrolls to its illustrated-grove section. Orders, reviews and live broadcasts are not part of the main buyer journey. **Adopt a palm** is the first section of the family page, and its button sits on the banner: it opens the buyer's palm once approved, otherwise scrolls to the section. The buyer picks a variety and asks the farmer; the request reaches the farmer's WhatsApp in Arabic with two buttons. Once it is a yes, the palm gets its number (#46 on a farm of 240 palms), follows the variety's stage from the farmer's own updates, and shows a box of the buyer's 5 kg when the dates are ripe. The buyer then picks pickup at the farm, at the festival booth or delivery, and the farmer is told on WhatsApp. In the 3D grove the palm wears a gold ring. Farms I follow keeps a shortcut to it.

The **Demo** button or footer link opens the closed-by-default side console with the simulated farmer’s WhatsApp, server log, walkthrough, `+24 h` and `Reset`. The profile menu switches demo readers: Anna (English), Omar (Egyptian Arabic) and Ravi (Hindi). Following choices persist locally for each demo reader.

**Data boundary:** buyer cards currently use the browser prototype store and illustrative families. The separate real WhatsApp backend saves audio, extraction and review revisions on disk. Those private records are not automatically published into this frontend. A future buyer API must project approved records only, map real farm identities, and supply translated product/variety labels and updates. Do not expose inbox records or original Base64 audio through a public listing endpoint.

## The demo film (`#/film`)

Every visit and every reload of the site starts with a full-screen offer to **Play the demo**; one click opens
the film, the other goes to the site. The film is also under **Demo film** in the header.

It runs about two minutes, one idea at a time, with a short caption for each. Salem's WhatsApp is on the
left, Anna's phone on the right, and between them what Nakhlati does with each message:

| Chapter | Scenes |
| --- | --- |
| December · Liwa Festival | the token opens the family page; Anna follows it |
| Between visits | Salem's voice note becomes a post for every follower · Anna adopts a palm, approved with one tap |
| July · Harvest | Salem's harvest voice note, and what the assistant hears in it · the update in three languages, the palm turns ripe · pickup or delivery |
| By voice | what Salem can say and what each does on the farm page |

It has sound. A narrator (generated through OpenRouter, using Kore) speaks every caption and introduces the film, the
"not another marketplace" card and the ending; the recordings are in `public/audio/narration`, listed with
their text and length in `src/film/narration.json`. Salem's two voice notes are his recorded Emirati narrations
of the same seeded updates the site plays (`h4`, `h6`), heard while he holds the mic; the narrator never talks
over him. Taps, messages and notifications have short effects synthesised in the browser
(`src/film/sound.ts`). All of it, voices included, plays through one Web Audio context unlocked by the Play click, because browsers such as Brave and Safari block `<audio>` started later by the film's clock. **M** mutes. If a caption changes, its narration has to be generated again.

The 3D grove is part of the site (“See in the farm”, “Explore the illustrated farm”) but not of the film.

It is drawn live from a clock, not recorded: **Space** play/pause, **← →** scenes, **M** sound, **R** restart, **F** full
screen, **Esc** back to the site. The controls hide while it plays. The 1600 × 900 stage scales to any screen,
so a screen recording of it in full screen gives a video file. The words and timings are in
`src/film/script.ts`; the farm, the voice notes, the commands and their extraction come from the platform's
own seed data, phrasebook and extractor.

## Voice commands on WhatsApp

The farmer runs the family page by voice. The assistant reads the Emirati Arabic and decides what it is and who
needs it (`detectCommand` and `extractSummary` in `src/data/extract.ts`, handled in `farmerSend`):

| Said | Done |
| --- | --- |
| «البرحي رطب هالأسبوع وايد» | harvest update: “Reported available”, palms and alerts change, every follower told in their language |
| «الخلاص بدا يرطب، بعد أسبوعين بيكون وايد» | “Coming up” on the family page |
| «البرحي خلص هالموسم» | sold out |
| «قول للمتابعين: …» | a note from the family in every follower's feed |
| ✅ on a palm request | the buyer gets their palm |
| anything else | a reply to an open question, or the farm diary |

The store also understands «نزّل عرض: …» (offer), «افتح بث» (Majlis Live), «ثبّت آخر منشور» (pin) and
«قول لآنا: …» (a reply to one buyer). They are kept for Farm Studio and later, but are not in the buyer journey
or the film. In the demo console, 🎤 → **Voice commands** sends the follower note. In the full product an LLM
classifies the intent; the rules cover the short forms used in the demo.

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

## Deploy

The live demo is the static build on Railway (project `nakhlati`, service `web`). From `platform/`, with the Railway CLI logged in:

```bash
railway up -s web --ci
```

Railway builds with `npm run build` and serves `dist/`. The deployed site is the offline build: no Claude translation and no WhatsApp webhook, which need a server with credentials.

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
- `src/film/` — the demo film: `script.ts` (scenes, captions, timings), `Film.tsx`, `film.css`, `sound.ts` (effects and voices), `narration.json` (the narrator's lines)
- `src/components/Farm3D.tsx`, `src/components/grove/` — the illustrated 3D grove, loaded on demand
- `src/site/DemoGate.tsx` — the full-screen “Play the demo” offer on every visit
- `src/data/palm.ts` — a palm's stage, read from the farmer's updates and the ripeness board
- `src/components/FarmStudio.tsx` — farmer's Studio: composer, ripeness board, Majlis Live
- `src/components/Interpreter.tsx` — the record → transcript → translation sheet
- `src/components/FarmerWhatsApp.tsx` — farmer's WhatsApp
- `src/components/ServerPanel.tsx` — server log and co-op dashboard

## Generated update audio

Six selected sample updates have one narration each in local Emirati Arabic: the festival welcome, pollination, Khenaizi ripening, Barhi availability, Khalas ripening and Saturday visiting hours. `config/update-audio.json` controls which updates have audio; the other updates remain text-only. The voice profile uses `Algenib`, a male gravelly voice, directed as a warm elderly Emirati man from Al Dhafra speaking naturally and slowly. Only the exact original Emirati text is read. Translated text remains available for readers, but the audio stays Emirati Arabic in every language view.

Clips are generated through the configured OpenRouter speech model, compressed to MP3 under `public/audio/updates/`, and indexed in `src/data/update-audio.json`. The same player is used on feed cards, family pages, harvest details and the 3D harvest panel. These are labelled AI narration, not recordings of the real farmer. The previous multilingual recordings were removed.

The player supports play/pause, seeking, actual elapsed time and a playback error state. Starting another recording pauses the previous one. Edited original text never reuses a stale clip. Updates without a selected recording remain text-only. Private WhatsApp recordings are not part of this public demo collection.

To generate missing or changed clips using `.env.local`, with Node 24, `ffmpeg` and `ffprobe` installed:

```sh
npm run audio:updates
# Regenerate every clip even when its text/settings match:
npm run audio:updates -- --force
```

`OPENROUTER_UPDATE_TTS_VOICE=Algenib` configures this update-specific voice separately from the generic language workflow. This makes paid OpenRouter calls. Generation resumes from completed files and saves the manifest after each clip. Model, voice, dialect, accent and age/delivery direction are included in the cache signature. Unused generated MP3 files are removed after a successful batch. The API key stays server-side. Generated files are included in the static production build.
