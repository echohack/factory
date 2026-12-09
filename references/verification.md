# Verification

Read this in the Check phase. The Model, Layout and Page phases leave `vp test` passing;
this phase checks the finished page and the explanation.

## Run the check

Start the dev server in the background with `vp run dev`, or `vp dev` on
localhost, then check the figure:

```sh
PLAYWRIGHT_MODULE=/absolute/path/to/playwright/index.mjs \
CHROME_PATH='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' \
vp run check https://factory.localhost:1355/<figure>/
```

For a figure outside the skill, run `node <skill>/scripts/check-figure.mjs <url>`.
The check uses its own headless Chrome profile. It does not control the user’s
browser or install anything. It prints one line per check, `ok`, `FAIL` with the
reason, or `skip`, exits non-zero when a check fails, and writes its screenshots to
`.local/qa/<figure>/`. It needs a figure built on `startFigure`, which supplies
`window.factoryDemo`.

It checks, at 1440 px, at 390 px on a phone, and with reduced motion:

- the page loads its sprites with no console errors or failed requests
- the loop starts on load, starts again after the last event, and each pass
  starts from the initial state and the initial readouts
- each phase heading jumps to its phase, and the loop keeps running
- the loop stops while the page is hidden or the scene is offscreen, and resumes
  without a catch-up jump
- a paused factory is still, and under reduced motion the loop keeps running but
  nothing moves within an event
- the scene's workbench starts the page, nothing sits under the canvas inside it, and no
  control starts or stops the loop
- the canvas has a text equivalent and the page a live region
- the reference tables do not change during playback
- the page never scrolls sideways, and phase headings stack above the scene on
  phones
- `checkLayout` finds no violations on the desktop and phone layouts
- no label, caption, readout, floor note or area name overlaps another, leaves
  the floor, or crosses the edge of a dotted area, at events sampled across the
  loop

Fix every `FAIL` and run the check again. Then read `sheet.png` once. It shows
the desktop scene with an event in progress, the desktop scene complete, and the
phone scene at the same event. Look there for what the check cannot measure:
anchors, belt continuity, shadow placement, token visibility, a held item in
mid-swing and the empty return, lane alignment, the dark floor, texture contrast,
checker gutters and readable labels. Open `desktop.png`, `complete.png` or
`phone.png` only to look closer at one of them. Never read the page through
browser tools; the scene is a canvas.

## Check the explanation

Test the model against the language’s real result, including empty and
all-rejected inputs. Stepping and continuous playback must reach the same final
state. Check that every intermediate array and cumulative total agrees with the
model. Recipients gain stock only at release; stock plus in-flight items must
remain constant. A machine must receive input before work. Avoid announcing every
animation frame to screen readers; announce completed semantic events.

Check scope against the architecture inventory in `plan.md` before polishing.
Every inventory entry is drawn, or it appears in the reference table's omissions
with a reason. Confirm that no core data path is missing, that independent
threads run in parallel lanes, and that every fan-out or fan-in in the code
appears in the scene. In a system with several major parts, check that each part
has its own dotted area and that no station sits across an area's edge.

Compare screenshots with `Buffer.equals`, never `assert.deepEqual`: when two image
Buffers differ, Node builds a byte-by-byte diff that can exhaust system memory.
Compare frames only within one paused event; a timed gap can cross an event boundary.

Imported Factorio art in `assets/` is ignored by Git; only the manifest, catalog
and materials are tracked. Before committing, inspect `git status` and keep game
art, generated `dist/` and `.local/` output out of source control. Importer errors should identify an unsupported field
or missing asset, not quietly produce a placeholder that looks like success.

## Checks for the skill itself

`vp run verify-browser` runs the array example's own assertions, against
`vp preview` after `vp build` or against a dev server URL such as
`https://factory.localhost:1355/array-pipeline/`, with the same browser
environment variables.

For pattern changes, `vp test` runs every standard example through `checkLayout`
and `checkMotion`. `vp run verify-patterns` with the same browser environment
variables checks the gallery and saves a screenshot of each example in
`.local/qa/patterns/`; read them.

For catalog changes, `vp test` checks every mapped layer’s crop bounds and file
hash. Use `vp run verify-catalog` with the same browser environment variables
to check search, variants, looping previews, mobile and reduced motion.
Inspect the resulting contact sheets as well as any new animated frame sequences.
