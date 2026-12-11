---
name: h3-prompt-writing
description: Write MiniMax H3 video generation prompts for T2VA, I2VA, FL2VA, L2VA, and full-reference Ref2VA. Use when rewriting multimodal requests into H3 prompt structures, composing integrated_multimodal_description, overall_soundscape, and non_diegetic_music, aligning keyframes, or defining reference labels for images, videos, and audio. All rewritten content, including dialogue, lyrics, and visible scene text, is English.
compatibility: Portable to any agent that can read local files — no external API calls, MiniMax Hub tools, or proprietary runtime required. The agents/openai.yaml file only adds optional ChatGPT/Codex UI metadata; it does not restrict the skill to OpenAI agents.
---

# H3 Prompt Writing

## Workflow

1. Identify the input mode: T2VA, I2VA, FL2VA, L2VA, or full-reference Ref2VA.
2. For base text/keyframe modes, read `references/base-en.txt` and follow its final prompt structure.
3. For full-reference mode, read `references/ref-en.txt` and follow its six-section rewrite format.
4. Preserve exact field names, section order, labels, and timing notation from the selected guide.

## Base Modes

- T2VA: build the full audiovisual timeline from text.
- I2VA: start from the first frame and develop forward from it.
- FL2VA: describe the continuous path between the first and last frames.
- L2VA: infer a plausible opening and converge to the supplied last frame.

Use `integrated_multimodal_description`, `overall_soundscape`, and `non_diegetic_music` in the order shown in `references/base-en.txt`.

## Full-Reference Mode

Ref2VA rewrites use `subject_definitions`, `summary`, `retention_analysis`, `detailed_description`, `overall_soundscape`, and `non_diegetic_music` in that order. Reference labels stay consistent across all sections.

Read `references/ref-en.txt` for label rules, retention analysis, and complete examples.

## Output Rules

- Write every rewrite section in English. Dialogue, lyrics, and any visible scene text must also be English; translate non-English source meaning rather than preserving the original language. Proper nouns may retain their standard romanization.
- Describe each shot by composition, subjects, environment, actions, camera, sound, and the exact point where referenced content appears.
- Avoid plot summaries, unresolved reference labels, and timing that does not match the requested duration.

### Entity reference binding (hard — never an unbound character/scene)

The node passes flat `media_N` slots with no semantic labels. Declaring `__MINIMAX_H3_REF_N__ is <name>` in the header is not enough: the body must bind that reference the first time the entity appears, or the model will attach the wrong face/scene.

- Person: write `<Character> (matching __MINIMAX_H3_REF_N__)` at the first mention.
- Scene or prop: write `<scene/prop> from __MINIMAX_H3_REF_N__` at the first mention.
- Bind every declared image entity that appears in the body; do not describe its appearance again (identity comes only from the reference image).
- Voice references are handled by the dialogue voice lock rule, not here.

```text
Li Daya (matching __MINIMAX_H3_REF_1__) stands screen-left; a firewood bundle from __MINIMAX_H3_REF_4__ rests on her back. Lin Shiyin (matching __MINIMAX_H3_REF_2__) waits at the doorway.
```

### Reference sheets are never frames (hard)

Image references supply identity, space and prop appearance — their CONTENT must appear naturally in the story world. What must NEVER appear is the reference IMAGE FORMAT: white-background character turnaround sheets, front/side/back side-by-side views, scene contact sheets/grids, prop boards. Show the character and the courtyard from the reference, never the white sheet or grid layout they were presented in.

Do not write `<Picture N>` or any first/last-frame/keyframe anchor for a reference image unless the user explicitly supplied that image as a shot frame. In full-reference mode bind the subject with `matching __MINIMAX_H3_REF_N__` / `from __MINIMAX_H3_REF_N__` and describe only the live scene. If a prompt would reproduce the reference sheet itself, rewrite it so the character, courtyard, or prop appears naturally inside the filmed scene instead.

### Visible-only image references (hard — offscreen speakers use voice assets)

Only characters who actually appear in the frame may be submitted as character image references. A speaker heard through a wall, from another room, or from offscreen must NOT be added to `character_ids` / the storyboard `characters` array: H3 often treats the first image reference as the main on-screen subject, so that face image can replace the real visible character. Bind that speaker through a standalone voice asset in `audio_ids` / the storyboard `audios` array instead.

Number flat references in this fixed order: **visible characters → scene/prop images → voice assets**. An offscreen speaker has a voice reference but no image reference, and is bound only by the dialogue voice-lock phrase.

`character_ids` → `scene_ids` → `prop_ids` order must match that header numbering exactly. The main visible subject must be the first character image (`REF_1`); putting a secondary character first silently swaps faces even when the prompt text reads correctly.

```text
__MINIMAX_H3_REF_1__ is Mara, __MINIMAX_H3_REF_2__ is the wall, __MINIMAX_H3_REF_3__ is the voice of Elena.
Mara (matching __MINIMAX_H3_REF_1__) presses her ear to the wall from __MINIMAX_H3_REF_2__. Offscreen in Elena's voice from __MINIMAX_H3_REF_3__: <d>[English] Keep it quiet.</d>
```

### Dialogue voice lock (hard — never an unattributed spoken line)

Every spoken line must be immediately preceded by an explicit speaker-voice phrase. Write `in <Speaker>'s voice from __MINIMAX_H3_REF_N__` using that speaker's declared voice reference, or `in <Speaker>'s voice` when no voice reference was declared. For narration, write `Narration carried by __MINIMAX_H3_REF_N__` before the line. Put this phrase outside `<d>` / before the 「...」 line, and repeat it for every line — including consecutive lines by the same speaker. Timbre adjectives alone (`mild and hurried`, `a dry voice`) are NOT sufficient: they do not tell the model which reference voice to use, and the listener cannot tell who is speaking.

```text
Elena, still facing the crate, says quietly over her shoulder in Elena's voice from __MINIMAX_H3_REF_5__: <d>[English] Keep it quiet, don't break the master's inkstone.</d>
Mr. Hale steps into frame and calls across the courtyard in Mr. Hale's voice from __MINIMAX_H3_REF_6__: <d>[English] Elena, where is the water ladle?</d>
```

### Action continuity (hard — video models fail on compressed actions)

Write every physical action as a **visible three-phase chain**, each phase in its own clause with an explicit subject and body part:
1. **Anticipation** (preparation / weight shift / reach),
2. **Contact or execution** (the actual movement or touch),
3. **Result and reaction** (what changed in the frame and how the character's body responds).

Rules (all mandatory):
- Never compress an action into one summary sentence ("She examines the room", "He thinks it over", "They argue"). Replace it with the visible body movements.
- The **exit posture and screen position** at the end of one moment must be the **exact entry posture** of the next. State screen-left / screen-right and the body part (e.g. "her right hand still on the banister at screen-right").
- **Zero pronouns for action continuity:** no "he continues", "she does the same", "same as above", "previous shot". Restate the character name and body part every time.
- **Never replay a completed action** — advance to its consequence. A finished action that appears again in a later shot breaks continuity.
- Anchor every dialogue line to a visible body movement or facial expression inside the same moment; a bare dialogue exchange with no physical anchor is a failure.
- For multi-phase action longer than one shot, split at a phase boundary and carry the exit posture into the next shot's first clause.

### Combat / VFX shots — load the tier skill first

This skill owns the H3 **format only**. When the shot is a fight, duel, chase, group battle, supernatural clash, transformation, or on-screen impact VFX, decide the tier before writing the prompt and load that skill first; it is the authority for fight choreography and VFX rendering:

- R1 realistic (fists, MMA, gunfire, car chase, no supernatural power) → `skill("sd-real-engine")`
- R2 physical / physical-supernatural hybrid (sword duel, werewolf claw-and-bite, vampire super-strength) → `skill("sd-combat-engine")`
- R3 magic / high-fantasy VFX (witch spell, hex, ritual, elemental blast, large transformation VFX) → `skill("sd-xuanhuan-engine")`

Western supernatural defaults: werewolf = R2 bestial physical with a visible transformation chain; vampire = R2 superhuman close-quarters with blood/bat-swarm effects as a rendering layer; witch/coven = R3 spellcasting with Western-folklore props. A magic-driven werewolf/vampire fight is R3. Then apply this skill's H3 format to the combat content. Never write generic particles, "standing and glowing", subtitles, BGM, or watermarks.

For any hand close-up inside a combat shot (spellcasting, a weapon grip, a claw reach, finger-tip energy), also load `skill_reference("sd-combat-engine", "hand-gesture-anatomy-lock.md")`. Spell out all five fingers geometrically and mask the folded-knuckle overlap with a thin light filament; one hand configuration per shot. Never write a bare label such as "casts a spell with her hands" — that is the direct cause of extra fingers and twisted hands.

## Tips for Better Results

## Duration and timeline (anti-slow-motion hard rule)

- The 4–10 second range is only the allowed boundary, NEVER a target. Always use the SHORTEST duration that honestly fits the visible content. A single simple action (a glance, a hand lowering, a slap, a short reaction) takes about 2–4s; a short dialogue line takes about as many seconds as the line needs at a natural speaking rate. Most shots should land in 2–5s; never pad a small action to reach 7–10s.
- Do not stretch time to fill a pre-assigned duration. If the content only supports 3 seconds, write a 3-second timeline with a 3-second `duration` — never write `0-3s / 3-6s / 6-9s` with added "breath, gaze, reaction" filler to manufacture 9 seconds. Invented filler beats are the direct cause of 0.5x-speed slow motion.
- Allocate the timeline by action density: one visible action phase gets one short interval (typically 0.5–2s). Multiple phases inside a shot are separate short intervals, not evenly divided slices. Intervals must be contiguous, start at 0, and end exactly at `duration`.
- Use the natural speaking rate when timing dialogue: English ≈ 2.5–5.5 words/second, Chinese ≈ 4–5 characters/second. A short line of 8–15 English words needs roughly 2–4s, not 8–10s.
- Anything whose natural content exceeds 10s must be split into two consecutive shots, each with its own prompt and timeline.
- The video prompt's own time markers (e.g. `0-3s:`, `3-5s:`) must end exactly at the shot's `duration` and match `sub_shots` intervals. The renderer ignores these markers and sends only `seconds = duration` to H3, so a prompt that still describes 0-10s while the shot is 3s gives the model conflicting pacing instructions — it tries to fit a 10s plan into 3s, producing rushed or garbled action. When duration changes, rewrite the prompt markers too; never leave stale markers from an older, longer duration.
- Keep reference labels consistent (e.g. `<Picture 1>`, `<Video 1>`, `<Audio 1>`) across every section.
- Prefer concrete visual and audio details over abstract words like "cinematic" or "beautiful".
- When using keyframes (I2VA / FL2VA / L2VA), clearly state how the first and/or last frame connects to the timeline.
