# Nakhlati · نخلتي

**The farm you meet at Liwa Festival, all year round.**

At Liwa Festival in December, a visitor meets a date-farming family at their booth. After the festival they usually lose touch, and in July, when the dates ripen, nobody tells them. Nakhlati keeps the two connected. The farmer keeps using only WhatsApp voice notes, and the buyer reads every update in their own language.

**Live demo:** https://web-production-f5ce6963.up.railway.app. It opens with a two-minute film with sound, or you can go straight to the site.

![Minimal illustration of a Liwa date stall, a harvest basket and a palm-marked card.](assets/liwa-festival.jpg)

## Not another marketplace

Nakhlati has no catalogue, cart or checkout. It is a simple tool for staying close to the family who grows your dates:

- **For the farmer**, nothing changes. Salem, an older farmer in Liwa who speaks Emirati Arabic, never opens a website. He sends a voice note on WhatsApp, and the assistant does the rest.
- **For the buyer**, it is one page per family. Anna follows the farm and hears when the dates are ripe. She can adopt a palm and collect its dates.

## How it works

```mermaid
flowchart LR
    token["December · Liwa Festival<br/>scan the farm's token"] --> follow["Follow the family"]
    follow --> news["Between visits<br/>Salem's voice notes,<br/>in Anna's language"]
    news --> adopt["Adopt a palm<br/>Salem approves on WhatsApp"]
    adopt --> ripe["July · Harvest<br/>the palm is ripe,<br/>5 kg set aside"]
    ripe --> pickup["Pickup at the farm,<br/>at the festival or delivery"]
    class token,follow,news grove
    class adopt,ripe,pickup harvest
    classDef grove fill:#1f2a44,color:#fff,stroke:#1f2a44
    classDef harvest fill:#f3c969,color:#2a1d0c,stroke:#a8741a
```

| Moment | The farmer | The buyer |
| --- | --- | --- |
| At the festival | Puts the farm's token on the booth | Scans it. The family's page opens, and one tap follows the family |
| Between visits | Sends a voice note in Emirati Arabic | Reads it as a post in English, Arabic or Hindi, and can play Salem's voice |
| Adopt a palm | Gets the request on WhatsApp in Arabic and approves it with ✅ | Gets palm #46 on a farm of 240 palms, which follows the farm's own updates |
| Harvest | Says which dates are ripe, how many and when | The palm turns ripe, and a box of 5 kg is set aside |
| Pickup | Is told on WhatsApp which option was chosen. Nothing else to check | Chooses pickup at the farm, at the festival booth or delivery |

### The farmer runs the page by voice

The assistant listens to the Emirati Arabic and works out what each message is:

| Salem says | What happens |
| --- | --- |
| «البرحي رطب هالأسبوع وايد» | Harvest update: Barhi is available, palms and alerts change, and every follower is told in their own language |
| «الخلاص بدا يرطب، بعد أسبوعين بيكون وايد» | “Coming up” appears on the family page |
| «البرحي خلص هالموسم» | Sold out |
| «قول للمتابعين: …» | A note from the family in every follower's feed |
| ✅ on a palm request | The buyer gets their palm |

[Listen to a farmer's Arabic voice note (WAV, 19 seconds)](assets/elderly.wav)

### Walk the farm in 3D

![Minimal illustration of a quiet date grove, a sandy path and distant dunes.](assets/date-farm.jpg)

The 3D grove is an optional feature. It is an illustrated grove you can walk through in the browser, with the majlis, the path and the palms. Selecting a palm shows its harvest, and an adopted palm wears a gold ring. It opens from the **Walk the farm in 3D** button on the family page and loads only when asked for, so the rest of the site never waits for it. It illustrates a grove and does not map a real farm's trees.

## The demo film

The site opens with a short film following Anna from meeting Salem at Liwa Festival to staying connected with his family. First the story, on two phones: the problem after the festival, then Anna following the family, hearing Salem's updates in English, ordering his ripe Barhi and adopting a palm for her share every season, while Salem only ever speaks on WhatsApp. Then a quick tour of the real app pages where she finds those features: updates, the family page, her palm and the 3D grove. One click starts the film; a clear ending action opens the platform. See [the story and editing guide](docs/DEMO-STORY.md).

- **Narrator:** a consistent OpenRouter-generated voice reads the story and captions.
- **Salem's voice notes:** recorded Emirati Arabic narrations.
- **Effects:** taps and notifications have short sound effects.

The film is drawn live from a clock, not recorded. **Space** plays and pauses, **← →** move between scenes, **M** mutes and **F** goes full screen. It is also at `#/film` and under **Demo film** in the header.

## Run it

Requires Node 24 or newer.

```bash
cd platform
npm install
npm run dev        # http://localhost:5173
npm run build      # static build in platform/dist
```

The site works offline with no keys. Translation falls back to a built-in phrasebook, and the farmer's WhatsApp is simulated in the **Demo** console. Optional server parts need credentials in `platform/.env.local` (see `platform/.env.example`):

- live translation by Claude;
- the real WhatsApp voice-note webhook (`make ngrok` from the repository root);
- the OpenRouter harvest engine.

The live demo is the static build, served by Railway (`railway up` from `platform/`).

## What is real and what is simulated

| Part | In this version |
| --- | --- |
| Buyer site, adopt a palm, 3D grove, demo film | Working, with seed data for three Liwa families (`platform/src/data/seed.ts`) |
| Reading the farmer's Arabic: commands, variety, stage, quantity, timing | Rule-based in the browser (`src/data/extract.ts`). An LLM would classify intent in production |
| Translation | Claude in the dev server when credentials are set; otherwise the phrasebook |
| Farmer's WhatsApp on the site | Simulated. A separate real webhook receives voice notes, transcribes and extracts them, and holds them for review (`platform/server/whatsapp`) |
| Salem's voice | AI narration of the seeded updates in Emirati Arabic, labelled as such, not recordings of a real farmer |
| State | Kept in the browser's `localStorage`. **Reset demo** restores it |

## Repository

| Path | What it is |
| --- | --- |
| [`platform/`](platform/README.md) | The website: React 19, TypeScript, Vite, zustand, react-three-fiber. Its README explains each page, the film, the voice commands and the design |
| `platform/src/film/` | The demo film: scenes and captions in `script.ts`, sound in `sound.ts` |
| [`platform/server/whatsapp/`](platform/server/whatsapp/README.md) | Inbound WhatsApp voice notes: webhook, storage, clarification replies |
| [`platform/server/harvest/`](platform/server/harvest/README.md) | Harvest engine: transcription, extraction, review, approval, translation |
| [`platform/server/language/`](platform/server/language/README.md) | Generic translation and speech workflows |
| [`platform/config/`](platform/config/README.md) | Al Dhafra terminology: sourced names of products and date varieties |
| [`PLATFORM.md`](PLATFORM.md) | The original platform concept. The site is a deliberately simpler version of it |
| `assets/` | Illustrations and the sample voice note |

## Design

The look comes from Al Sadu, the Emirati Bedouin weaving. Actions are madder red and text is near-black. Ripe dates are saffron and information is indigo, all on an undyed-wool background. The one ornament is the Sadu sawtooth band. Headings use Fraunces, the interface uses Inter, and Arabic uses Noto Naskh.
