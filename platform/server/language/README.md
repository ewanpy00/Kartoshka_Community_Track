# Generic language and speech workflows

Reusable server-side workflows for arbitrary text and recordings. Language rendering runs independently of harvest extraction. The caller selects a target language, dialect, pronunciation accent and a predefined voice. Model calls use OpenRouter.

The complete workflow is:

```mermaid
flowchart LR
    source[Text or audio] --> transcript[Original text or STT transcript]
    transcript --> translation[Translate into target language and dialect]
    translation --> optional{Generate audio?}
    optional -->|No| text[Return translated text]
    optional -->|Yes| speech[Gemini TTS with accent and voice directions]
    speech --> result[Return translated text and WAV audio]
```

## Configuration

Set these server-only variables in `platform/.env.local`:

```dotenv
OPENROUTER_API_KEY=your-key
OPENROUTER_TRANSCRIPTION_MODEL=microsoft/mai-transcribe-2
OPENROUTER_TEXT_MODEL=openai/gpt-5.4
OPENROUTER_TTS_MODEL=google/gemini-3.8-flash-tts
OPENROUTER_TTS_VOICE=Kore
```

`OPENROUTER_HARVEST_MODEL` still selects the separate domain extraction model. The generic translation model is selected by `OPENROUTER_TEXT_MODEL`.

The settings have distinct meanings:

| Setting | Meaning | Example |
| --- | --- | --- |
| language | Target language | `ar`, `en`, `hi` |
| dialect | Target vocabulary and phrasing | `ar-EG`, `ar-AE` |
| accent | Spoken pronunciation direction | `Egyptian Arabic`, `British English` |
| voice | Predefined TTS voice identity | `Algenib` |
| delivery | Optional voice age, timbre and pacing directions, up to 1,000 characters | Elderly Emirati man, calm and gently gravelly |

The provider infers spoken language from the translated text and delivery directions. Dialect and accent are requested through model instructions. Listen to samples with native speakers to evaluate pronunciation.

## Development API

Start Vite with `npm run dev` from `platform/`. All endpoints use POST with JSON and return JSON. The adapter is for local development and has no authentication. The engine can be imported into a future application server without Vite.

| Endpoint | Body | Result |
| --- | --- | --- |
| `/api/language/render` | `source`, `target`, optional `generate_audio` | Full text/audio workflow |
| `/api/language/transcribe` | `source` | `{ "text": "..." }` |
| `/api/language/translate` | `text`, optional source language/dialect, `target` | `{ "text": "..." }` |
| `/api/language/speech` | `text`, `target` | Base64 WAV and audio metadata |

### Full workflow

```json
{
  "source": {
    "text": "مرحبا، كيف حالك اليوم؟",
    "language": "ar",
    "dialect": "ar-AE"
  },
  "target": {
    "language": "ar",
    "dialect": "ar-EG",
    "accent": "Egyptian Arabic",
    "voice": "Kore"
  },
  "generate_audio": true
}
```

For an audio source, replace `source.text` with `source.audio` containing `{ "data": "RAW_BASE64", "format": "wav" }`. Supply exactly one of text or audio. The same source language and dialect hints may be provided. Audio input is limited to 10 MB and effective text to 4,000 characters. Longer content should be split by the caller. Set `generate_audio` to false or omit it for text only.

The result contains `source_text`, `translated_text`, `target`, `audio`, `status`, and `speech_error`. Audio contains `data` (base64), `format: "wav"`, `mime_type: "audio/wav"`, `model`, and `voice`.

If translation succeeds but TTS fails, the result has `status: "speech_failed"`, the source and translated text, an error, and `audio: null`. Retry `/speech` with the existing translated text. This avoids retranscribing or translating again. A failed transcription or translation returns an error instead of a successful workflow response.

### Try and save a playable file

Run this from any directory while Vite is running on port 5173. It uses paid OpenRouter translation and speech calls.

```sh
python3 - <<'PY'
import base64
import json
from pathlib import Path
from urllib.request import Request, urlopen

body = {
    "source": {"text": "مرحبا، كيف حالك اليوم؟", "language": "ar", "dialect": "ar-AE"},
    "target": {"language": "ar", "dialect": "ar-EG", "accent": "Egyptian Arabic", "voice": "Kore"},
    "generate_audio": True
}
request = Request(
    "http://localhost:5173/api/language/render",
    data=json.dumps(body).encode(),
    headers={"Content-Type": "application/json"},
    method="POST"
)
result = json.load(urlopen(request, timeout=240))
print(result["translated_text"])
if result["audio"]:
    destination = Path("translated-speech.wav")
    destination.write_bytes(base64.b64decode(result["audio"]["data"]))
    print("Saved", destination.resolve())
else:
    print(result["speech_error"])
PY
```

This workflow is stateless. It returns generated audio in the response, and the example saves it to disk. The calling application controls storage, publication and audience handling.

## Verification

```sh
npx tsc -p tsconfig.node.json --noEmit
node --test server/harvest/*.test.ts server/language/*.test.ts
```

[OpenRouter speech API and Gemini delivery controls](https://openrouter.ai/docs/guides/overview/multimodal/tts)
