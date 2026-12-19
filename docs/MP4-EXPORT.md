# Standalone MP4 export

**Prepared only. The MP4 has not been rendered. Wait for the user's confirmation before running a command with `--render`.**

The exporter turns the current Anna film into a standalone H.264/AAC MP4. It reads the same scene durations, voice recordings and sound cues as the app. Updated pronunciations and future film edits are picked up automatically. No AI API calls or new narration generation are part of export.

## Checks that do not create a video

From `platform/`:

```sh
npm run video:check
npm run video:test
```

Running `npm run video:export` without `--render` also performs checks only. These commands check prerequisites, source audio files, timing, and output settings. They do not capture frames or render an audio track.

Requires Node 24+, FFmpeg/ffprobe with H.264 and AAC support, and Google Chrome or Playwright Chromium. Set `CHROME_PATH` for a nonstandard browser installation, or install Chromium with `npx playwright install chromium`.

## After confirmation

```sh
cd platform
npm run video:export -- --render
```

Default output: `output/video/nakhlati-demo.mp4`, relative to the repository root. Defaults are 1920×1080, 30 fps, H.264 video, AAC stereo audio and fast-start metadata for browser playback. Generated output is already covered by the repository's `/output/` ignore rule.

Optional settings:

```sh
npm run video:export -- --render --size 1280x720 --fps 30 --output output/video/nakhlati-demo-720p.mp4
```

Existing output is protected. Use a different filename, or explicitly pass `--overwrite` when replacing an approved previous export.

## What the script does when rendering is approved

1. Builds the current app and starts a temporary local static preview.
2. Opens a fresh browser context and warms the grove, images and fonts.
3. Builds a soundtrack from the existing recordings and shared effect-synthesis function. This avoids silent recordings: Playwright's ordinary page-video recording does not supply this soundtrack.
4. Uses Playwright's controlled clock to advance the actual film frame by frame, including the grove. CSS animation progress is advanced separately so it follows the export clock too.
5. Pipes screenshots directly to FFmpeg, with the existing playback controls and interactive ending buttons hidden only in the export browser.
6. Checks the finished MP4's codecs, dimensions and duration, then publishes the file. Temporary audio and incomplete MP4 files are cleaned up.

The live demo's appearance and controls are not changed by the exporter. `src/film/timeline.ts` is shared by the film and exporter, and `scheduleEffect` in `src/film/sound.ts` provides identical effect synthesis for live and offline audio.

## Validation status

The app build, argument/header/timeline tests, and check-only preflight are checked during setup. Actual MP4 encoding, visual quality and end-to-end A/V synchronization must be reviewed after the first authorized render. No video or audio export was run during preparation.

Clock behavior follows [Playwright's clock documentation](https://playwright.dev/docs/clock). The clock is installed before loading the app, as required by that API.
