# Nakhlati · Check-in 2 (Track 2: Community)

## Problem

Every December, hundreds of thousands of visitors meet Al Dhafra's date farmers at Liwa Festival. When the festival ends, the connection ends too. The visitor has no way to know when that farm's dates are ripe in summer. The farmer, often an older man who speaks Emirati Arabic and only uses WhatsApp, has no way to reach the people who tasted his dates.

## Who gains, and what they gain

- **Family date farms in Liwa** get a list of people who already like their dates. With one voice note they can reach all of them when the harvest is ready, which means repeat sales after the festival.
- **Visitors**, including those who don't speak Arabic, get a direct line to a family they met, the story behind the dates, and a message in their own language when the dates are ripe.

## Solution

A palm token (QR code or NFC tag) at the farm's booth opens the family's page. There is no app and no account. The visitor reads the family's story, hears what the farmer said last, walks through a small 3D model of the grove, and taps **Follow the harvest**.

The farmer keeps using WhatsApp. He sends a voice note in his own dialect. Nakhlati transcribes it, picks out the variety, ripeness, quantity and timing, translates it, and sends it to every follower. Visitors' questions reach the farmer in Arabic. Simple questions such as "What's ready now?" are answered automatically from his latest note.

## First piece of work (done)

We built a working website prototype in our repository:

- **Farm page**, opened by the token. It shows the family story, from faded early photos to today; the farmer's latest voice note with an English translation and the extracted details; a 3D grove where palms light up when the farmer says they are ripe; and two actions, Follow and Ask.
- **Farmer page.** A WhatsApp-style chat, simulated for now. The farmer can record a voice note with real Emirati Arabic speech recognition, or send a real recording from an older speaker in Al Dhafra. The note appears on the farm page straight away.
- The site is in **English and Arabic (right-to-left)** and works on phones.
- We **removed features that did not serve this one loop**: the feed, orders, reviews and the co-op dashboard.

Data is saved in the browser for now. A shared backend is part of the plan below.

## Plan

- **10–12 Dec:** add a shared backend for follows, notes and questions, so a visitor's phone and the farmer's chat see the same data. Print QR tokens for one farm. Add LLM extraction for notes the rules miss.
- **11–14 Dec:** test at Liwa International Festival, which opens on 11 December. Bring at least one real farm family on board: record their story and a voice note, put the QR code at their booth, and invite visitors to scan and follow.
- **15 Dec (Milestone 3):** the working core is tested with at least two real people, a farmer and visitors.
- **16–19 Dec:** fix what testing shows, collect proof (scans, follows, questions, and the farmer's feedback on video), and submit the final MVP.

## How we will measure it

- Share of people who scan the token and then follow the farm.
- Number of questions visitors send.
- Whether the farmer can send an update on his own in under a minute.
- What visitors say they would do next: come back, or order.

## Risks

- **Speech recognition:** Emirati Arabic from older speakers is hard for speech recognition. We test on real recordings first.
- **WhatsApp rules:** the WhatsApp Business API limits messaging (a 24-hour window and paid templates), which affects real delivery.
- **A farm family:** we need one to agree to take part this week.
