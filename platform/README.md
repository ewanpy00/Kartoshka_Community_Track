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
| `#/farm/oasis` | Anyone | The farm page: the family, the farmer's latest note, adopt a palm, the family story, the 3D grove, what they grow |
| `#/palm/oasis` | A visitor with an adopted palm | The palm in 3D in the middle of the page, with its stage, facts, the farmer's latest note and the palm diary around it; when the dates are ready, a box of dates and how to collect it |
| `#/farmer` (`#/farmer/hamim`, …) | The farmer | The farmer's WhatsApp chat with the Nakhlati bot: send a voice note, see what was understood and who it reached, answer palm requests, see how adopters will collect their share |

The farm page has two main actions: **Follow the harvest** and **Ask Salem**. Everything else is there to read, except **Adopt a palm**.

## Adopt a palm

1. On the farm page the visitor presses **Ask Salem for a palm**. One variety, the one whose season comes next, is already chosen, so one click is enough. The visitor also starts following the farm.
2. The request reaches the farmer's WhatsApp with two reply buttons: **✅ موافق** (agree) or **مب هالموسم** (not this season). If he agrees, the visitor gets a numbered palm.
3. The farm page now shows **Your palm**: a 3D palm that follows the farmer's latest note about its variety. **Open your palm** leads to its own page (`#/palm/<farm>`). There the palm stands in the middle of the page, with no frame or scenery, and everything else sits around it: the stage at the top, the season track and facts (share, season, since when, farm) on one side, the farmer's latest note and the palm diary on the other. **Play the season** previews every stage in turn. The palm also has a gold ring in the 3D grove.
4. When the dates are ready (rutab or tamr), the dates ripen on the palm for a moment, then the palm sinks away and a box of dates drops in its place and opens: **Your harvest is waiting**. Below it the visitor picks how to collect the 5 kg share: at the farm, at the family's Liwa Festival booth, or by delivery to a chosen emirate, then presses **Confirm**. The farmer gets the choice in his WhatsApp chat.

The palm's bunches show the stage:

| Stage | What the palm shows |
| --- | --- |
| No recent note | No fruit; cooler, paler light |
| Kimri | Small green bunches |
| Khalal | Bigger bunches, yellow, or red on Khenaizi and Fard |
| Rutab | Full bunches in the variety's colour and a warm glow, then a box of fresh dates replaces the palm |
| Tamr | A box of dark, dried dates |
| Sold out | The palm again, with cut stalks and no fruit |

Everything moves. The palm turns slowly, its fronds are chains of segments that bend in gusts of wind, the bunches swing and the trunk sways. A tap shakes the crown (or the box). A new stage from the farmer arrives with a shake, and bunches grow and change colour smoothly. With "reduce motion" on, the wind is calm, the palm stays still and the box appears already open.

While a request waits, the visitor sees a young offshoot and a link that opens the farmer's chat in a new tab. Tabs stay in step, so you can approve the request there and watch the palm grow in the first tab. On the farmer page, the buttons under **Or send a ready-made note** walk the palm through the season without speaking Arabic.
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
| Follows, questions and palm adoptions | Saved in this browser (`localStorage`), shared between its tabs; **Reset demo** in the footer clears them |
| Palm number and the 5 kg share | The number is picked by the site, not by the farmer; nothing is paid or reserved for real |
| Farms, families, stories | Sample data in `src/data/content.ts` |

## Where things live

- `src/data/content.ts` — the farms, their family stories and the farmers' notes
- `src/data/harvest.ts` — what is ripe, derived from the notes, and the assistant's answers
- `src/strings.ts` — every piece of interface text in English and Arabic
- `src/state.ts` — language, new notes, follows, questions and palm adoptions (saved in the browser)
- `src/components/AdoptPalm.tsx` — adopt a palm: the request card, the visitor's palm card and a light SVG palm (shown until 3D loads)
- `src/components/Palm3D.tsx` — the adopted palm in 3D (react-three-fiber), loaded only when shown
- `src/pages/PalmPage.tsx` — the palm's own page
- `src/pages/` — the three pages
- `src/components/Grove3D.tsx` — the 3D grove (react-three-fiber), loaded only when opened
- `src/speech/` — speech-to-text and translation; `server/interpreter.ts` — the translation endpoint
- `src/styles.css` — all styles

## Adding a real farm

Add one entry to `FARMS` in `src/data/content.ts`: the family name, the farmer, the year they started, the
number of palms, the varieties, one quote in the farmer's words, a cover photo and two to four chapters of
their story (year, title, two sentences, a photo). Real family photos go in `public/img/`. The page works
with as few as two chapters. Older chapters are shown as faded prints; "Today" is in full colour.
