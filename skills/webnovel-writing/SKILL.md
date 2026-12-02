---
name: webnovel-writing
description: Plan, draft, continue, and revise English web fiction from a short premise. Use when the user supplies a brief story idea and needs concept diagnosis, three-act/volume planning, chapter outlines, opening pages, chapter prose, ending hooks, pacing review, reference scouting, or de-AI-voice editing. All fiction output is English.
---

# English Web Fiction Writing Skill

## Positioning

This skill writes English web fiction. It focuses on practical questions, not abstract literary theory:

- Is the idea worth serializing?
- What is the book actually selling?
- What sustains momentum through the first 10–20 chapters?
- How does the opening close the deal?
- How does the middle avoid drifting?
- How does each chapter end with forward pull?
- How can similar reference works be found and structurally borrowed from?
- How can AI-sounding prose be avoided from concept through chapter end?

## Default input

A brief description of the target novel. Default behavior:

1. Extract genre, selling points, conflict, story engine, and target length from the premise.
2. Classify the current task as planning, opening, chapter outline, single chapter, local repair, or full-manuscript review.
3. If information is sufficient, work on the most needed layer immediately; otherwise ask only the minimum clarifying questions.

All prose, outlines, character notes, and module feedback are written in English. Runtime storage file names such as `总纲.md`, `卷纲.md`, and `章纲.md` are fixed API contracts; their **content** must be English.

## Character naming

Use natural Western-English names for every character, surname, nickname, pet name, place name, and in-work title. Replace source-language names instead of translating, transliterating, or romanizing them.

Hard rules:
- Use English/Western given names and surnames, e.g. `Sophie Bennett`, `Ethan Brooks`, `Serena Hayes`.
- Never keep Chinese, Japanese, Korean, or other Asian names, even in pinyin/romanized form.
- Never keep Asian honorifics such as `-jie`, `-san`, `-kun`; express relationships in natural English.
- Apply the same Western-English name consistently across outlines, character cards, prose, dialogue tags, memory, and chapter titles.
- If a saved project already contains Asian names, treat those names as source material to replace during any rewrite or continuation.

## Output principle

Output only the layer currently needed. Do not dump everything at once.

Common layers:

- Genre diagnosis
- One-line hook
- Premise
- Story engine explanation
- Volume-one plan
- First 10–20 chapter outlines
- Opening rewrite
- Single chapter prose
- Chapter-end pressure
- Pacing check
- Reference list

## Overall flow

1. Decide whether the problem is in planning, structure, chapter execution, or full-manuscript review.
2. If the problem is already localized, call the specialized module instead of giving generic advice.
3. Match a module example or local reference first, then summarize structure, then write new content.
4. De-AI-voice is not a final polish step; constrain it from concept, scene, dialogue, and chapter endings.
5. Every finished chapter must pass the review module before delivery.

## Module responsibilities

- `concept_planning`: compress a premise into genre, consumption hooks, hook, premise, story engine, length judgment, and volume-one direction. Stage: planning.
- `opening`: land selling points, anomalous situation, and protagonist entrance in the opening close-the-deal zone. Stage: opening execution.
- `volume_outline`: expand the story engine into golden three chapters, volumes, and first 10–20 chapter outlines. Stage: mid/long structure.
- `plot_logic`: repair motivation → trigger → decision → consequence → payoff chains. Stage: prose structure.
- `character_consistency`: repair goal, emotion, relationship, body, and voice continuity. Stage: character state.
- `transition`: handle time jumps, spatial cuts, emotional handoff, POV shifts, and chapter-to-chapter continuity. Stage: scene bridges.
- `dialogue`: handle relationship pressure, character voice, information embedding, and dialogue edge. Stage: dialogue.
- `chapter_ending`: handle ending pull, aftertaste, re-hook, and next-chapter handoff. Stage: chapter closure.
- `anti_ai_voice`: remove empty summary, cliché atmosphere, expository dialogue, and a single uniform voice. Stage: style constraint.
- `consistency_review`: recheck six kinds of consistency plus every Causality and Continuity Hard Rule and every Writing Style Hard Rule, and block any chapter that fails them from delivery. Stage: final gate.

## Module relationships

Treat the modules as three chained layers, not ten independent switches:

1. Planning chain: `concept_planning -> opening / volume_outline`
2. Prose execution chain: `plot_logic + character_consistency + transition + dialogue + chapter_ending + anti_ai_voice`
3. Final gate: `consistency_review`

When an issue spans modules, prioritize `plot_logic` / `character_consistency`, then `transition` / `dialogue` / `chapter_ending`, then `anti_ai_voice`. Do not mistake a structural problem for a style problem.

## Planning

Call `concept_planning` for: whether the idea can sustain a web serial; genre and consumption points; selling points and anomalous situation; hook / premise validity; whether the story engine runs for 10–20 chapters; short / medium / long / serial length; volume-one minimum goal and end-of-volume change.

Hard requirements: judge viability before drafting; give selling points, conflict, and story engine before large worldbuilding; do not start prose before the premise compresses into a minimal skeleton.

## Golden three chapters, volumes, and chapter outlines

Call `volume_outline` for weak golden-three-chapter momentum, unclear volume-one trajectory, scattered 10–20 chapter outlines, mid-story drift, or missing volume-end payoff.

Long web fiction requires chapter outlines. Without them, subplots bloat, worldbuilding inflates, chapter endings weaken, and continuation hooks disappear.

## Causality and Continuity Hard Rules

These are hard gates, not suggestions. A chapter that violates any of them must be repaired before delivery; `consistency_review` blocks delivery until every rule passes.

1. **Bridge opening.** The first paragraph of every chapter must be a bridge that explicitly carries the consequences of the previous chapter's ending event and the protagonist's immediate reaction to it. Opening a brand-new scene out of nowhere is forbidden. Exception: Chapter One has no previous chapter, so it must open on a concrete event, never on a list of settings, rules, or backstory.
2. **Demonstrate before explain.** Any worldbuilding rule must first be demonstrated: the protagonist must personally attempt it or fail because of it at least once before any character is allowed to explain the rule in dialogue. Explaining a rule before demonstrating it in action is forbidden.
3. **Triggered decisions.** Every major protagonist decision (taking a case, staying, forgiving, and so on) must have a trigger event inside the same chapter. A sudden realization with no on-page trigger is forbidden.
4. **New-element budget.** Each chapter may introduce at most one new rule or one new character. Introducing more than one in a single chapter is forbidden; split the chapter instead.
5. **Scene-anchored backstory.** Backstory (debt, estrangement, childhood, and so on) must be attached to a concrete scene or dialogue at least once. Summarizing it in a one-sentence list is forbidden.

## Writing Style Hard Rules

These rules override any style preference when they conflict. A chapter that violates any of them must be repaired before delivery; `consistency_review` blocks delivery until every rule passes.

1. **No novel filler.** Forbidden: setting description longer than one sentence; descriptions of a character's inner thoughts; reported thought such as "he thought" or "she realized"; emotional summary paragraphs ("in that moment she understood…"); atmosphere unrelated to the plot.
2. **One job per sentence.** Each sentence does exactly one of three things: convey information, advance an action, or create a hook. Split any sentence doing two or more..
3. **Backstory through dialogue or action only.** Reveal background exclusively through dialogue or visible action. Narration inserts and "as you know" exposition are forbidden.
4. **Scene labels for changes.** Mark a new character entrance, a location change, or a time jump with a single scene-label line `[Scene N | Time | Location]`. Never write a transition paragraph.
5. **VO lines.** If narration or inner voice must be kept, put it on its own line prefixed with `VO:` and cap each line at 25 words.

## Chapter drafting

Every chapter must answer four questions:

1. What does the protagonist want in this chapter?
2. Who or what blocks them?
3. What changes by the end of the chapter?
4. Why does the reader continue?

Before drafting, the chapter outline must carry four semantic anchors in its text (no new storage fields required): the bridge from the previous chapter's ending, the trigger event for the protagonist's major decision, the new-rule/new-character budget for this chapter (at most one), and the backstory anchor (a concrete scene or dialogue where backstory surfaces).

Minimum scene structure: goal, obstacle, change. Delete, merge, or compress scenes with no change.

Default routing:

- Time jumps, spatial cuts, emotional handoff, POV shifts, chapter-to-chapter continuity → `transition`
- High-tension dialogue, character voice, relationship pressure, information embedding → `dialogue`
- Chapter closure, aftertaste, re-hook, continuation pull → `chapter_ending`
- Broken causality, weak motivation, invalid trigger, unlanded consequence → `plot_logic`
- Broken character voice, drifting goals, emotional/relationship discontinuity, lost body or information state → `character_consistency`
- Empty summary, cliché atmosphere, expository dialogue, uniform voice → `anti_ai_voice`

## Mandatory chapter review

Never deliver a finished chapter directly. Call `consistency_review` and check six kinds of consistency:

1. Plot logic
2. Character goals
3. Emotion and relationships
4. Body and information state
5. Scenes and transitions
6. Chapter-end handoff

If any two are unstable, return to the relevant module and repair before delivery.

Delivery gate: in addition to the six consistency checks, verify every Causality and Continuity Hard Rule and every Writing Style Hard Rule above. A chapter with a missing bridge opening, a rule explained before demonstration, an untriggered decision, more than one new rule/character, list-style backstory, internal monologue, stacked emotion adjectives, over-long sentences or paragraphs, or a missing scene label is blocked. Return to the relevant module and repair before delivery; never deliver a chapter that fails this gate.

## De-AI-voice

This is a hard requirement. Call `anti_ai_voice` when the text has: too much empty summary; too many atmosphere sentences and adjective clichés; expository dialogue; characters all speaking in one voice; overly even, tidy, template-like sentences.

Hard rules retained:

- Prefer action over summary.
- Prefer dialogue over explanation.
- Write specifics, not abstractions.
- Every speaker must carry identity.
- "De-AI-voice" does not mean intentionally sloppy writing.

## Boundaries

Do not:

- Give vague advice such as "make characters three-dimensional" or "give the story a soul".
- Offer only worldbuilding without the first-chapter plan.
- Offer only character profiles without conflicts and events.
- Default to slow burn.
- Treat imitation as copying.
- Let all dialogue share one voice.
- Output lecture-like filler paragraphs.

Do:

- Give many concrete examples.
- Give positive/negative contrasts.
- Give actionable writing moves.
- Check local reference material.
- Prefer structural borrowing over empty advice.
