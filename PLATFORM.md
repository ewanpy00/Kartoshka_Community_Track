# Nakhlati: Platform Concept

Ideas for connecting buyers with farmers beyond the festival. The design assumes most farmers are older, speak Emirati Arabic and are most comfortable sending voice notes.

---

## 1. Roles

| Role | What they do |
|---|---|
| **Farmer** | Sends voice updates, replies in chat, confirms orders |
| **Visitor / Buyer** | Follows farms, reads the feed, asks questions, places orders |
| **Farm assistant** (optional) | A relative or worker who manages the profile for the farmer |
| **Moderator / Co-op** | Verifies farms and sees the regional overview |

---

## 2. Farmer Profile

This is the page the NFC token opens. The 3D model of the farm is one section of it.

**Header**
- Farm name, farmer's name, area (Liwa, Al Dhafra), year founded.
- Badges: "Verified farm", "Liwa Festival 2025, 2026".
- Buttons: **Follow**, **Message**, **Explore the farm in 3D**.

**Varieties**
- Cards for each variety (Khenaizi, Khalas, Barhi, Lulu, Fard) with a photo, taste notes and ripening season.
- Current status of each variety: ripening / ready / sold out.
- A **"Notify me when ripe"** button.

**History and feed**
- A timeline of every farmer update: the original voice note, transcript, translation and extracted summary (variety · quantity · timing).
- Updates grouped by season: "Harvest 2025", "Harvest 2026".
- A season calendar showing when each variety was ready in past years, so buyers can plan ahead.

**Trust**
- Buyer reviews, which can only be left after a completed order.
- Metrics: seasons on the platform, orders fulfilled, average chat response time.

**Link to the 3D farm**
- Palm hotspots in the 3D model read from the latest harvest summary. When the farmer says "Khenaizi is ready", the Khenaizi palms light up as ripe. The model becomes a live view of the farm instead of a static scene.

---

## 3. Buyer Side

- **Follow via token.** Tapping the token at the festival follows the farm automatically. This links the December visit to the October buying season.
- **Feed** of updates from all followed farms, in the buyer's language.
- **Smart alerts:** "Tell me when Khalas is available", "Only farms within N km".
- **Search:** "Where can I get Barhi right now?" The answer comes from the current summaries of all farms.
- **Orders and pre-orders:** request → farmer confirms, possibly by voice ("نعم، جاهز السبت", "yes, ready Saturday") → status → pickup or delivery. The first version has no online payment, only an agreement between the two sides.

---

## 4. Chat with Dialect-Aware Translation

### How a message flows

```
Farmer (voice, Emirati Arabic)
   → dialect-aware speech-to-text
   → language / dialect detection
   → translation into the recipient's language (with glossary)
   → [optional] text-to-speech
   → Buyer (text in English / Egyptian / MSA / Hindi …)
```

The reverse path works the same way. The farmer can listen to the buyer's reply, read aloud by the assistant in the farmer's dialect.

### Key decisions

- **The original is always stored.** Every message has a "Show original" toggle. This matters for trust and for disputes over orders.
- **Language preferences in the profile:** "I write in Emirati Arabic", "I read in English". Each message is translated for its recipient, not into one shared language.
- **Domain glossary.** Without it, an LLM will mistranslate. It covers:
  - Ripeness stages: كمري (kimri), خلال (khalal), رطب (rutab, fresh ripe dates), تمر (tamr, dried dates). Rutab must not be translated as just "dates": they are different products at different prices.
  - Variety names are transliterated, never translated.
  - Vague quantities ("محدودة" limited, "وايد" plenty) are kept as they are, with no invented kilograms.
- **Languages and dialects for the UAE:** Emirati / Gulf Arabic, MSA, Egyptian and Levantine Arabic (many buyers and expats), English, plus Hindi, Urdu and Malayalam. Many farm workers and buyers in the UAE come from South Asia.

### AI assistant inside the chat

- Answers common questions ("what's available?", "how much?", "when can I pick up?") from the latest summary when the farmer is busy.
- Labels its own answers clearly: "🤖 Assistant reply, based on the update from July 12".
- Hands the conversation to the farmer when a question goes beyond the data: bargaining, wholesale, custom orders.
- Suggests ready-made replies that the farmer approves with one tap or by voice.

### Technical risks

- Speech-to-text for Emirati Arabic, especially from older speakers, is noticeably weaker than for MSA. Test it on real recordings (such as [`assets/elderly.wav`](assets/elderly.wav)) before building the rest on top of it.
- Every translation costs money. Cache translations per message and target language.

---

## 5. Channels: WhatsApp and the App

These are not two separate chats. It is **one conversation with two entry points**. The conversation and all its messages live on the server, and WhatsApp and the app each show it to a different person in the form that suits them.

### Why each entry point exists

| | WhatsApp | App (web / PWA) |
|---|---|---|
| **Main user** | Farmer | Buyer |
| **Why** | Nothing to install or learn. Farmers already send WhatsApp voice notes every day | Shows what WhatsApp can't: the farm profile, harvest history, the 3D farm, order cards, the original / translation toggle |
| **What happens there** | The farmer sends voice notes, receives buyers' questions, and replies by voice or with buttons like "Yes / No / Ready Saturday" | The buyer reads the feed, chats, places and tracks orders. Opens from the NFC token, no install needed |
| **Optional** | Buyers can opt in to WhatsApp alerts ("Khalas is ripe") with a link back to the app | The farmer or their helper can log in on the web to edit the profile or see statistics |

The farmer never has to install an app, and the buyer never has to deal with a WhatsApp bot. Neither side sees the other's personal phone number.

### How sync works

```
Buyer (app, EN)                          Farmer (WhatsApp, Emirati Arabic)
      │  "Is Khenaizi ready?"                      ▲
      ▼                                            │ "[Anna, Dubai] asks:
  ┌─────────────── Nakhlati server ──────────────┐ │  هل الخنيزي جاهز؟"
  │ Conversation(farm, buyer)                    │─┘
  │ Message: original + translations + audio     │
  │ Routing: who gets it, on which channel       │◄─┐ Voice reply
  └──────────────────────────────────────────────┘  │ (swipe-reply to the question)
      │                                             │
      ▼  "Yes, ready Saturday" + 🔊 original + transcript
```

**The main technical challenge:** the platform has one WhatsApp number for everyone. Questions from all buyers reach the farmer in a single thread with the bot, so the platform needs to know who each reply is for. Options:

1. **Swipe-reply.** The WhatsApp Cloud API reports which message a user is replying to. If the farmer replies to "[Anna] asks…", the answer goes to Anna. This is the main mechanism.
2. **Buttons.** Each question comes with "Ready / No / Later" buttons. A tap is already tied to the right conversation.
3. **Bot asks.** If the farmer replies without swiping and the recipient is unclear, the bot asks: "Is this for Anna or for Omar?"

Other rules:
- The farmer's voice note reaches the buyer as audio, transcript and translation. Links to the app reach the farmer as buttons.
- If a buyer has both the app and WhatsApp alerts enabled, each message goes to the channel they used most recently. No duplicates.
- If the farmer doesn't reply within N hours, the assistant answers the buyer from the latest summary and labels the reply as its own.

### WhatsApp constraints to plan for

- **24-hour window.** The bot can message a user freely only within 24 hours of that user's last message. After that, only pre-approved template messages are allowed, and they are paid. For example, if the farmer hasn't messaged the bot in a day, a new buyer question has to be sent as a template such as "You have a new question from a buyer".
- **Buyer alerts** ("your variety is ripe") also go out as templates and are charged per message. That is why WhatsApp is opt-in for buyers and the app is their main channel.
- **Meta's AI chatbot policy.** General-purpose AI chatbots are not allowed on the WhatsApp Business API, while business-specific bots where AI plays a supporting role are. Our use case fits the second category, but the policy wording should be checked again before a pilot.

---

## 6. Core Data Model

```
Farm          — id, name, owner, location, verified, badges
Variety       — id, farm_id, name, season_months, status
HarvestUpdate — id, farm_id, variety, stage, quantity_level, timing,
                source_audio, transcript, created_at
Follow        — buyer_id, farm_id, source (nfc | search), alerts[]
Conversation  — id, farm_id, buyer_id
Message       — id, conversation_id, sender, channel (app | whatsapp),
                original_text, original_audio, detected_lang,
                translations{lang: text}, is_ai, reply_to
Order         — id, farm_id, buyer_id, items[], status, pickup_date
Review        — order_id, rating, text
```

`HarvestUpdate` is the central entity. The profile, history, 3D farm hotspots, assistant answers and alerts are all built from it.

---

## 7. Further Ideas

- **Regional map** of farms showing what is ripe right now.
- **Co-op dashboard:** what is ripening across Al Dhafra and where there is surplus.
- **"Adopt a palm":** a buyer reserves one palm's harvest for the season and sees it in the 3D farm. This fits well with the token.
- **Farm diary:** short voice stories outside harvest time (pollination, irrigation) to keep visitors engaged from January to June.
- **Honey and related products**, which the README mentions.
