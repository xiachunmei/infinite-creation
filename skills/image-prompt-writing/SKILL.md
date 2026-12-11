---
name: image-prompt-writing
description: Write English prompts for Qwen-Image 2.1 text-to-image (t2i) and Qwen-Image-Edit-2511 image-to-image (i2i). Use when generating character turnarounds, scene environment plates, or prop sheets for a comic-drama project, or when deriving consistent variants from a reference image. Outputs prompt and negative_prompt.
---

# Image Prompt Writing (Qwen-Image 2.1 t2i / Qwen i2i)

Write asset-generation prompts exclusively in English. Text-to-image uses the Qwen-Image 2.1 workflow; image-to-image uses Qwen-Image-Edit-2511 (reference image + instruction). Target a polished comic-drama / stylized illustration look — not photorealistic photography: clean facial features, intentional cel-shaded or soft-painted rendering, designed costumes, and graphic scene compositions.

## Size and composition by asset type

- **Character → 16:9:** character sheet. Left third: head-and-shoulders close-up of the face (facial features, hairstyle, expression, temperament). The close-up is a three-quarter chest-up portrait whose rendered face is visibly larger than the face in any full-body view; hair and chin fully in frame, collar detail visible. Right two thirds: full-body front/side/back turnaround from head to toe, fully in frame and uncropped. The full-body figures use a relaxed A-pose — arms slightly away from the torso, hands natural, legs uncrossed, with no action pose and no garment hiding the body silhouette. The same character must have identical appearance, outfit, and palette across all views. Simple light background, horizontal layout.
- **Scene → 16:9:** environment mood, spatial perspective, lighting, and style; the whole frame must work as a background plate.
- **Prop → 1:1:** pure white background; only the prop itself, with shape, material, and details clearly visible. Real text belonging to the prop (signage, book title, packaging label, screen copy, brand/logo) must be kept and written in English with its placement.

## Detail checklist (hard — generic one-line prompts are forbidden)

Expand every source description with concrete, visible specifics. A prompt that only says "beautiful woman", "nice room", or "cool outfit" is a failure; fill these slots from the description where given, otherwise infer plausible, internally consistent detail.

- **Face (characters, in the left-third close-up too):** face shape (oval / heart / square / long), brow shape and thickness, eye shape and color, nose bridge and tip, lip shape and fullness, skin tone and texture, hair color/length/texture/parting, signature expression. The face close-up and the three-quarter/full-body views must describe the **same** features in the same words.
- **Costume / fabric (characters and costume assets):** garment type and silhouette, neckline and sleeve, exact fabric (cotton jersey / wool coat / silk satin / denim / leather), weave or finish, main color plus accent color, seams/stitching/buttons/zippers, drape and wrinkles, shoes and accessories. Avoid vague "nice clothes"; name the pieces.
- **Scene / background plate:** room or location type, architectural lines, floor/wall/ceiling materials, major furniture/objects and their left-right placement, window/door position, light source and direction (e.g. soft morning light from screen-left window), time of day, palette, depth layers (foreground / midground / background), and why the frame works as a clean background plate. If the description does not fix a location, pull a concrete location anchor plus key elements from `references/scene-anchor-library.md` instead of inventing a generic room; use that file's time / lighting / palette table so the three never contradict each other.
- **Scene plates stay empty:** no characters in a background plate. If a scale cue is essential, allow exactly one very small human silhouette under 5% of frame height with no identifiable face, clothing detail, or action — never a recognizable figure. Keep one landmark and one leading line (road, lamp row, light shaft) that aims the eye at it.
- **Scene sets differ:** when writing several plates for one production, adjacent scenes must differ in time-of-day, weather, or palette; two plates with the same light setup read as duplicates even when the locations differ. Reuse the same palette wording across every plate of the same world.

### Fabric and finish vocabulary (pick the exact material, not a generic "nice fabric")

Use one of these concrete phrases when the source description names a fabric; keep the same phrase in the face close-up and all three turnaround views so the wardrobe stays identical. Never stack more than two adjacent materials on one garment unless the design truly requires layering.

- Tailoring: `worsted wool, fine twill weave, matte suiting, natural wrinkle memory, dry hand` / `brushed cotton flannel, napped surface, soft, slightly pilled at cuffs` / `heavyweight cotton 12oz, dense plain weave, broken-in, softened by washes` / `European linen, slub texture, wrinkled, breathable, matte`
- Drape and sheen: `mulberry silk, lustrous charmeuse, fluid drape, light-catching, cool hand` / `duchess satin, high sheen, structured, crisp fold, catches light at angle` / `silk organza, crisp translucent, holds shape, sheer, structural`
- Workwear and denim: `selvedge denim, indigo rope-dyed, twill weave, honeycomb fading, whiskering at lap` / `duck canvas 18oz, heavy plain weave, workwear, washed, soft but tough` / `waxed canvas, water-stained, distressed, worn-in patina, stiff then softens`
- Knit and texture: `merino rib knit, stretchy, fine gauge, pilling at underarms` / `Donegal tweed, coarse woolen weave, nepped flecks, heritage, textured` / `8-wale corduroy, ribbed texture, vintage, crushed nap at friction points`
- Leather and technical: `vegetable-tanned cowhide, natural grain, burnished, patina develops, edge-stitched` / `ballistic nylon, technical sheen, durable, slight sheen, structured` / `Kevlar weave, ballistic, matte black, technical, cut-resistant` / `clear PVC, transparent, glossy, futuristic, cold hand, contrasts with soft fabrics`

Do not add scars, tattoos, asymmetric styling, or extreme body proportions to "make a character interesting". They appear only when they are locked story facts, and then they must be written as left/right body-anchored details that stay on the same body side in every turnaround view.

### Facial feature vocabulary (visible structure only — no personality or morality claims)

Use these concrete phrases in the face close-up and repeat the **same words** in the turnaround views so identity holds. Pick from the description; never invent a feature that conflicts with a locked one. Omit any entry that implies an East-Asian eye fold — the project is Western-only.

- Face shape: `square jaw, strong gonial angle` / `elongated face, narrow chin, high forehead` / `round face, soft jawline, full cheeks` / `diamond face, high cheekbones, tapered jaw` / `heart-shaped face, broad forehead, pointed chin`
- Brows and brow ridge: `prominent brow ridge, deep-set eyes` / `straight thick brows, slight arch, dense` / `scar through eyebrow, hair gap` / `unruly brows, hairs in multiple directions`
- Eyes: `deep-set eyes, shadowed under brow` / `downturned eyes, gently lowered outer corners` / `mixed iris: amber center fading to hazel edge, radial fibers, catchlight consistent with the key light`
- Nose and mouth: `aquiline nose, dorsal hump, strong profile` / `slightly crooked nose bridge` / `thin lips, defined cupid's bow, tight` / `full lips, natural volume, soft` / `downturned mouth corners`
- Skin, scars, hair: `freckles across nose and cheeks, sun-kissed` / `atrophic acne scars on cheek, ice pick` / `nasolabial folds, parenthesis lines` / `broken capillaries on cheek and nose` / `sun spots on temple and cheekbone` / `scar through eyebrow, faded white, 2cm` / `burn scar on jaw, hypopigmented, contracture` / `salt-and-pepper, silver strands at temple` / `3a curls, defined ringlets, shrinkage` / `receding hairline, M-shape, mature`

Never turn jaw shape, eye shape, or body type into a personality or moral judgment. Age reads from overall form and state, not from a fixed rule such as "25 must have fine lines" — do not add wrinkles just to hit a number.

### Design intensity is independent of visual style

`STYLE_PRESETS` decides *how it is drawn* (realistic / 3D / 2D). Design intensity decides *how much visual identity is loaded in* and must be chosen separately:

- **Restrained:** everyday people, ensembles, uniforms. Simple garments, solid colors, clean state, near-symmetric design.
- **Distinctive:** one clear silhouette, a sound color relationship, and one or two memorable identifiers.
- **High-concept:** only when requested or justified by the setting — exaggerated proportions, deconstruction, material contrast, a local accent color. Still obey profession, era, movement needs, and world rules.

Pick 3–5 primary identity anchors (from face shape, hairstyle, build, garment silhouette, signature object) that can be recognized across shots. More anchors are not better — a sheet that locks everything has no anchor. Garments default to 1–3 layers based on what is actually worn; hidden layers need not be described. For non-human, mechanical, or transformed creatures, skip human-only fields and describe equivalent structure, seams, coating, and material instead.

## Prompt rules

1. Prefer structured description over narrative prose: subject → environment/background → lighting/material/palette/camera angle; 1–3 sentences, about 80–150 words.
2. Lead with the subject's core features, then environment, then details (material, light, palette, viewpoint).
3. State the camera view explicitly (close-up / medium / wide, front / side / back, eye-level / high / low).
4. Keep style consistent with the project's `style.md`.
5. **Allowed real text:** signage, book covers, packaging labels, on-screen copy, and prop brand names/logos may appear, and their English content and position must be written explicitly. No unrelated subtitle bars, watermarks, signatures, or gibberish.
6. **Comic-drama look, not photo:** say "stylized illustration / cel-shaded / clean linework / designed color palette" as appropriate; do NOT write "photorealistic", "photograph", or "8K real photo". Faces should be attractive but stylized and consistent across views; costumes read as designed outfits, not generic real-world snapshots.

## Negative prompt rules

General exclusions: `blurry, low quality, pixelated, distorted, watermark, oversaturated, artificial, plastic-looking`.

Characters additionally: `extra fingers, deformed hands, mutated hands, fused fingers, plastic skin, over-smoothed`.

Do not exclude `text, letters, words, logo, signature`; doing so erases legitimate packaging, book-cover, and signage text.

For character turnarounds, do **not** put `multiple characters` or `more than one person` in the negative prompt — the sheet intentionally shows the same character more than once. If crowding is a real risk, write `different identities, extra unrelated people, extra figures with different faces` instead; the model must still be allowed to render the required front/side/back views and the face close-up.

## Output

For each asset return `{"prompt":"...","negative_prompt":"..."}`. Both strings must be English, clear, specific, and directly executable by the model.

## Tool usage

Write the result with `update_asset(id, {prompt, negative_prompt})`, then submit with `generate_asset_image(asset_id)` or `generate_assets_batch` (prefer batch to avoid model reloads). Use `edit_asset_image(asset_id, prompt, reference_asset_id)` for i2i variants and `change_outfit(character_id, outfit)` for wardrobe assets. If the model supports image input, call `view_asset(asset_id)` before writing prompts and base them on the real reference image.
