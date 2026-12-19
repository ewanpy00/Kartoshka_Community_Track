# Nakhlati · نخلتي

**The farm you meet at Liwa Festival, all year round.**

At Liwa Festival in December, a visitor meets a date-farming family at their booth. After the festival they usually lose touch, and in July, when the dates ripen, nobody tells them. Nakhlati keeps the two connected. The farmer keeps using only WhatsApp voice notes in the Emirati dialect, and each buyer reads and hears every update in their own language and dialect.

[![Salem, a farmer in Liwa, and Anna, a visitor from Dubai, at the festival booth. Click to open the live platform demo.](assets/demo-poster.jpg)](https://web-production-f5ce6963.up.railway.app)

**Try the platform:** https://web-production-f5ce6963.up.railway.app

## The problem in Al Dhafra

Liwa Festival brings a huge audience to Al Dhafra every winter. Its last edition welcomed more than 700,000 visitors in 23 days ([WAM, the UAE news agency](https://www.wam.ae/en/article/bywhjcw-liwa-international-festival-2026-welcomes-over)). The Liwa farm owner we spoke to told us that this year's edition has passed 1 million visitors; no official figure is published yet, as the festival runs until 2 January 2027.

Liwa's family farms meet many of those visitors face to face at the festival. After the festival the two lose touch, and most of the harvest goes to the usual bulk purchaser at lower returns ([what a Liwa farm owner told us](#what-we-learned-from-real-people)).

Nakhlati is built for two groups of people. Al Dhafra's date-farming families, who already talk on WhatsApp in voice notes in the Emirati dialect. And the visitors they meet at the festival, who come from across the UAE and speak many languages and dialects. It keeps Liwa's farming community connected to the people it meets, all year, without asking the farmers to change how they work.

## Why it is new

Nakhlati starts from the farmer, not from a shop window. Nothing asks Salem to type, list products or keep a dashboard up to date, and nothing assumes that he and his buyers share a language:

- **It connects people, not listings.** The heart of Nakhlati is the connection between a farming family and the visitors who met them, which starts with one scan of the farm's token at the festival.
- **Everyone in their own language and dialect.** Salem speaks the Emirati dialect. Anna reads and hears his update in English, a visitor from Egypt in Egyptian Arabic, another in Hindi. Their replies, orders and requests reach Salem in Arabic.
- **The farmer never leaves WhatsApp.** No app, no website, no typing. His voice notes alone run his updates, his orders and his palms.

Adopting a palm is one feature built on that connection, not the centre of the platform.

## What we learned from real people

We spoke to two real people and changed the platform based on what they told us.

**1. A Liwa farm owner.** He named Khalas and Dabbas as prominent local date varieties. He explained that selling to the usual bulk purchaser, Al Foah, brings lower returns than selling to other buyers and private businesses. He reported receiving around AED 3,000 for a harvest, and sometimes choosing to donate dates instead. Low returns also discourage investment in more palms, fertiliser, crop protection and farm care.

We asked him directly about connecting buyers with farm owners. His feedback highlighted the potential of a seasonal palm-adoption model: buyers commit to an agreed harvest share in advance, helping farmers fund cultivation with more predictable income, and buyers gain a connection to a particular palm and follow its progress through the season.

**2. A Liwa visitor.** Feedback highlighted the need for a simple way to stay connected with a farm after leaving the festival. Too many tabs and competing actions also made the buyer experience difficult to follow.

**What we changed:**

- The buyer site became one clear journey: follow a family, receive harvest updates in your own language, then order or adopt a palm.
- We added the seasonal palm share the farm owner described: a buyer asks for a palm, the farmer approves it on WhatsApp, and a 5 kg share of its dates is set aside every harvest.
- The assistant recognises both varieties he named, Khalas and Dabbas, in the farmer's voice notes ([`platform/config/`](platform/config/README.md)).

## Not another marketplace

Nakhlati has no catalogue, cart or checkout. It is a simple tool for staying close to the family who grows your dates:

- **For the farmer**, nothing changes. Salem, an older farmer in Liwa who speaks the Emirati dialect, never opens a website. He sends a voice note on WhatsApp, and the assistant does the rest.
- **For the buyer**, it is one page per farm. Anna follows the family, hears when the dates are ripe in her own language, and can order directly from them. She can also adopt a palm for a share of every harvest.

## How it works

The farm's number is a WhatsApp Business number on Meta's WhatsApp Cloud API. Salem speaks to it in the Emirati dialect, and every follower receives the same update in their own language and dialect:

```mermaid
flowchart LR
    salem["Salem · farmer in Liwa<br/>voice note on WhatsApp<br/>in the Emirati dialect"]
    meta["Meta<br/>WhatsApp Cloud API"]
    hook["Nakhlati webhook<br/>checks the signature and sender,<br/>queues the message"]
    stt["Speech to text<br/>keeps the audio and transcript"]
    facts["Harvest facts<br/>dates · ripeness · amount · timing<br/>checked against the Al Dhafra glossary"]
    tr["Approved and translated<br/>once per language and dialect"]
    buyers["Followers<br/>Anna in English, others in<br/>Egyptian Arabic, Hindi…"]
    salem -->|"speaks"| meta --> hook --> stt --> facts --> tr -->|"the same update"| buyers
    facts -.->|"unclear? one question in Arabic"| salem
    buyers -.->|"follow · order dates · adopt a palm,<br/>reaches Salem in Arabic"| salem
    class salem farmer
    class hook,stt,facts,tr center
    class meta,buyers buyer
    classDef farmer fill:#f3c969,color:#2a1d0c,stroke:#a8741a
    classDef center fill:#9b2c1f,color:#fff,stroke:#9b2c1f
    classDef buyer fill:#1f2a44,color:#fff,stroke:#1f2a44
```

| Moment | The farmer | The buyer |
| --- | --- | --- |
| At the festival | Puts the farm's token on the booth | Scans it. The farm's page opens, and one tap follows the family |
| Between visits | Sends a voice note in the Emirati dialect | Reads and hears it in their own language and dialect, such as English, Egyptian Arabic or Hindi, and can play Salem's own voice |
| Harvest | Says which dates are ripe, how many and when | Hears it the same day and orders directly from the family |
| Order | Gets the order on WhatsApp in Arabic and confirms it with ✅ | Chooses pickup at the farm, at the festival booth or delivery |
| Optional: adopt a palm | Approves the request on WhatsApp with ✅ | Gets palm #46, follows it through the season, and has a 5 kg share set aside every harvest |

Step by step, on the server ([`platform/server/whatsapp/`](platform/server/whatsapp/README.md) and [`platform/server/harvest/`](platform/server/harvest/README.md)):

1. **Meta calls our webhook.** The service checks Meta's signature, and that the sender is a registered farmer, linked to his farm. The message is saved to a queue before it is acknowledged, and a repeated delivery is ignored.
2. **The recording is downloaded and transcribed.** A speech model on OpenRouter turns the Emirati Arabic into text. The original audio and transcript are kept.
3. **The meaning is extracted.** A language model reads the transcript against our Al Dhafra glossary and returns structured facts: which dates, how ripe, how many and when. Every fact must quote the farmer's own words, or it is rejected.
4. **Anything unclear goes back to Salem.** If he names a variety the glossary does not know, the update waits for review, and the bot is built to ask him one short question in Arabic on the same chat (this backward step is not working yet; see the status below).
5. **The update is approved and translated.** Each approved update is translated once per language and dialect, cached, and shown to every follower who reads that language.

**Status.** The forward direction works today as a development service, with tests: a real voice note from Salem's phone reaches the webhook, is transcribed, and comes out as structured harvest facts. The backward direction, where the bot sends a message back to the farmer on WhatsApp (the dotted arrows above, such as a clarification question or a buyer's order), is not working yet. In the live demo the farmer's WhatsApp is simulated in the **Demo** console, so anyone can try it without a phone number; connecting the two is the next step.

### The farmer runs the page by voice

The assistant works out what each voice note means:

| Salem says | What happens |
| --- | --- |
| «البرحي رطب هالأسبوع وايد» | Harvest update: Barhi is available, palms and alerts change, and every follower is told in their own language |
| «الخلاص بدا يرطب، بعد أسبوعين بيكون وايد» | “Coming up” appears on the family page |
| «البرحي خلص هالموسم» | Sold out |
| «قول للمتابعين: …» | A note from the family in every follower's feed |
| ✅ on an order or a palm request | The buyer's order or palm is confirmed |

### Walk the farm in 3D

![The illustrated 3D grove in the app, with the Barhi harvest update beside the palms.](assets/demo-grove.jpg)

The 3D grove is another way to see the farm, as if you were visiting: walk in from the entrance, past the majlis and along the path between the palms. Selecting a palm shows its harvest, and an adopted palm wears a gold ring. It opens from the **Walk the farm in 3D** button on the family page and loads only when asked for, so the rest of the site never waits for it. It illustrates a grove and does not map a real farm's trees.

## The demo film

The [live platform](https://web-production-f5ce6963.up.railway.app) opens with a short film following Anna from meeting Salem at Liwa Festival to staying connected with his family. First the story, on two phones: the problem after the festival, then Anna following the family, hearing Salem's updates in English, ordering his ripe Barhi and adopting a palm for her share every season, while Salem only ever speaks on WhatsApp. Then a quick tour of the real app pages where she finds those features: updates, the farm page, her palm and the 3D grove. One click starts the film; a clear ending action opens the platform. See [the story and editing guide](docs/DEMO-STORY.md).

- **Narrator:** a consistent OpenRouter-generated voice reads the story and captions.
- **Salem's voice notes:** recorded Emirati Arabic narrations.
- **Effects:** taps and notifications have short sound effects.

In the site, the film is drawn live from a clock. The MP4 is exported from that same film with `npm run video:export -- --render` (see [docs/MP4-EXPORT.md](docs/MP4-EXPORT.md)). **Space** plays and pauses, **← →** move between scenes, **M** mutes and **F** goes full screen. It is also at `#/film` and under **Demo film** in the header.

## Running it for real

- **Who runs it.** The farmer runs his own farm page from the WhatsApp he already uses. Our team runs the service: the website, the WhatsApp number and the AI that listens and translates.
- **What it costs.** Nothing new for the farmer: no app, no website, no staff to hire. Nothing for the visitor: the page opens from the token, with no app to install. Running it means a static website (the live demo is hosted on Railway), the WhatsApp Business Platform, and pay-per-use AI to transcribe and translate each voice note. An update is translated once per language and shared by every follower who reads that language, so the AI cost grows with the number of updates, not the number of followers.
- **Who benefits.** Al Dhafra's farming families get direct buyers all year, beyond the festival week and the bulk route, and palm shares paid ahead of the season help fund cultivation. Visitors stay connected to the family who grew their dates, in their own language. Liwa Festival's connections last beyond the festival.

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
| Reading the farmer's Arabic: variety, stage, quantity, timing | Working on the server: a language model on OpenRouter turns each WhatsApp voice note into structured harvest facts, checked against the Al Dhafra glossary (`platform/server/harvest/`). The live demo site has no server, so there the same reading, plus commands like “coming up” and “sold out”, is rule-based in the browser (`src/data/extract.ts`) |
| Translation | Claude in the dev server when credentials are set; otherwise the phrasebook |
| Farmer's WhatsApp on the site | Simulated. A separate real webhook receives voice notes, transcribes and extracts them, and holds them for review (`platform/server/whatsapp`). Sending messages back to the farmer on WhatsApp is not working yet |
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
| `assets/` | The demo film (MP4), stills from it, illustrations and the sample voice note |

## Design

The look comes from Al Sadu, the Emirati Bedouin weaving. Actions are madder red and text is near-black. Ripe dates are saffron and information is indigo, all on an undyed-wool background. The one ornament is the Sadu sawtooth band. Headings use Fraunces, the interface uses Inter, and Arabic uses Noto Naskh.
