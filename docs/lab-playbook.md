# Lab rebuild playbook (Class 8 PCTB simulations)

Read this whole file before touching a lab. It grows: lessons from each wave are added at the bottom.

## Goal
A 13-year-old understands the concept by watching and touching one scene. Not a dashboard, not a
university tool. Better visuals and motion, less text, fewer controls.

Worked example (read it first): `public/final-sims/12-moon-phases-eclipses.html`.
Shell reference (grid, theme, nav, quiz): `public/final-sims/13-pendulum-lab.html`.

## Step 1: research before designing
- Look up how strong sources teach this exact topic (PhET, university sims, physics/biology education
  research) and the common wrong ideas students of this age have.
- Keep it to a few searches. Take from it: the one central idea, the one or two misconceptions to break,
  and what must be seen to break them.
- Class 8 level only. Do not add content, formulas or terms the lab does not need.
- Never copy another sim's art, names, levels or look. Take teaching ideas only.

## Step 2: design rules
1. One scene that looks like the real thing, always gently moving, with cause and effect visible
   (current flows, heat spreads, particles jiggle, blood moves).
2. Two linked views when the cause is hidden: what is really happening, and what you would observe.
3. At most 3 modes. Drop panels, graphs and readouts that do not serve the central idea.
4. Narration: one or two short sentences that react to what the student is doing.
5. Act directly on the scene: tap, drag. Provide a visual picker where it helps (like the phase strip).
6. Things glide, never jump. Show state changes with motion (trails, pulses, fades, particles).
7. Scientifically correct. Label any exaggeration ("not to scale").
8. Tasks need a real student action; watching alone must not complete them.

## Keep
- One self-contained offline HTML file (no network URLs, fonts or images; xmlns is fine).
- Fixed 1024x618 sim scaled by `layout()`, 1024x564 canvas stage, 12px panel grid, 54px bottom nav.
- English AND Urdu strings (RTL, numbers isolated LTR), 5 guided tasks with "Show me", 5-question quiz.
- Theme toggle with localStorage key "simlab-theme"; keyboard control, focus rings, aria labels,
  aria-live readouts, `prefers-reduced-motion`.
- Section order CONFIG, STRINGS, STATE, MODEL, RENDER, CONTROLS, GUIDE, QUIZ, LOOP; README comment on top.
- The lab's own CONFIG values and science, unless it is wrong (then fix it and say so).

## Code pattern
- Put everything that moves in `tick(dt)`; `frame()` only calls tick, draw, sync. Tests drive `tick()`.
- Scenery clock `TT` runs even when the experiment is paused. rAF dt clamped to 1/30,
  `visibilitychange` resets the clock.
- A few `console.assert` self-checks of the core science at the end of the script.
- Seed random scenery so it looks the same every load. Cache expensive per-pixel drawing.

## Step 3: test (all of it)
1. `source ~/.nvm/nvm.sh; nvm use 24.23` then `node --check` on the extracted script.
2. Browser: the dev server is already running at http://localhost:5173. Do not start another.
   Call `mcp__Claude_Browser__tabs_create` for your OWN tab and pass that `tabId` on every call.
   Open `http://localhost:5173/final-sims/<your file>`. Close your tab when done.
3. The pane may throttle animation: drive `tick(1/30)` in a loop, then `draw(); sync();`.
4. Complete all 5 tasks by driving the real controls (click the elements), not by setting flags.
5. Screenshot every mode, light and dark, English and Urdu. LOOK at each one: overlapping labels,
   clipped text, objects under panels, unreadable colours. Fix and re-shoot.
6. Probe that panels do not overlap and stay inside the sim. Console must have no errors.

## Pitfalls already hit
- Urdu needs taller line-height: `[dir="rtl"] .narr` 1.9, task title 24px, hint 20px.
- Canvas labels collide when objects move: flip or hide the label near other things.
- Draw what the lesson needs in the right direction (the old Moon orbit ran backwards).
- Theme is shared between tabs through localStorage; set the theme explicitly before each screenshot.
- `display:inline-grid` badges with two children need `grid-auto-flow:column`.

## Rules for agents
- Edit only your own lab file. No git. Do not edit this playbook; report lessons instead.
- Report back, short: central idea and misconception you targeted (with source links), what changed,
  what you removed, test results, anything unverified, and 1-3 lessons useful for the next lab.

## Lessons by wave

### Wave 1 (states of matter, photosynthesis)
- Use your OWN scratchpad subfolder (`scratchpad/lab<NN>/`). Agents share the scratchpad and generic file names collided.
- Panels carry `dir="rtl"` themselves, so write `[dir="rtl"] h3`, not `[dir="rtl"] .panel h3`.
- The pane keeps animating between tool calls: run a whole timed interaction (press, tick, press) in one JS call.
- A graph is worth keeping only if the student can drag it; read it straight from the model instead of sampling history.
- Particles moving both ways through one opening need separate lanes. Show the hidden internal exchange inside
  and only the net flow outside.
- Do not put every correct quiz answer in the same position.
- Fix wrong science you find and report it (example: a mixture shown with a sharp melting point).

### Wave 1 (circuits)
- Simplify controls and text, but do NOT remove a lab's signature activity (what its title promises, e.g.
  building in a "construction kit") without saying so first in your report. Prefer keeping it as a mode.
- A movable "look inside" magnifier lets a task require a real comparison (before vs after the bulb).
- List particle paths in their direction of travel; no sign logic needed.
- Dragged things ease to their target, including on release.

### Wave 2 (heat transfer, sound)
- `button{display:inline-grid}` overrides the `hidden` attribute. Always include `[hidden]{display:none !important}`.
- `public/final-sims/00-SHARED-SPEC.md` is the older suite spec. Keep its offline, accessibility and
  discovery rules; where it asks for a chart, Step or speed control that adds clutter, you may drop it, and say so.
- For waves, make displacement a function of (time - distance/speed): delay and vacuum silence come free.
- Canvas textAlign does not need flipping for Urdu. Keep artwork in picture-card buttons short (Nastaliq is tall).
- Native range inputs and transparent buttons over the canvas give keyboard and aria support cheaply.
- A "break it" control must be physically true; check what the old lab's version claimed.
- Screenshots right after a theme toggle can catch a CSS transition half done.
- Use the whole stage: do not leave a large empty band above the bottom controls.

### Wave 2 (simple machines)
- On canvas set `ctx.direction` per string, or in Urdu "= 24 J" renders as "24 J =".
- Wrap number+unit inside Urdu strings in LTR isolates, or "150 N" flips to "N 150".
- If anything auto-plays, check that no task completes without student input.
- Check every picker option can actually succeed (one old load could never be lifted).
- Search Urdu strings for stray non-Urdu characters (Devanagari had slipped in).

### Wave 3 (pH)
- These labs follow a school textbook. Do NOT delete a textbook example because the real science is more
  nuanced: keep it, word it carefully, and flag it in your report for the teacher.
- Pick quantities so the picture is one-to-one (10 squirts cancel 10 particles).
- In Urdu strings wrap chemical symbols and "(2 mL)" in U+2066 ... U+2069.

### Wave 3 (force and pressure)
- Never drop one of the lab's stated learning objectives (see its top comment). Simplify it instead.
- Canvases inside RTL panels inherit right-to-left; set `ctx.direction` per string.
- A capped effect can make very different inputs look identical: compare the extreme choices side by side.

### Wave 3 (ray optics)
- A task that counts "3 different places" must count settled positions only, or one slider sweep passes it.
- Draw blur and brightness from sampled rays; effects like a half-covered lens come out right.
- In Urdu keep slider docks left-to-right and set rtl on the labels only.

### Wave 4 (circulation)
- Part names as real HTML buttons beside the object give tap, keyboard and Urdu support.
- Clear "student did this" flags when the next task starts, so earlier exploring cannot complete it.

### Wave 4 (pendulum)
- A scrolling "one block = one cycle" strip shows "same time or not" without a graph.
- In a two-object comparison, require the fair-start button, or a later slider change can pass the task.
- Word labels at slider ends need auto width and a taller row in Urdu.

### Wave 4 (reflex arc)
- Make a replay a pure function of time t: a draggable time bar comes free and "A before B" is one assert.
- Drop targets sit beside the part with a leader line, not on top of it.
