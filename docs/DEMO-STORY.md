# Anna's Nakhlati demo

The film has two parts that never mix: first the story, told on two phones, then a short tour of the real app pages where Anna finds each feature.

## Part 1 · The story

1. **The problem.** At Liwa Festival, Anna buys dates from Salem, a farmer in Al Dhafra. When the festival ends they lose touch: he talks in Emirati Arabic voice notes, she reads English, and in July nobody tells her the dates are ripe.
2. **Connection.** December: she scans the family's token and follows them.
3. **Updates.** March: Salem records a voice note. It reaches Anna's Farms I follow, in English.
4. **Customer.** July: Salem says the Barhi is ripe. Anna hears it in English and orders 5 kg for delivery; the order reaches Salem on WhatsApp, in Arabic.
5. **Her own palm.** She adopts a Barhi palm. Salem approves with one tap, and her share of its dates is set aside every harvest season.
6. **What's new.** Salem never leaves WhatsApp. Farm shops and adopt-a-tree schemes expect the farmer to type and run a website in one language; here his voice notes run updates, orders and palms, and each buyer reads in their own language.

Translation is by language **and dialect**: Salem speaks the Emirati dialect, and each follower reads and listens in their own (English for Anna, Egyptian Arabic or Hindi for others).

The judging criteria are named where they fit the story: **a real problem in Al Dhafra** with **clear users** (the problem card), **a new approach** (the WhatsApp card), and **who runs it, what it costs and who benefits** (the outro). Evidence from real users is not claimed in the film; add it only with real feedback.

## Part 2 · Inside the app

"Now, a quick look at the Nakhlati app": four real pages, one feature each, numbered 1 of 4 to 4 of 4.

1. Farms I follow: Salem's updates to read and replay.
2. The farm page: what is ready, and Adopt a palm.
3. Her palm's page: its stage, Salem's notes and her share.
4. The illustrated 3D grove: the path to the Barhi palms, with the harvest update beside the tree.

The outro sums up her year (follows, hears updates, orders, collects her palm's share) and ends with Explore the app and Watch again.

The welcome-screen and header play buttons unlock Web Audio and start the film with one click. Direct visits to `#/film` retain a play button so browser autoplay rules are respected. After the film the full-size Explore the platform action opens the same family page shown in the story, so a fresh visitor has a familiar starting point. The film uses sample families and data, labelled throughout. There is no asserted follower count.

The embedded buyer pages are the same React components as the site. Preview-only props supply Anna's example follow without changing or persisting the viewer's real follows. The grove has an embedded mode that does not open another fullscreen modal. Other site behavior stays the same.

## Editing and audio

Scenes, words and minimum timings live in `platform/src/film/script.ts`. Narration text and measured clip durations live in `narration.json`. Scene endings include a short reading beat and cannot cut off the last spoken line. The established phones, WhatsApp animation, colors, festival imagery, sound effects and Emirati farmer recordings are reused.

The updated narrator is generated through the existing OpenRouter speech engine, with the Kore voice. To regenerate changed lines using locally configured credentials:

```sh
node platform/scripts/generate-film-narration.ts
```

No key is included in the browser or the generated files. The generator resumes from unchanged cached lines. Listen to the exported clips and check their timing whenever text changes.

## Character illustration

Asset: `platform/public/img/film/salem-anna.webp`. Created with the built-in image generator. The original generated image is retained outside the project; the site uses a compressed WebP. Both people are fictional illustrations.

Clothing references: [Experience Abu Dhabi national dress](https://visitabudhabi.ae/en/faqs) and [Emirati Traditional Costumes Display](https://www.cpo.gov.hk/activity/en-aecp-2023-exhibition-uae/).

## Final illustration prompt

Two separate full-body character illustrations side by side on a plain warm ivory #faf5ed background, no scenery, no text, wide canvas. Left half: Salem, a warm older Emirati date farmer from Liwa, natural tan skin, short grey beard, accurately dressed in a white ankle-length EMIRATI kandura with collarless neckline and a small white tassel at the chest, white ghutra draped over shoulders held by a black doubled agal cord, simple brown sandals. No bisht, no turban, no Saudi red checked headdress. He holds a smartphone casually and gestures kindly. Right half: Anna, friendly adult woman visiting Liwa from Dubai, shoulder-length brown hair, modest rust-red loose long-sleeve blouse, cream wide-leg trousers, flat shoes, small woven shoulder bag, holding a phone. Both standing upright, facing slightly inward, equally sized with substantial whitespace between and around them, whole figures completely inside each half. Tasteful editorial cartoon with soft grain, restrained warm terracotta, date-brown and sage colors, simple expressive faces, sophisticated hand-drawn rounded forms. Not photorealistic, not 3D, not anime, not caricature; retain dignity and accurate clothing. Match a premium cream-and-terracotta heritage farm website. Each figure occupies at most 70 percent of their half width, with heads at same height, shoes at same baseline. No letters or logos.

## Story refinement: app, voice and place

The narration uses **app**. Arabic names are supplied to TTS as Arabic text: سالم، نخلتي، ليوا، الظفرة، برحي. The displayed captions retain the English spellings and Anna stays unchanged. The generator stores `spokenText` and a pronunciation signature in the manifest, so corrections regenerate the affected recordings instead of silently reusing the old take. Speech is generated through OpenRouter; the farmer's existing Emirati recordings are preserved.

When Salem sends the note, the real Farms I follow component appears beside his chat with that specific update. July's note replaces the earlier post with the Barhi harvest. An English reading of that update is actually played during Anna's listening moment; this is a generated example for the film, not a claim that every existing recording in the app has already been translated. The read-only preview supplies the matching English clip to the same harvest-card player, without changing saved reader data.

Anna then opens the family page with more time to read it. In the grove, the camera moves from the entrance along the path and the matching Barhi update opens beside the tree. This is presented as recognising the place behind Salem's voice, rather than as a feature list.

The opening character sheet is now composited as transparent cutouts in front of the festival stall. Asset: `platform/public/img/film/salem-anna-cutout.webp`. The source was edited with the built-in image generator, with transparency retained in WebP.

### Background-removal prompt

Edit the provided illustration. Remove ONLY the warm ivory background completely and make it truly transparent. Preserve both full-body characters exactly: Salem on the left in his accurate white Emirati kandura, ghutra and black agal, Anna on the right in her terracotta blouse and cream trousers. Preserve faces, hands, phones, clothing, proportions, illustration style, placements, spacing, whole heads and feet, and the same horizontal canvas/aspect ratio. No new backgrounds, no rectangles, no shadows baked into the background, no text. This must be two clean character cutouts in one transparent PNG for compositing over a festival-stall illustration.
