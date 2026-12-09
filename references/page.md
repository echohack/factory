# The page

Read this in the Page phase, and in the Check phase when a check fails.

## Make the mechanism legible

Use Factorio’s native tile plane and fixed sprite perspective. Do not apply an
additional isometric transform. Preserve contact points and anchors, draw shadows
behind objects, and keep values visibly associated with their current owner.
Place every building, belt and inserter by the ground rules in `patterns/rules.mjs`.

Read [references/inserters.md](inserters.md) before wiring a scene.
Show pickup, a closed hand carrying the item, release, and an empty return.
The item follows the hand while held, occupies a real belt lane while travelling,
and enters the destination inventory only at release. Include hand contents in
conservation checks; never count a value in both a chest and an inserter.
Start machine work after its input arrives.

Useful detail includes real machinery, connections,
status lamps, and stock; decorative machinery should not imply nonexistent work.

Start the page with the scene's workbench. Put no masthead, wordmark, edition
label, eyebrow, or headline above it. The workbench header names what the figure
explains, with a one-line description, never playback status or event counts. Keep
labels close to their stations. Label conventions where they appear in the diagram:
a wire's meaning beside the wire, a flag beside the station that sets it. Use one
word for one action everywhere: if three consumers read a table, all three wires
say READS. Reveal a failure, rejection, cache miss, or bottleneck through behavior
as well as color.

Loop the factory from the moment the page loads, like a real factory that never
stops. `startFigure` plays the trace on a loop: after the last event it starts
again from the first. Nothing starts or stops the loop: no play, pause, step or
reset buttons, no keyboard shortcuts, no speed or input selectors. A click on a
phase heading jumps to that phase, and the loop continues from there. The figure
runs one example at one speed; compare other scenarios or inputs in the
reference tables.

Inside the scene's workbench, put nothing under the canvas; the reference tables go
below the workbench in frames of their own. Do not add a row of controls, narration or status
lines, legends, phase tabs, a code listing, a live-state panel, or a footer of
notes, disclaimers or links anywhere on the page. The scene and its
readouts carry the state. Announce completed events in a visually hidden live region,
and show load errors visibly. When the program runs in phases, list the phase
headings top-down in a narrow sidebar on the left of the scene: pass them as
`steps` to `startFigure`, which draws them with `kit/process.mjs`. Use headings only. Give the active heading a lighter background
and the amber rule, mark earlier headings done, and let a click jump to a phase. On
phones the headings stack above the scene. Run independent work, such as separate
consumers of one table, in parallel lanes: their headings light together, and each
lane finishes on its own. Parallel lanes show independence, not measured timing.

Put reference material below the figure in static tables that do not re-render
during playback: each operation's inputs, rule or curve, and parameters, plus a
worked example computed from the model. Frame each table like the scene: the
same workbench frame and header over the same textured floor, but no tile grid.
Draw it as a plain table: a filled header row, a thin divider between rows, and
room around each cell. Give each table a heading and no description. The
example's Operations table shows the pattern. Start header text, phase headings
and table text on one left edge.

Write every visible string plainly. Use titles, labels, and table cells. Cut
taglines, explanatory paragraphs, and em dashes.

Use the midnight blueprint treatment: near-black navy framing, a deep blue
floor, restrained Campfire fuzz and grain, a quiet blue tile grid, soft white station
labels, dark steel-blue controls, amber activity, and narrow checker gutters. Keep the factory floor the visual focus. Read
[references/design.md](design.md) for the material recipe and provenance.
Preserve the grid and labels when improving machinery or layout.

Fit the scene at narrow widths; reflow its stations when simply shrinking would
make values unreadable. Supply a DOM/text equivalent of the important state.
Under reduced motion the loop keeps running, but draws each event's state without
movement in between. Suspend the loop while hidden or offscreen, without a
catch-up jump on return.
