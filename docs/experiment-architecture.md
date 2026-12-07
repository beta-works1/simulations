# Experiment architecture

Every experiment is **one self-contained HTML file** in `public/final-sims/`.
No framework, no libraries, no network requests: vanilla JS drawing on `<canvas>`.

## Why this shape

- **Offline by construction.** The file a student downloads is the same file the site serves. Double-click it and it runs.
- **Light.** 60–110 KB each, no runtime to load, 60 fps on a cheap laptop.
- **Independent.** Each experiment has its own physics and visuals; nothing shared can break another one.

## Inside one file

Fixed section order (full rules in `public/final-sims/00-SHARED-SPEC.md`):

| Section | Job |
|---|---|
| `CONFIG` | Every tunable number. Teachers edit this to customise the experiment. |
| `STRINGS` | All text, English and Urdu. |
| `STATE` | `initial()` returns the whole state; Reset just calls it again. |
| `MODEL` | `step(dt)` advances the science. Never draws. |
| `RENDER` | `draw()` reads state and paints. Never changes state. |
| `CONTROLS` | Sliders, drag, keyboard write to state. |
| `GUIDE` | Five tasks that detect their own completion. |
| `QUIZ` | Five questions with instant explanations. |
| `LOOP` | One `requestAnimationFrame` loop. |

## How the site uses it

- `src/data/simulations.ts` lists each file; the React shell shows it in an iframe at `/run/:id`.
- The card's **Download offline HTML** button saves that same file.
- The service worker precaches every lab, so the installed site (PWA) also works with no connection.

## Add an experiment

1. Copy `13-pendulum-lab.html` (the smallest complete example) and replace the model, drawing and strings.
2. Add an entry in `src/data/simulations.ts` and a cover in `public/covers/`.
3. `npm test` checks that every listed file exists.
