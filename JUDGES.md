# Nakhlati · for the judges

Nakhlati keeps the date-farming families of Liwa connected with the people who met them at Liwa Festival, all year round. **The farmer only speaks:** WhatsApp voice notes in Emirati Arabic. **The buyer only reads:** one page per family, in their own language. It is not a marketplace. It is a tool that connects one buyer with one family.

| | |
| --- | --- |
| **Live MVP** | https://web-production-f5ce6963.up.railway.app |
| **Demo film** (2:46, sound on) | opens on the site's front door: **Play the demo**, or watch [`assets/nakhlati-demo.mp4`](assets/nakhlati-demo.mp4) |
| **Project overview** | [`README.md`](README.md) · details of the site: [`platform/README.md`](platform/README.md) |
| **What works, what doesn't yet, what is demo** | one table: [What is real and what is sample or simulated](#what-is-real-and-what-is-sample-or-simulated) |

## What is new

1. **The farmer never leaves WhatsApp.** A voice note in Emirati Arabic is classified as one of these, then acted on:
   - a harvest update;
   - "coming up";
   - sold out;
   - a note to every follower;
   - an approval;
   - a reply to a buyer.

   The family page then updates itself. See `detectCommand` and `extractSummary` in [`src/data/extract.ts`](platform/src/data/extract.ts).
2. **Extraction that refuses to guess.** The model may only choose product and variety IDs from a sourced local glossary. An unknown name becomes `null` plus an issue, never a similar-sounding cultivar. The farmer gets a clarification question in Arabic on WhatsApp. His quoted or voice answer is attached to the same record and re-extracted, and nothing reaches buyers before review and approval. See [`terminology.ts`](platform/server/harvest/terminology.ts), [`engine.ts`](platform/server/harvest/engine.ts) and [`whatsapp/replies.ts`](platform/server/whatsapp/replies.ts).
3. **A palm that follows the farmer's own words.** An adopted palm moves through kimri → khalal → rutab → tamr from the farmer's normal updates, with no extra work for him. When it is ripe, 5 kg are set aside for the buyer. See `palmPhase` in [`src/data/palm.ts`](platform/src/data/palm.ts).
4. **Each reader in their own language, the farmer's voice kept.** Every post keeps the original Arabic and audio next to the reader's translation (English, Arabic, Hindi in the demo).
5. **A demo drawn from the product itself.** The two-minute film is rendered live from the site's own seed data, extractor and components, with a narrator. See [`src/film`](platform/src/film).

## Try it in five minutes

1. Open the live link and press **Play the demo**. In under three minutes the film shows both sides at once: Salem's WhatsApp, Anna's phone, and what Nakhlati does with each message between them.
2. Press **Explore the site myself**. Open **Explore → Oasis Farm** and press **Follow farm**. Then try **Adopt a palm**: pick Barhi and press **Ask Salem for a palm**.
3. Press **Demo** in the header. The console shows **Farmer's WhatsApp**, the farmer's side.
   - Approve Anna's palm request with ✅.
   - Press 🎤 and send a recorded harvest update or a voice command.
   - **Or type Arabic yourself.** The assistant reads typed text with the same extractor, for example `البرحي رطب هالأسبوع وايد` (Barhi is ripe this week, plenty) or `الخلاص بدا يرطب، بعد أسبوعين بيكون وايد` (Khalas is starting to ripen, plenty in two weeks).
4. Go back to Anna's side:
   - the update is in her feed, in her language;
   - her palm's stage has changed;
   - once the dates are ripe she chooses pickup or delivery, and Salem is told on WhatsApp.

   The profile menu switches the reader to Omar (Egyptian Arabic) or Ravi (Hindi). **Reset** in the console restores the demo.
5. On the family page, press **Walk the farm in 3D**.

## Proof: the working MVP

There is no hardware in this project. The token at the festival booth is a QR/NFC link to the family page (`#/t/oasis`). These screenshots were taken from the build that runs on the live link:

| | |
| --- | --- |
| ![Front door](assets/judges/01-front-door.jpg) The front door: play the film or go to the site | ![Family page](assets/judges/02-family-page.jpg) A family page: Follow, Adopt a palm and 3D on the farm's banner |
| ![3D grove](assets/judges/03-3d-grove.jpg) The illustrated 3D grove, loaded only when asked for | ![Farmer's WhatsApp](assets/judges/04-farmer-whatsapp-console.jpg) The Demo console: the farmer's WhatsApp, voice notes with transcripts |
| ![Not another marketplace](assets/judges/05-film-not-a-marketplace.jpg) What Nakhlati is, and what it is not | ![Voice note to post](assets/judges/06-film-voice-note-to-post.jpg) A voice note becomes a post for every follower |
| ![Palm approved](assets/judges/07-film-adopt-approved.jpg) One ✅ from the farmer, and palm #46 is Anna's | ![Harvest voice note](assets/judges/08-film-harvest-voice-note.jpg) What the assistant hears: which dates, how ripe, when |
| ![Pickup](assets/judges/09-film-pickup.jpg) The buyer chooses how to get her dates | |

## The AI behind it

The AI is real: real speech-to-text, language and voice models, not the browser's built-in speech recognition. All calls go through [OpenRouter](https://openrouter.ai) on the server, with our own API key. The key is not in the repository; **we will share it with the judges on request.**

| Job | Model (on OpenRouter) | Where |
| --- | --- | --- |
| Transcribing the farmer's voice notes (Emirati Arabic) | `microsoft/mai-transcribe-2`, a speech-to-text model | [`server/harvest`](platform/server/harvest/README.md) |
| Understanding the note and translating it per language and dialect | `openai/gpt-5.4`, an LLM with **structured output** | [`server/harvest/engine.ts`](platform/server/harvest/engine.ts) |
| Generating voices: Salem's sample voice notes and the film narrator | `google/gemini-3.8-flash-tts` | [`scripts/generate-update-audio.ts`](platform/scripts/generate-update-audio.ts), [`scripts/generate-film-narration.ts`](platform/scripts/generate-film-narration.ts) |

**Structured output.** The LLM does not return free text. It must answer with JSON that matches a strict schema ([`schema.ts`](platform/server/harvest/schema.ts)), which we validate again on the server:

```ts
Extraction {
  language, dialect,                 // detected, e.g. "ar", "ar-AE"
  items: HarvestItem[],              // one per product or variety in the note
  issues: string[]                   // anything unclear, sent back as a question
}
HarvestItem {
  product, variety,                  // IDs from the Al Dhafra glossary, or null
  original_product_name, original_variety_name,
  stage,                             // kimri · khalal · rutab · tamr
  availability: 'available' | 'upcoming' | 'sold_out' | 'unknown',
  quantity: { description, value, unit },
  timing:   { original, meaning },
  price:    { amount, currency, per },
  fulfillment,
  source_quote                       // must appear word for word in the transcript
}
```

For example, «البرحي رطب هالأسبوع وايد» (Barhi is ripe this week, plenty) comes out as one item along these lines: product `dates`, variety `barhi`, stage `rutab`, availability `available`, quantity "plenty", timing "this week", with the farmer's own words as `source_quote`.

## How it works

### Data flow

```mermaid
flowchart LR
    subgraph Farmer["Farmer · WhatsApp only"]
        V["Voice note or text<br/>Emirati Arabic"]
    end
    subgraph Server["Server · platform/server"]
        W["Webhook<br/>signature check,<br/>durable inbox"] --> T["Transcription"]
        T --> X["Extraction<br/>strict JSON schema,<br/>IDs only from the<br/>Al Dhafra glossary"]
        X -->|unknown product<br/>or variety| C["Arabic clarification<br/>reply on WhatsApp"]
        C -.->|farmer answers,<br/>re-extracted| X
        X --> R["Review"] --> A["Approval"] --> TR["Translation<br/>per reader language"]
    end
    subgraph Site["Buyer site · platform/src"]
        CMD["Command detection<br/>update · coming up ·<br/>sold out · note · ✅"] --> U["Harvest update<br/>variety · stage ·<br/>quantity · timing"]
        U --> F["Family page and feed"]
        U --> P["Adopted palm<br/>stage follows<br/>the updates"]
        P --> PU["Pickup choice<br/>told to the farmer"]
    end
    V --> W
    V -. demo console .-> CMD
    TR -. future buyer API,<br/>approved records only .-> F
```

The server path is the real ingestion pipeline. It keeps every record private until it is reviewed and approved. On the live site, the farmer's side is the Demo console, which feeds the same kind of update into the buyer's store in the browser.

### Data structure

A server harvest record ([`server/harvest/engine.ts`](platform/server/harvest/engine.ts), [`schema.ts`](platform/server/harvest/schema.ts)):

```ts
HarvestRecord {
  id, farm_id, recorded_at, timezone,
  source: { audio, transcript_original, language, dialect },
  status: 'received' | 'processing' | 'review' | 'approved' | 'failed',
  revisions: [{ revision, transcript, extraction, terminology: { version, hash, missing } }],
  farmer_clarifications: [{ message_id, transcript, received_at }],
  translations: [{ revision, language, dialect, text }]
}
HarvestItem {   // one per product or variety in a note
  product, variety,                 // glossary IDs, or null + an issue for the farmer
  original_product_name, original_variety_name, source_quote,
  stage, availability: 'available' | 'upcoming' | 'sold_out' | 'unknown',
  quantity: { description, value, unit }, timing: { original, meaning },
  price: { amount, currency, per }, fulfillment
}
```

On the buyer site ([`src/data/types.ts`](platform/src/data/types.ts)), a `HarvestUpdate` keeps the farmer's original words and audio next to the translations and a `Summary` (variety · stage · quantity · timing · status). An `Adoption` links a buyer to a numbered palm and a pickup choice.

## Technical notes

| Part | Stack and where it is |
| --- | --- |
| Buyer site and film | React 19, TypeScript, Vite, zustand, hash routing · [`platform/src`](platform/src) |
| 3D grove | react-three-fiber, lazy-loaded · [`src/components/Farm3D.tsx`](platform/src/components/Farm3D.tsx), [`grove/`](platform/src/components/grove) |
| Farmer commands and extraction in the browser | rule-based Emirati Arabic · [`src/data/extract.ts`](platform/src/data/extract.ts), handled in `farmerSend` in [`src/store.ts`](platform/src/store.ts) |
| WhatsApp ingestion | Node webhook, Meta Cloud API · [`server/whatsapp`](platform/server/whatsapp/README.md) |
| Harvest engine | OpenRouter transcription and strict-schema extraction, review, approval, translation · [`server/harvest`](platform/server/harvest/README.md) |
| Terminology | 44 sourced Al Dhafra products and date varieties · [`config/terminology.json`](platform/config/terminology.json), [`config/README.md`](platform/config/README.md) |
| Live translation | Claude through a dev-server endpoint; the key stays on the server · [`server/interpreter.ts`](platform/server/interpreter.ts) |
| Demo film | live from one clock, narrator generated with `google/gemini-3.8-flash-tts`, Web Audio · [`src/film`](platform/src/film); exported to MP4 with `npm run video:export` |

### Run it

Requires Node 24 or newer.

```bash
cd platform
npm install
npm run dev                  # http://localhost:5173, works offline with no keys
npm run build                # the static build deployed on the live link

# automated tests: harvest engine, terminology, language, WhatsApp webhook (no credentials needed)
node --test server/*/*.test.ts scripts/whatsapp-dev.test.mjs
```

The tests run with mocked Meta and OpenRouter services. **39 of 39 pass.**

The real WhatsApp webhook needs a Meta app and an OpenRouter key. Put them in `platform/.env.local` (fields in `platform/.env.example`), then run `make whatsapp-setup`, `make whatsapp-check` and `make ngrok` from the repository root. The [WhatsApp guide](platform/server/whatsapp/README.md) covers it.

## What is real and what is sample or simulated

| Part | Status |
| --- | --- |
| Buyer site, follow, feed, adopt a palm, pickup, 3D grove, film | **Live** on the link above |
| Families, farms, palms and buyers (Salem, Anna, Oasis Farm…) | **Sample data** ([`src/data/seed.ts`](platform/src/data/seed.ts)), not real farms or people |
| State on the live site | **Per browser** (`localStorage`); there is no shared database behind the live demo |
| Farmer's WhatsApp on the live site | **Simulated** chat in the Demo console. Typed Arabic is parsed live by the real extractor in the browser |
| "Speak now" in the farmer's chat on the live site | Browser speech recognition (Web Speech API, Chrome), a shortcut for the demo only. The real pipeline transcribes WhatsApp voice notes with `microsoft/mai-transcribe-2` |
| Salem's voice notes | **AI narration** (`google/gemini-3.8-flash-tts`) of the sample updates in Emirati Arabic, labelled as such; not recordings of a real farmer. One real voice recording is in [`assets/elderly.wav`](assets/elderly.wav) |
| Film narrator | **AI voice**, `google/gemini-3.8-flash-tts`, generated for the film |
| Translation on the live site | **Offline phrasebook** for the demo phrases; live Claude translation only in the dev server with credentials |
| WhatsApp webhook and harvest engine | **Real code**, run locally with your own Meta and OpenRouter credentials, covered by 39 automated tests with mocked services. **Not connected** to the public demo: records stay private until reviewed |
| WhatsApp, farmer → server | **Working:** a real voice note reaches the webhook, is transcribed and comes out as structured harvest facts |
| WhatsApp, server → farmer: clarification questions | **Built, blocked by Meta:** the server sends the Arabic question and Meta accepts it, but our Meta test account is locked (error 131031, "Business Account locked"), so it is not delivered to the phone. It should work once the account is unlocked |
| WhatsApp, server → farmer: buyers' orders, palm requests, approvals | **Not built on the server yet.** Shown in the simulated Demo console on the live site |
| Command detection on the site | **Rule-based** for the short demo phrases; in production an LLM would classify intent |

## Partnership

No proven partnership documentation (signed letter, recorded agreement, or partner confirmation messages) is included in this repository. We are not claiming partnership bonus points without proof.

## History of the work

The work is spread over many commits from 7 to 16 December 2026, by two team members. It started with the concept ([`PLATFORM.md`](PLATFORM.md)) and went through the prototype branches `prototype/platform` and `prototype/website`. Then came the adopt-a-palm branch `site-v2`, and finally the merged and simplified version now in `main`. `git log` shows each step.
