# Nakhlati website

A small website for one job: **a visitor who met a date farmer at Liwa Festival keeps in touch with that farm
after the festival.** The palm token at the booth (QR code or NFC tag) opens the farm's page. The visitor
reads the family's story, follows the farm, and later hears from the farmer when the dates are ripe, in
their language. The farmer only sends a WhatsApp voice note.

## Pages

| Address | Who it is for | What is on it |
| --- | --- | --- |
| `#/` | Anyone | What Nakhlati is, how it works in three steps, the farms |
| `#/t/oasis` | A visitor who tapped the token | The farm page, with a "Welcome from the Liwa Festival booth" note |
| `#/farm/oasis` | Anyone | The farm page: the family, the farmer's latest note, the family story, the 3D grove, what they grow |
| `#/farmer` | The farmer | His WhatsApp chat with the Nakhlati bot: send a voice note, see what was understood and who it reached |

The farm page has two actions only: **Follow the harvest** and **Ask Salem**. Everything else is there to read.
The site is in English and Arabic (right-to-left); the globe button switches.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
```

Free-text translation uses Claude through the dev server, so it needs Anthropic credentials
(`ANTHROPIC_API_KEY` in the shell or `.env.local`). Without them the site still works: the demo notes and
suggested questions are translated from a built-in phrasebook, and other text is shown in the original.
`npm run build` makes a static build in `dist/` (phrasebook only).

## What is real and what is simulated

| Part | In the prototype |
| --- | --- |
| Farmer's voice note | One real recording from Al Dhafra (`public/audio/elderly.wav`); the farmer page can also record a new one with the microphone |
| Speech-to-text | Web Speech API, Emirati Arabic (`ar-AE`), in Chrome, Edge and Safari |
| Variety, ripeness, quantity, timing | Rule-based extraction (`src/data/extract.ts`) |
| Translation | Claude via `/api/translate` when credentials are set; otherwise the phrasebook |
| Answers to "What's ready?" | Built from the farmer's latest notes (`src/data/harvest.ts`); other questions go to the farmer |
| WhatsApp | The farmer page shows what his WhatsApp chat would look like; no messages are sent |
| Follows and questions | Saved in this browser (`localStorage`); **Reset demo** in the footer clears them |
| Farms, families, stories | Sample data in `src/data/content.ts` |

## Where things live

- `src/data/content.ts` — the farms, their family stories and the farmers' notes
- `src/data/harvest.ts` — what is ripe, derived from the notes, and the assistant's answers
- `src/strings.ts` — every piece of interface text in English and Arabic
- `src/state.ts` — language, new notes, follows and questions (saved in the browser)
- `src/pages/` — the three pages
- `src/components/Grove3D.tsx` — the 3D grove (react-three-fiber), loaded only when opened
- `src/speech/` — speech-to-text and translation; `server/interpreter.ts` — the translation endpoint
- `src/styles.css` — all styles

## Adding a real farm

Add one entry to `FARMS` in `src/data/content.ts`: the family name, the farmer, the year they started, the
number of palms, the varieties, one quote in the farmer's words, a cover photo and two to four chapters of
their story (year, title, two sentences, a photo). Real family photos go in `public/img/`. The page works
with as few as two chapters. Older chapters are shown as faded prints; "Today" is in full colour.
