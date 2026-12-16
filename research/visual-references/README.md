# Visual and interaction references

Researched 2026-12-16 in headless Chrome 153 with software WebGL (SwiftShader), checked with a canvas readback. Screenshots are third-party material and are not in this repo.

Evidence tags:

- **[F]** seen in a captured frame, or read from the live DOM or an in-page log
- **[S]** read in the site's shipped source, not seen
- **[J]** our judgement or arithmetic

## What rendered

| Reference | Result |
|---|---|
| 100,000 Stars | Full. The whole tour was captured: 155 frames plus a log of every animation frame (12.7 fps). |
| Where We Live | Partial. Intro, story slides 1–4 of 21, explore mode and one filter layer. The page reported a "lighter mode" because there was no GPU. Frames took seconds, so its motion was never seen; all its timings are [S]. The zoomed-in explore view failed to capture. |
| ciechanow.ski (watch, gps, engine) | Rendered. 11 of 93, 12 of 62 and 12 of 69 figures viewed, all at their initial state. Sliders and dragging were not exercised. |
| NASA Eyes | Landing page, solar system view and Earth view rendered. The flight to Earth fell between two captures, so it was **not seen**. |
| If the Moon Were Only 1 Pixel | Rendered. Its web font failed to load, so ignore its typography. |
| Smithsonian Voyager | Documentation page only. The live tour component was blocked (`ERR_BLOCKED_BY_ORB`), so **no Voyager tour was seen**. |

## 1. 100,000 Stars

Viewport 1280 × 720.

### Transitions

Durations and speeds are from the in-page log [F]. Scale change is in decades (powers of ten of camera distance).

| Move | Duration | Decades | Peak decades/s | Peak occurs at |
|---|---|---|---|---|
| Start → Sun | 5.7 s | −3.26 | 4.66 | 99% |
| Sun → inner planets | 4.05 s | +0.67 | 0.29 | 32% |
| → Voyager 1 | 4.06 s | +0.78 | 0.35 | 29% |
| → one light year | 3.05 s | +0.81 | 0.48 | 27% |
| → nearest stars | 4.07 s | +0.34 | 0.14 | 43% |
| → named stars | 4.11 s | +0.45 | 0.18 | 41% |
| → 100,000 stars | 5.2 s | +0.14 | 0.04 | 51% |
| → galactic plane | 5.4 s | +1.28 | 0.54 | 23% |
| → Milky Way | 5.0 s | +0.40 | 0.13 | 43% |
| → back to the Sun | 10.1 s | −4.86 | 1.54 | 96% |

- Easing is sinusoidal in-out on camera distance and on rotation, with both running for the same time [S]. Rest is 3–8 s per stop [S].
- **Its main flaw:** distance is interpolated linearly, not logarithmically. Outward moves feel fine. Inward moves do nothing and then snap: on the 10 s return, half the time covers 0.29 of 4.86 decades, and the last 10% covers 3.4 [F]. The solar system goes by unseen.
- Each outward move also orbits, by 0.5 to 8.8 rad [F]. The turn gives parallax, so a zoom reads as travel and not as a picture shrinking.

### Text

- One or two sentences per stop, 7–20 words. Lora italic 28px/40px, white, on `rgba(0,0,0,.9)` padded 10px 20px [S]. Centred at about 74% of viewport height [F].
- **Text and camera never move together.** The old line fades out (about 0.4 s) as the move starts; the new one fades in (0.4–0.5 s) only after the camera stops [F]. There is no slide or stagger.
- Captions cover in-scene labels ("Kapteyn's Star" is clipped), and star labels overlap one another [F].

### Interface

- Starting the tour slides in 67px black bars, top and bottom (18.6% of the height), over 0.25 s [F, S]. The tour buttons disappear. What remains is "Stop" at bottom centre, sound, help and the zoom rail.
- The zoom rail is a 2px line, 600px tall, on the right with a 24 × 4px cursor. It uses a cube-root scale [S]. During tour moves the cursor **stays put and jumps on arrival** [F].

### How scale is communicated

1. **Nested anchors.** The "One light year" bracket ends one stop, then visibly shrinks inside the Oort Cloud during the next move. This is the best idea in the piece [F].
2. **A measured bracket**: a thin line with end ticks, the label set in a gap in the line, attached in the world [F].
3. **Reference planes**: a polar grid with degree labels, and vertical drop lines from each star to it [F].
4. Labels and grids fade by camera distance, so each scale has its own furniture [S].

Two failures [F]:

- Between the solar system and the Oort Cloud the screen is almost black for about 1 s. With no anchor, the sense of travel is lost.
- The "Milky Way" measurement is pale text over a blown-out white core, and is unreadable.

### Return to free exploration

The last stop returns to the opening subject (the Sun, about 39% of viewport height) and says "Go forth and explore". The bars then retract, and the object's name appears bottom left at 42px with a hairline under it [F]. The camera does not jump, because the tour hands its rotation to the free controls [S]. Free zoom closes 12.5% of the gap per frame; rotation keeps 90% of its speed per frame [S].

## 2. Where We Live

Viewport 1440 × 900.

### Typography [F]

| Role | Setting |
|---|---|
| Title | Alegreya 800, 56/57px, −0.018em |
| Key figure ("16%") | Alegreya 700, 66.5px, −0.015em |
| Story headline | Alegreya 700, 29.5/33.7px, −0.005em |
| Story body | Alegreya Sans 400, 17.9/25.4px, 280px column (about 35 characters) |
| Interface | Alegreya Sans 16px; small text 14px, never smaller |

A serif for statements and its sans sibling for everything operational. Figures are tabular and lining [S].

### Palette [F]

Ground `#E9EDF0`; ink `#1E2A38`; soft ink `#4E5F72`; land `#F7F9FB`; water `#CFDBE5`; one strong accent `#2C66C4`; filter layer (sand) `#F4E4B7`. The ground is a cool off-white. Land is *lighter* than the ground and water slightly darker, so the globe separates by tone, with no outline or drop shadow.

### Layout [F]

- 32px left margin for everything.
- Story mode: text column at x = 32–312, globe centred at 53% of the width, diameter 606px (67% of the height), key beside the globe at 79%. Previous and Next are fixed at bottom left (46px high). Twenty-one progress segments run along the top, grouped into chapters by wider gaps.
- No panels or cards: text sits on the scene, protected by a soft halo in the ground colour (blurs of 3, 6, 12 and 20px) [S].
- The legend is a tiny 3D sample of the actual marks with leader lines to its values.
- Headlines are findings ("People live on 16% of the land."), not topics.
- Explore mode is much denser: controls, flags and map overlap, and text collides at 1280 × 800. Copy the story mode, not this.

### Motion [S]

- Camera flights interpolate **the logarithm of zoom** with cubic in-out easing. Duration is `700 + 700·(angle) + 400·|ln zoom ratio|` ms, each term capped, 1,700 ms at most.
- Text leaves in 180 ms; notes enter in 350 ms; scene crossfade 700 ms; key items are staggered by 170 ms.
- Reduced-motion users get near-instant transitions.

## 3. ciechanow.ski

### Shading

The parts look lit and solid, yet the standard material in both the watch and engine shaders is one line [S]:

```glsl
c.rgb *= 0.75 + 0.25 * max(0.0, n_view.z);   // a light fixed to the camera
```

- A face is never darker than 75% of its colour. There is **no specular, no environment map, no cast shadow and no ground plane** in the mechanical figures viewed [F, S]. The exception is the jewel, which is translucent with a highlight.
- Lines do the work that shadows would. Every crease and silhouette has a thin line about 2 device px wide (1 CSS px at 2×) [F].
- Line colour is **the part's own colour at 50%**, never black [S]. This is why dense areas stay calm.
- Projection is nearly flat: the engine is orthographic, the watch uses an 18° field of view [S].

### Colour

- Page `#F8F8F8`, text `#444`, IBM Plex Sans 19.2/30.7px in a 704px column [F].
- Neutral parts: `#E4E4E4` (watch), `#CCCCCC` (engine). Functional parts are saturated: red `#F74139`, yellow `#F8CF43`, green `#77D056`, blue `#5BADDC` [S].
- **Colour means "this is the part under discussion".** In the assembled watch the chassis is near-white and only the working train is coloured [F]. Words in the prose carry the same colour as the part, and so does the slider.

### Simplification and annotation

- Geometry is accurate (every gear tooth, screw slot and spring coil); surfaces are abstract (no scratches, brushing or logos) [F]. Realism goes into shape, not material.
- Cutaways mark the cut face with diagonal hatching in two tones of the part's colour [F].
- Dimension lines are 2px, dark, horizontal, with a plain text label outside the object [F].
- The exploded view lifts caps and bolts along their real assembly axis, so their order stays readable [F].
- GPS switches to a black ground with a textured Earth for space, and back to light for ground scenes [F]. No figure we viewed mixed the two looks.
- Drag rotation coasts with a time constant of about 200 ms [S].

## 4. Brief references

**NASA Eyes** [F]. Arrival frames Earth at 75% of viewport height, centred at 62% of the width to clear a 350px side panel. The panel opens *before* the planet arrives. Markers are 12px open circles with letter-spaced capitals, coloured to match their orbits. With every satellite path switched on, Earth disappears under white lines: density is the failure to avoid.

**If the Moon Were Only 1 Pixel** [F]. Earth is 3px and the Moon 1px, about 110px apart, and both are perfectly legible: a large label, a 1px arrow about 60px long, and a gap before the object. The sizes stay honest and the annotation does the finding. A live distance readout and a tick ruler stay at the bottom, so even an empty frame shows progress. The page is 1,705,174px wide; jumping to a planet animates *through* the emptiness instead of cutting.

**Smithsonian Voyager** (documentation and source only). A tour step is a snapshot of scene state plus a curve and duration, defaulting to ease-out-quad over 1 s [S]. The docs state that users can move the camera at any time during a tour. The step-as-snapshot model suits us; the 1 s default does not suit large scale changes.

## Adaptable principles

Everything below is recommendation [J], based on the observations above.

### Camera

1. **Interpolate log distance, never distance.** This is the most important rule here. `d = exp(mix(log(d0), log(d1), e))`, and interpolate the target relative to the current distance so the subject stays framed.
2. Use **sine in-out** for scale changes and cubic in-out for moves within one scale. Cubic peaks at 3× its mean speed, sine at 1.57×; over 8 decades that matters.
3. Durations:

   | Move | Duration |
   |---|---|
   | Reframe, same subject | 1.2–1.6 s |
   | Under 1.5 decades (stack → Moon chain is 1.3) | 3–4 s |
   | Planet → drive, drive → full stack (about 8 decades each) | 8–9 s, with landmarks |

   Nine seconds over 8 decades peaks near 1.4 decades/s, about 2.6× the fastest comfortable move in 100,000 Stars. Prototype it; if it feels rushed, pause midway instead of stretching it.
4. Add 10–25° of orbit to every scale change. Avoid full turns.
5. Arrive, settle, then talk. Give each stop at least 4 s before any automatic advance, and prefer user-driven steps.
6. Let the user interrupt at any moment. Hand the current pose and target to the orbit controls; never snap.

### Text

1. One idea per stop: a headline that states the finding, then at most 40 words.
2. Fixed column, left: 32px margin, 280–340px wide, headline about 30/34px, body 18/26px. Do not centre captions over the subject.
3. Place the subject's centre at 55–62% of the width so the column stays clear. Frame single objects at 60–70% of the height.
4. Out: 180 ms fade as the move begins. In: 350–400 ms fade once the camera is at about 95% of its move. Opacity only, with at most 6px of travel.
5. No cards. Protect text with a halo in the ground colour.
6. During the tour show only the column, previous/next, chapter progress, the scale readout and exit.

### Light and materials

1. Start with the headlight model above on a warm off-white ground (try `#F6F3EC`, ink `#23211D`). Widen it slightly for hero objects: `0.68 + 0.32·n.z`.
2. The source works in display colour space. In Three.js use an unlit or custom material with tone mapping off, or the palette will shift.
3. Draw crease and silhouette lines at a constant 1–1.25 CSS px, in the part's colour at 50%.
4. Hard drive: chassis `#E2DFD8`, platters one step lighter. Reserve accents for the parts being discussed (platter, head, actuator), and reuse each colour in the text.
5. Use one soft contact shadow only when an object rests on a surface. None in space or for the stack.
6. Use a 18–25° field of view for objects. Keep it constant through a scale change; animating it muddles the sense of size.
7. Keep Earth in the same language: pale land, slightly darker water, darkening at the limb. No satellite texture, clouds, glow or starfield.

### Annotation

- Leader: 1px ink line, 3px dot at the object, 2px ground-colour halo, label in sans 14–16px. Leave 6–8px between line and object.
- Dimension: 1.5px line with end ticks, label in a gap in the line, fixed screen size, attached to world points.
- Cuts: two-tone diagonal hatching.
- At most 5 labels on screen. Resolve collisions by hiding the lower-priority label, and reserve the text column.

### Making scale change legible

1. **Carry the previous subject into the next frame.** Keep the drive's bracket visible as it shrinks to a dot on the stack, then keep the stack's bracket as it shrinks beside the Earth–Moon distance.
2. **Never allow an empty frame.** Planet to drive needs about one landmark per 1.5 decades: continent, city, building, room, drive.
3. Show a **live** scale readout throughout the move, on a logarithmic rail with named stops. It must track the camera, not the destination.
4. Use Earth as the ruler once it fits. The 20,000 km stack is 1.57 Earth diameters, so both fit in one frame, which is the strongest image available to us. The Moon is 30.2 Earth diameters away: across 1,024px Earth is about 34px and the Moon about 9px. Keep them true to size and annotate them.
5. The stack and the USB chain are far below one pixel wide at that scale. Draw them at a constant screen width and **say so on screen** ("line width not to scale").
6. Cross-fade detail levels over about half a decade: drive → bar with seams → solid line.

### Avoid

- Linear distance tweens, and text that moves while the camera moves.
- Glossy physically based metal, bloom, environment reflections and black outlines.
- Labels over bright or busy areas without a halo.
- Every label, path or control visible at once.
- Copying any reference's assets, code, typeface pairing or exact palette. Take the principle only.
- Ignoring `prefers-reduced-motion`: crossfade between stops and keep the scale readout.

## Limits

Software rendering hides real frame pacing, so feel must be confirmed on a GPU. No mobile or touch layouts were tested. Source-derived values describe the sites on the research date.
