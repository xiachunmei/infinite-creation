# Scene Anchor Library (Western-market concept environments)

> **Purpose**: when a scene description is thin, pick a concrete location anchor plus 3–6 key elements instead of inventing a generic room. This keeps scenes distinct and reproducible across a production. All entries are Western/European-American settings; no East-Asian or culture-specific sacred imagery is included.
>
> **Interface**: this file supplies the *what* of a scene; `image-prompt-writing/SKILL.md` still owns the prompt format, layout, and English-only rules. Use the anchors only when the script or asset description does not already fix a location.

## 1. Location anchors by genre

Pick one anchor per scene; never reuse the same location within one production unless the script explicitly returns to it.

### Western fantasy
- **Enchanted forest** — enormous ancient trees, glowing mushrooms, mossy path, dappled light shafts
- **Crystal cavern** — stalactites, luminous crystal veins, underground river, wet stone ledges
- **Hilltop stone citadel** — high towers, drawbridge, curtain wall, windblown banners
- **Market town square** — timber-fronted shops, canvas stalls, cobbled street, stone fountain
- **Ruins of a lost civilization** — broken columns, weathered statues, carved stone tablets, ivy
- **Subterranean grand hall** — colonnaded hall, altar, eternal braziers, relief carvings
- **Snowbound mountain pass** — steep peaks, wooden switchback walkways, avalanche scars, windborne snow
- **Misty marshland** — dead trees, shallow water, lily pads, wandering will-o'-wisps
- **Volcanic badlands** — lava channels, scorched rock, sulfur smoke, glowing fissures
- **Harbor town** — sailing ships, wooden piers, lighthouse, fishing nets, gulls
- **Oasis city** — dunes, palm springs, sandy walls, caravan, heat haze
- **Floating isles** — suspended rock masses, waterfalls falling into cloud, windmills, cloud sea

### Modern urban
- **Neon street corner** — towers, holographic billboards, traffic, rain-slick reflective asphalt
- **Subway car interior** — handrails, seats, route map, tunnel light through windows
- **Late-night convenience store** — shelving, cold-case glow, checkout counter, automatic doors
- **Rooftop terrace** — water tank, HVAC units, railing, distant skyline
- **Abandoned factory** — assembly line, rusted machinery, broken windows, dust shafts
- **Elevated interchange** — stacked roadways, lamp posts, guardrails, night traffic streaks

### Science fiction
- **Exoplanet surface** — alien rock formations, twin suns, craters, dust storm
- **Space station interior** — viewports, metal corridors, instrument panels, floating objects
- **Future metropolis** — flying traffic, megastructures, holographic facades, cyber light
- **Underground research base** — sterile corridor, lab pods, cool light strips, alarm red
- **Colony dome** — transparent canopy, artificial ecosystem, oxygen lines, alien vegetation

### Cosmic horror
- **Fogbound fishing village** — gray mist, weathered wooden houses, lighthouse, wet docks
- **Sunken ruins** — half-submerged columns, deep water, uncanny green glow, vast shadow
- **Abandoned asylum** — iron gates, peeling walls, oil lamps, stacked archives
- **Forest altar** — giant trees, stone altar, carved sigils, blood moon, dense fog

### Steampunk
- **Steam industrial city** — smokestacks, gears, copper piping, boilers, coal smoke
- **Airship port** — airships, mooring towers, cloud layer, brass platforms
- **Clocktower interior** — giant gears, escapements, brass fittings, vented steam
- **Underground pipe city** — iron conduits, valves, steam vents, dim lamps

## 2. Time / weather / lighting / palette map

Use these pairings verbatim so the time of day, the light and the color grade never contradict each other. Adapt the weather to the genre.

| Time | Lighting | Palette |
|---|---|---|
| Dawn | low-angle pink-violet light, long soft shadows | pink-violet, gray-cyan |
| Early morning | soft golden side light | warm gold, pale blue |
| Midday | hard overhead light, short shadows | bright, high-saturation |
| Afternoon | warm raking light | bright warm yellow |
| Dusk | orange-red backlight, long shadows | warm orange, violet-red |
| Night | cool blue moonlight plus artificial point lights | cool blue, low-key |

Weather pool: clear / light fog / light rain / overcast / snow / dust haze. Never pair a hard midday sun with a low-key night palette in the same scene.

## 3. Visual baseline rules for a scene set

- Define one visual baseline before generating a set of scenes: architecture, surface materials, vegetation, lighting logic, palette words, and camera language. Reuse the **same palette wording** in every plate of the same world.
- Give each scene one dominant **landmark** (a memorable structure, tree, or light source) and one **leading line** — a road, a row of lamps, a light shaft — that aims the viewer's eye at it. Keep negative space around the landmark.
- In one production, adjacent scenes must differ in time-of-day, weather, or palette. Two consecutive plates with the same light setup read as duplicates even if the locations differ.
- Keep scene plates free of characters. If a scale cue is genuinely needed, allow **one very small human silhouette under 5% of frame height**, with no identifiable face, clothing detail, or action.
- Translate protected IP and named artist styles into generic visual language: name the medium, lighting, palette, and composition instead. Never write a franchise, character, or living artist's name into a prompt.

## 4. Reproducibility check

A scene prompt is reproducible when another writer can regenerate it from the same scene card: the location anchor, time, weather, lighting, palette, landmark, and leading line are all stated as concrete words, and no sentence relies on a single transient visual flourish. If swapping the style or time of day would require rewriting the location description, the prompt is not yet reproducible.
