# Harvest engine

Server-side recording → transcription → extraction → review → approval → translation.
All new model calls use OpenRouter. The UI can be connected later through the development API or by importing `HarvestEngine` into an application server.

## Configuration

Copy `platform/.env.example` to `platform/.env.local`. Set `OPENROUTER_API_KEY`, `OPENROUTER_TRANSCRIPTION_MODEL` and `OPENROUTER_HARVEST_MODEL` to models available in your account. The transcription model must support `/audio/transcriptions`. The harvest model must support strict JSON-schema responses. Model selection is explicit so quality and cost can be evaluated with real farmer recordings.

The configured text model is `openai/gpt-5.4`, used for extraction and buyer translations. It supports strict JSON-schema output on OpenRouter. Selection was informed by the Structured Output Benchmark text results (99.9% JSON pass rate and 82.5% field-value accuracy among the evaluated models), plus a local Arabic harvest smoke check. Those results do not establish a universal winner or Emirati-domain accuracy. Generic translation and optional speech generation are available separately through [the language workflows](../language/README.md), using `google/gemini-3.8-flash-tts` for generated audio.

Start the existing development server with `npm run dev` from `platform/`. Credentials are read on the server. Restart after changing configuration.

## Endpoints

All POST bodies use `Content-Type: application/json`.

| Method | Path | Input or result |
| --- | --- | --- |
| POST | `/api/harvests` | Create and process a recording or transcript |
| GET | `/api/harvests/:id` | Retrieve its saved source, status and revision history |
| POST | `/api/harvests/:id/process` | Retry, optionally with `corrected_transcript` |
| POST | `/api/harvests/:id/approve` | Approve `{ "revision": 1 }` after review |
| POST | `/api/harvests/:id/translations` | Translate using `{ "language": "ar", "dialect": "ar-EG" }` |

Example transcript input for testing extraction independently of speech recognition:

```json
{
  "request_id": "liwa-note-001",
  "farm_id": "oasis",
  "recorded_at": "2026-12-10T09:00:00+04:00",
  "timezone": "Asia/Dubai",
  "language": "ar",
  "dialect": "ar-AE",
  "transcript": "عندي رطب خنيزي هالأسبوع، والكمية محدودة."
}
```

For a recording, replace `transcript` with `audio`:

```json
{
  "audio": {
    "data": "BASE64_ENCODED_AUDIO_BYTES",
    "format": "wav"
  }
}
```

The audio example is a fragment of the complete create request. Include the same farm, request and recording metadata. Audio must be raw base64 without a data-URI prefix, up to 10 MB. Supported container labels are `wav`, `mp3`, `flac`, `m4a`, `ogg`, `webm`, `aac`; the chosen provider must support the supplied format. If both audio and a transcript are supplied, the transcript is treated as supplied original text and transcription is skipped.

Use the same `request_id` when retrying the same submission. Repeating a create returns the existing record without another model call. Reusing that ID with different input returns 409. To retry failed processing, call `/process` with `{}`. To correct the transcript, submit `{ "corrected_transcript": "..." }` to `/process`. Corrections are retained even if extraction fails, and the original transcript remains available.

## Stored information

`source` retains original audio, transcript and supplied language/dialect hints. Each successful extraction adds a numbered revision containing the effective transcript, detected language/dialect, harvest items and clarification issues. Products and varieties are open-ended strings, allowing produce beyond the current date-variety demo. Each item contains product, variety, original name, stage, availability, quantity, timing, optional price and fulfillment information, and a source quote.

Missing values remain null or unknown. Relative timing retains the farmer's wording and interpretation alongside recording time and timezone. It must be interpreted for freshness when the future buyer interface is connected. Approval records review of an update; it does not guarantee stock remains available indefinitely.

Processing status is separate from availability. Every successful extraction enters `review`. Approval requires the latest revision and no outstanding issues. Resolve issues by correcting or expanding the transcript and processing again. Empty, unrelated, or uncertain results cannot be approved. Model JSON is checked locally, and source quotes must occur in the effective transcript. Schema failures receive one retry. These checks do not establish factual correctness; the reviewer should compare the result with the recording.

Translations use the latest approved transcript and harvest facts, preserving variety names and ripeness distinctions. Results are cached by revision, target language and target dialect. Reprocessing revokes approval. Older translations stay in history and are never served for a newer revision.

## Storage and deployment scope

The default development store is `platform/.harvest-data/`, excluded from Git. Each record is written as an atomic JSON file including base64 audio. Mutations are serialized within one engine instance, including duplicate submissions and translations. A failed record retains its source for retry. A restart interrupted during processing can be recovered through `/process`.

The Vite adapter is intended for local development and has no authentication. It exposes raw recordings through record retrieval. Before hosting it, attach farm ownership/authentication, a public approved-data view and shared transactional storage. Use one engine instance per storage directory in development. The API is available through the development server; a static Vite build does not host it. The existing prototype interpreter remains a separate legacy integration.

## Checks

From `platform/`:

```sh
npx tsc -p tsconfig.node.json --noEmit
node --test server/harvest/engine.test.ts server/harvest/openrouter.test.ts
```

Tests use a stub model client or mocked fetch, temporary storage, and no paid calls. They cover source preservation, idempotency, concurrent caching, retry, revisions, approval, multiple items, schema validation, evidence checks and OpenRouter request shapes.

API references used for the adapter:

- [OpenRouter transcription](https://openrouter.ai/blog/tutorials/transcription-on-openrouter/)
- [OpenRouter structured outputs](https://openrouter.ai/docs/guides/features/structured-outputs)

Model selection reference: [Structured Output Benchmark, text results](https://arxiv.org/html/2604.25359v1#S6.SS4).

## Product terminology

Extraction now uses the configurable [Arabic–English glossary](../../config/README.md) in `platform/config/terminology.json`. Product and variety IDs are constrained in the structured-output schema and verified against literal source evidence. `original_variety_name` preserves named unknown varieties. New revisions store the glossary version, content hash and missing terms. Unknown names stay null and block approval. Dates require a cultivar name; other products can omit a variety, but a stated unlisted variety needs clarification.

`HarvestEngine.clarify(id, messageId, transcript)` preserves the original transcript and the farmer’s answer, then creates a new extraction revision. It does not add new names to the glossary. After reviewing and configuring a new term, use the existing process endpoint to re-extract.
