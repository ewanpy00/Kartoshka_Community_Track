# Nakhlati platform prototype — website version

An interactive, offline prototype of the platform described in [`../PLATFORM.md`](../PLATFORM.md), built as a
**responsive website** rather than a phone app: wide layouts on a desktop, a bottom tab bar on a phone, and every
page has its own address, so the NFC token, alerts and WhatsApp messages can link straight to it.

| Address | Page |
| --- | --- |
| `#/` | **Farms I follow**: latest updates from followed families, farm filters, and suggestions below the feed |
| `#/farms` | **Explore**: search by family, farm, location or date variety; filter available harvests or followed farms |
| `#/farm/oasis` | A continuous family page: introduction, follow, latest update, available/upcoming harvests, optional illustrated grove, story and earlier updates |
| `#/t/oasis` | Direct QR/NFC landing on the family page; following is an explicit choice |
| `#/studio` | Farmer demo tools |
| `#/coop` | Co-op demo tools |

The buyer navigation has two destinations: **Farms I follow** and **Explore**. A shared harvest card opens the same detail view from every buyer page. “See in the farm” opens the illustrated 3D grove with that variety selected; the selected palm uses the same card. Back to page or Escape closes the tour. The 3D bundle loads only on demand, and failure leaves the update interface accessible. The scene illustrates a grove and does not claim to map actual farm trees.

Legacy feed, message and order links return to Farms I follow. Existing farm subsection URLs open the continuous farm page; `/3d` scrolls to its illustrated-grove section. Orders, reviews and live broadcasts are not part of the main buyer journey. **Your Palm Story / حكاية نخلتك** restores the palm-selection feature from `prototype/website` beside the grove section. Choose a variety and one of four illustrated palms; the choice follows the family, persists for the demo reader, and highlights the palm with a gold ring in 3D. Farms I follow includes a return shortcut. Occupied palms cannot be selected by another reader in the same local demo store. The feature follows variety-level updates and does not create a confirmed harvest reservation.

The **Demo** button or footer link opens the closed-by-default side console with the simulated farmer’s WhatsApp, server log, walkthrough, `+24 h` and `Reset`. The profile menu switches demo readers: Anna (English), Omar (Egyptian Arabic) and Ravi (Hindi). Following choices persist locally for each demo reader.

**Data boundary:** buyer cards currently use the browser prototype store and illustrative families. The separate real WhatsApp backend saves audio, extraction and review revisions on disk. Those private records are not automatically published into this frontend. A future buyer API must project approved records only, map real farm identities, and supply translated product/variety labels and updates. Do not expose inbox records or original Base64 audio through a public listing endpoint.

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
