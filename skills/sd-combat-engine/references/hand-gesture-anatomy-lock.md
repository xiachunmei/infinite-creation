# Hand Gesture Anatomy Lock (Spellcasting / Grip / Macro Finger Close-Ups)

> **Positioning**: This library fixes one specific failure mode — image/video models draw extra fingers, fused knuckles, or a twisted "pretzel hand" whenever a prompt says only "casts a spell", "forms a seal", or "points with her hand". It does **not** replace the three-layer VFX structure or the tri-blend ratio; it supplies the **geometric contract for the hand itself**.
>
> **Apply when**: any ECU/CU shot where fingers occupy more than 10% of frame height — a witch's spellcasting, a warlock's channeling, a werewolf's claw reach, a vampire's beckoning gesture, a sword-draw grip, or a hand hovering over a talisman. No culture-specific hand seals are included; every gesture below is Western-fantasy neutral.
>
> **Interface**: `vfx-rendering-mandate.md` decides the brush technique, `xuanhuan-elements-vfx.md` decides the material ratios, this file decides where each finger goes. All three can stack on the same shot.

---

## 1. Three iron rules

### 1.1 Spell out every finger geometrically

Never write an abstract label alone (❌ "she casts a spell with both hands", ❌ "he forms a seal", ❌ "her fingers glow"). Name the hand, then state the position of **all five fingers** in one clause:

`right hand at chest height` → `index extended straight forward at 30° upward` → `middle, ring and pinky curled into the palm with fingertips touching the thumb base` → `thumb pressed across the curled middle finger's second knuckle`.

Five fingers anatomically correct (five fingers, no fusion, no extra digit) is a mandatory phrase in every hand close-up.

### 1.2 Mask the overlap zone with light, not with a blur

The curled fingers are where models fail. Wrap that specific zone — not the whole frame — in a thin, physically attached light filament: `a thin cyan filament of light wrapping the extended finger from knuckle to tip` / `soft pale-gold glow settling over the folded knuckles, hiding their overlaps`. The glow is an **edge-attachment layer** of the VFX, so it must still obey the three-layer structure and color separation of the rest of the effect.

### 1.3 One hand action per shot, macro framing

A single 2–4s shot carries **one** hand configuration. Do not chain "forms a sign → draws a circle → snaps → points" inside one interval. Use `85mm macro lens / shallow depth of field / the hand is the only sharp element`; let the face or the impact land in the next shot.

---

## 2. Western gesture dictionary (G1–G8)

Each entry is copy-ready English. Swap the light color to match the established impact color of the fight; never introduce a second saturated hue.

**G1 · Index Projection (single-point channeling)**
- Geometry: right hand at chest height; index finger extended straight forward at about 30° above horizontal; middle, ring and pinky curled tightly into the palm with fingertips touching the base of the thumb; thumb laid across the curled middle finger's second knuckle; back of hand angled slightly toward camera.
- Prompt: `Extreme close-up on a pale right hand at chest height: index finger extended straight forward at a 30-degree upward angle, middle, ring and pinky folded tightly into the palm, thumb pressed across the curled middle finger's second knuckle, five fingers anatomically correct, a thin pale-blue light filament wrapping the extended finger from knuckle to tip, soft glow over the folded knuckles, 85mm macro, shallow depth of field.`

**G2 · Two-Finger Convergence (blade-like focus)**
- Geometry: right hand upright; index and middle pressed tightly together and extended straight upward; thumb crossed over the backs of the ring and pinky, which are folded into the palm; knuckles slightly raised, tendons visible.
- Prompt: `Macro close-up of an upright hand: index and middle fingers pressed tightly together and extended straight upward like a narrow blade, thumb crossing over the folded ring and pinky fingers, five fingers anatomically correct, fine white-gold sparks gathering at the two fingertips and a thin glow masking the folded knuckles, 85mm macro, shallow depth of field.`

**G3 · Downward Palm Compression (olive / suppression)**
- Geometry: right wrist rotated palm-down; five fingers spread wide and slightly curved like a raptor's talons; thumb abducted away from the palm; palm facing the ground.
- Prompt: `Close-up from a low angle: right wrist flipped palm-down, five fingers spread wide and slightly curved like talons, thumb held away from the palm, five fingers anatomically correct, a visible ring of compressed pale light under the palm and thin filaments connecting the spread fingertips, 85mm macro.`

**G4 · Dual-Palm Sphere (containment)**
- Geometry: both hands at chest level; left palm facing down above, right palm facing up below, about half a foot apart; all ten fingers naturally curved as if cradling a sphere; thumbs angled outward; no finger tips touching.
- Prompt: `Close-up of two hands cradling an invisible sphere: left palm facing down, right palm facing up, half a foot apart, all ten fingers naturally curved and separated, thumbs angled outward, anatomically correct hands, a small rotating core of light suspended between the palms with fine filaments bridging the fingertip gaps, 85mm macro.`

**G5 · Reverse Claw (werewolf / vampire reach)**
- Geometry: right hand raised, fingers splayed and curled at the joints like talons; knuckles lifted toward camera; thumb abducted and angled opposite the fingers; nails lengthened but still five distinct digits.
- Prompt: `Macro close-up of a raised clawed hand: five fingers splayed and curled at the joints, knuckles lifted toward the lens, thumb abducted opposite the fingers, five distinct anatomically correct digits, faint rim light catching each knuckle and a thin vapor curling off the fingertips, 85mm macro, shallow depth of field.`

**G6 · Index-Finger Snap (release / trigger)**
- Geometry: right hand relaxed; thumb and index finger pressed together at the pads holding a point of condensed light; middle, ring and pinky loosely curled but separated; on release the index extends forward.
- Prompt: `Extreme close-up of a hand at chest height: thumb and index finger pressed together at the pads with a pinprick of condensed white light between them, middle, ring and pinky loosely curled but clearly separated, five fingers anatomically correct, no extra digits, shallow depth of field, 85mm macro.`

**G7 · Hilt Grip Lock (sword / staff draw)**
- Geometry: right hand wrapped around the grip; four fingers curled around the far side with fingertips reaching the palm; thumb overlapping the index finger's first knuckle; wrist slightly cocked; the blade or staff remains in frame as a straight reference line.
- Prompt: `Close-up on a hand locked around a sword hilt: four fingers curled around the far side of the grip, thumb overlapping the index finger's first knuckle, five fingers anatomically correct, a thin cold highlight running along the straight blade above the hand, 85mm macro, shallow depth of field.`

**G8 · Thumb-Across-Palm Sigil (silent charge)**
- Geometry: right hand held flat, palm toward camera; thumb folded across the center of the palm; four fingers together and extended, with only the pinky slightly angled outward; no finger crossing any other finger.
- Prompt: `Macro close-up of an open right palm facing the lens: thumb folded across the center of the palm, four fingers held together and extended with the pinky angled slightly outward, five fingers anatomically correct, a small rotating glyph of light resting on the thumb and a soft glow hiding the palm crease, 85mm macro.`

---

## 3. Delivery self-check (hand close-ups only)

1. Can a reader count **all five fingers** from the text alone? If not, the geometry is incomplete.
2. Is there a **named overlap zone** (folded knuckles / crossed thumb / palm crease) with a light filament or soft glow attached to it?
3. Does the shot contain **exactly one** hand configuration?
4. Does the final prompt contain any culture-specific seal name or invented jargon? Replace it with a G1–G8 geometry.
5. Does the light color match the established impact color of the scene, with the enemy color and scene base color still distinguishable?

A hand close-up that fails any check must be rewritten before it enters the video prompt.
