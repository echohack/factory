# Kit contracts

`kit/trace.mjs` exports `TracePlayer(events, initialState, { loop })`. Each event
has `before`, `after`, a positive `duration` in milliseconds, and optional semantic
fields consumed by a scene. `update(ms)` advances only while playing;
`step()` commits one event and pauses; `seek(index)` selects a committed event
boundary and pauses; `reset()` clears playback. `snapshot()` returns the current
committed state, current event, its progress, index, and completion status. With
`loop: true`, playback never stops: after the last event the player starts again
from the first. Figures call `play()` after `seek()`, so a phase jump keeps the loop
running. The caller owns visibility and requestAnimationFrame. Event duration is
presentation time.

`kit/sprites.mjs` exports `loadSprites(baseURL, {ids})` and `SpriteAtlas`.
Pass an ID list to decode only the sprites used by a scene. When the page holds an
element with the ID `factory-art`, exported as `PACKED_ART`, `loadSprites` reads
`{ manifest, files }` from its JSON, with one data URL for each file, and fetches
nothing. `shareFigure` in `scripts/share.mjs` writes that element when it packs a
figure into one HTML file. `spriteFiles` and
`spriteLayers` enumerate all variants and multi-file pages. Load from the
importer’s manifest URL directory. `draw(ctx, id, x, y, options)` anchors an object
at its ground center. `tileSize` determines pixels per tile; `frame` is a frame
index; `direction` is a zero-based source-sheet view; `variant` selects a named
composition such as `east`, `on`, or `entrance-north`. Consult `catalog.json` for
valid choices. Animated frames can cross source files and follow frame sequences. Drawing supports `pass: 'shadow'` or
`'body'` so a scene can draw all shadows first, then bodies in ground-y order.
Icons use a separate `drawIcon` helper. Missing IDs and invalid variants throw.
`drawInserter(ctx, id, arm, options)` draws a native platform or articulated arm.
The arm supplies `pivot`, `pickup`, `drop`, `flow`, `hand`, and `closed`. Draw
passes `shadow`, `platform`, then `arm` in the scene's appropriate depth order.

`kit/scene.mjs` exports `FactoryScene(canvas, atlas)`. `render(layout, view)` fits
tile coordinates into the responsive canvas. Layout contains `width`, `height`,
`objects: [{id,sprite,x,y,label,caption}]` and axis-aligned `belts` with `from` and
`to` tile points. Each belt segment uses native east/west/north/south artwork.
For corners, provide explicit native variants with `beltTiles` rather than rotating
an image. Belt directions 4–11 are the native corners, named by the edges they
join: east to north, north to east, west to north, north to west, south to east,
east to south, south to west and west to south. Direction 4 takes items in at the
east edge, so they travel west, and lets them out at the north edge. Let `belt()`
in `patterns/build.mjs` pick corners from a path instead of choosing them by hand.
A belt tile may also set `sprite` and `variant`, such as an underground entrance,
a splitter or a pipe shape. A view contains machine frame indices, an active object, a token path
and progress, and optional object readouts. Text labels remain upright and are
part of the Canvas picture; the page must supply a DOM state equivalent.
Objects can set `variant` and `direction`; `view.variants` and `view.directions`
override these by object ID for state changes. An arm can set `sprite` to select
an inserter rig. Long-handed geometry must be specified explicitly; the automatic
transport planner continues to place adjacent, standard-reach inserters.

Optional `labelX`, `labelY`, `readoutX`, and `readoutY` place annotations in tile
coordinates. `labelPlate` adds an opaque backing, sized to the text, where a label crosses a belt.
A layout's optional `wires: [{from, to, color, shadow}]` hangs copper, red or green
wires between points in tile coordinates, over the machines; `poleWire` and
`circuitWire` in `patterns/build.mjs` give the game's connection points. Optional
`notes: [{text, x, y}]` writes a short plain label on the floor, such as a wire's
condition beside the inserter it gates. A token with an empty `value` draws only
its icon.
A layout's optional `areas: [{label, x, y, width, height}]` draws each major part
of a system as a dotted rectangle in tile coordinates, under the belts and
machines, with its name on the top edge. `labelEdge: 'left'` runs the name down the
left edge instead, for phone layouts that turn the desktop layout sideways. Give
the phone layout its own rectangles; a plain transpose rarely clears its labels.
The floor is transparent over a dark CSS material; Canvas draws the tile grid.

`kit/transport.mjs` exports `connectStations`, `connectLayout`, `swing`, and
`transferView`. A connection may carry `{ shift }` as a third element: the source port
moves that many tiles along the building's face, so a 3x3 machine can feed up to
three parallel belts from one side. The target must sit on the shifted line. The example declares station sizes and connection pairs in
`layout.mjs`; `connectLayout` supplies belt tiles and adjacent inserters.
The view includes `arms` and a `token` with an explicit `position` and optional
`heldBy`. Set `token.icon` to an item ID to draw a different token than `item`. A scene with
work running in parallel passes `view.tokens` (several tokens) and an array for
`view.active`; compose arm poses by calling `transferView` once per running transfer. Read `inserters.md` for the event and ownership contract.

`kit/process.mjs` exports `processOutline(root, steps, { onJump })` for the phase
headings beside the scene. Steps are `{ key, title }`. `set(key)` highlights one
heading and marks earlier ones done; `set('done')` completes them all. For phases
that run in parallel, `set([keys], { done })` highlights several headings and names the
finished ones. With `onJump`,
each heading is a button that seeks to the start of its phase. The figure supplies
the CSS; copy the `.process-*` rules from the example's `style.css`.

The array example model is independent from the kit. Its event `phase`, `from`,
`to`, `value` and `message` fields connect semantic events to scene stations, the
phase outline and the screen-reader announcements. For a new algorithm, write a new model and choreography;
do not force it into filter/map/reduce.

Limitations: fixed perspective, no general Factorio simulation, no routing solver,
no arbitrary prototype renderer. Belts end at inserter pickup/drop tiles outside
buildings. Belt speeds and arm projection are illustrative unless measured.
