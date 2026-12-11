# ComfyUI MiniMaxH3Easy Node Adapter

This project does not call the official MiniMax API directly. It runs Ref2VA through the local ComfyUI `MiniMaxH3Easy` node (`mode=reference`, `reference_mention_mode=index`). Two adaptations are required.

## 1. Reference tags: official → node placeholders

The official six-section format uses `<Subject N>` / `<Picture N>` / `<Audio N>` / `<Video N>`. This node recognizes only flat `__MINIMAX_H3_REF_N__` placeholders (`N` starts at 1).

`N` follows the upload order of `assembleShotReferences`: character images, scene images, prop images (in the shot's reference order), then `voice_ref` audio for **characters with spoken lines**, then explicit `audio_ids` (≤3 audio segments per shot). Only **visible** characters belong in the image block. Therefore:

- First reference image → `__MINIMAX_H3_REF_1__`, second → `__MINIMAX_H3_REF_2__`, and so on.
- Voice audio follows the images, for example `__MINIMAX_H3_REF_3__` after two images. No audio tag for silent characters.
- **Offscreen / through-wall speakers are voice assets only.** Do not put their face image in `character_ids` or the storyboard `characters` array: H3 often anchors the first image as the on-screen subject. Put the matching voice asset in `audio_ids` / `audios` and give it a voice reference tag after the visible images.
- **`character_ids` → `scene_ids` → `prop_ids` order must match the header numbering.** The main visible subject is always `REF_1`; a secondary character in the first slot swaps faces even when the prompt text looks correct.

**Never mix formats:** once `__MINIMAX_H3_REF_N__` is used, do not use `<Picture N>` / `<Subject N>` / `<Audio N>` in the same prompt.

## 2. Six-section → flat prompt

The node's `prompt` field accepts **one flat English prompt**, not six JSON sections or multiple headings. Compress the official six sections into one paragraph:

1. Open by naming the references: `__MINIMAX_H3_REF_1__ is Lin Mo, __MINIMAX_H3_REF_2__ is the library, __MINIMAX_H3_REF_3__ is Lin Mo's voice.`
   **Identity only for characters:** the reference line states only "`__MINIMAX_H3_REF_N__` is [character name/identity]". Never copy age, facial features, face shape, hairstyle/hair colour, skin tone, build, outfit, shoes, accessories, material, pattern, or palette from upstream descriptions or `bible.md`. Scenes, props, and environments may be described normally. For cross-shot consistency write "match the appearance in `__MINIMAX_H3_REF_N__`" instead of restating appearance.
2. Describe the whole timeline (0–Ns): composition, subject positions and actions, environment and lighting, camera movement, and sound. **Entity binding (hard): the first time each declared image reference appears in the body, bind it — `<Character> (matching __MINIMAX_H3_REF_N__)` for a person, `<scene/prop> from __MINIMAX_H3_REF_N__` for a scene or prop. An unbound named character/scene makes the model pick the wrong media slot; do not restate appearance.**
3. Dialogue: write what each speaker says in English inside quotation marks, carried by `voice_ref`, never as on-screen subtitles. **Voice lock (hard): immediately before every spoken line, name the speaker's voice with `in <Speaker>'s voice from __MINIMAX_H3_REF_N__` (or `in <Speaker>'s voice` when no voice ref was declared); for narration use `Narration carried by __MINIMAX_H3_REF_N__`. Repeat it on every line, including consecutive lines by the same speaker. A bare line or a line with only a timbre adjective is a failure — the listener cannot tell who is speaking.**
4. Close with quality and consistency constraints.

## 3. Hard constraints

- The entire prompt is English, including dialogue, lyrics, and any visible scene text.
- Duration matches the shot's `duration` (use the shortest natural length, typically 2–5s; hard max 10s per shot). Any time markers written in the prompt (`0-Ns:`) must end exactly at that `duration` and agree with `sub_shots`; the renderer sends only `seconds = duration`, so stale longer markers conflict with the real output length.
- Be concrete and executable; avoid empty words such as "cinematic" or "beautiful".
- **No text, subtitles, watermarks, logos, slogans, or signatures in the frame.** Dialogue is voice only.
- Reference tag order matches actual references; no unused tags. Visible characters supply image tags; speaking characters supply voice tags; offscreen speakers supply voice tags only and never an image tag.
