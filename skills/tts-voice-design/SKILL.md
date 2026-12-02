---
name: tts-voice-design
description: Write English voice parameters for the Qwen3-TTS voice-design workflow. Use when designing a distinctive voice sample (`voice_ref`) for a comic-drama character, producing a short English `text` line and an English `voice_description`. Outputs text and voice_description.
---

# Voice Design (Qwen3-TTS)

Design one distinctive English voice sample per speaking character for later use as `voice_ref` in video generation.

## Inputs

- The character's `voice` entry in `bible.md` (English).
- The character's dialogue style in the chapter: age, gender, personality, and emotional baseline.

## Prerequisite: asset `voice_desc`

Before voice design, the character asset must carry an English `voice_desc`: gender + age group + timbre, for example `young adult male, deep resonant voice`.

- If `create_asset` was called without `voice_desc`, patch it with `update_asset(asset_id, { voice_desc })`. `design_voice` relies on it to avoid wrong-gender or wrong-age voices.
- `voice_desc` is not `description`: `description` is appearance for text-to-image; `voice_desc` is voice for TTS. Never mix them.

## `text` (narration sample · short self-introduction)

Write one colloquial English self-introduction of about **8–15 words (~5 seconds)** that fits the character's tone. Example: `Hi, I'm Sophie. I love quiet afternoons and warm light.` The wording itself must carry personality (word choice, rhythm, attitude), not just neutral information — a stern housekeeper and a teasing friend introduce themselves in visibly different English.

Do not paste a long speech, plot summary, or description. Overlong text produces an overlong voice sample.

## `voice_description` (voice description · no length limit)

Describe the target voice in English in as much detail as needed: gender + age group + timbre (bright / deep / hoarse / clear / warm) + pace + emotional tone + accent/style. Example: `young adult male, deep and gentle voice, slow pace, calm bookish tone with a faint hint of amusement`.

### Personality-driven voice (hard — generic voices are a failure)

A voice must sound like **this character**, not a generic demographic. Derive the voice from the character's personality, role, and emotional baseline (from `bible.md` and the asset `description`), and write concrete, audible behaviors across these dimensions:

- **Timbre & texture:** bright / deep / breathy / reedy / raspy / resonant / nasal / hollow / hoarse — name the physical quality, not just "nice voice".
- **Pace & rhythm:** fast / clipped / unhurried / deliberate / trailing off; where the character pauses, rushes, or draws out a word.
- **Articulation & accent:** crisp consonants / mumbled / over-precise / city-casual / old-fashioned drawl / bureaucratic nasal edge; keep it consistent with the character's background.
- **Emotional baseline & attitude:** the default stance the character speaks from (wry, wary, officious, warm, haunted, stern, teasing) and how it leaks into the voice even in neutral lines.
- **Signature vocal habits:** e.g. a dry sniff of disapproval, a nervous half-laugh, an echo that lags behind a ghost's words, a salesman's courteous upward inflection, a child's wary whisper. These are what make two young women sound distinct.
- **Spectral / non-human texture:** for ghosts and non-humans, describe the specific effect (hollow echo, cool airy layer, metallic resonance) — never just "ghost voice".

Bad: `young adult female, clear voice`. Good: `young adult female, clear dry contralto, medium pace with a slight delay before replies, low-key and faintly tired, natural American accent, a wry half-smile audible in the tone, sarcasm tucked under otherwise polite words`.

## Output and tool usage

For each character return `{"text":"...","voice_description":"..."}`, then call `design_voice(asset_id, text, voice_description)` to generate the sample (stored as the project's `voice_ref`). Call `design_voice` for multiple characters consecutively to avoid reloading the image-generation workflow.

## Constraints

- Match the voice to the character's age, gender, and personality; differentiate characters clearly.
- `voice_description` must be English, concrete, and specific; avoid vague words such as "nice voice".
- **Always include gender and age group** (for example `young adult male`, `older woman`). Missing these makes TTS default to a young female voice.
