# Building a scene

Read this in the Map and Layout phases.

## Build from factory patterns

A factory pattern is an arrangement that Factorio players build again and again,
with one fixed software meaning: a worker row is a worker pool, a splitter fan-out
is a load balancer, backpressure is a full belt that stops its producer. The
library in `patterns/` holds them in six families, with the ground rules every
scene obeys, builders for their parts, and a running standard example of each.
Read [references/patterns.md](patterns.md) before you lay out a scene,
search with `vp run patterns <term>`, and open
`https://factory.localhost:1355/#patterns` to watch the examples run.

Pick a pattern for each item of the architecture inventory by what the code does:
a queue between threads is a belt handoff or a buffer chest, a pool of identical
workers is a worker row, a retry is a loop or recirculation, a rate limit is a pump
gate or a circuit limit. Lay out the parts as districts, place each part's patterns
inside its area, then route the belts between them. Keep each pattern's rules; only
its size and counts follow the program. When no pattern fits, build from the ground
rules and say so in your plan.

The ground rules replace any placement you would otherwise improvise: an inserter
stands between a building and its belt, belts never run into or under buildings,
arms reach exactly the game's tiles, undergrounds pair up, pipes join only where
they connect, areas keep apart, and poles power what they draw. Run `checkLayout`
from `patterns/rules.mjs` on every layout, in the figure's tests, and expect no
violations.

## Build from the kit

Start a figure with the scaffold. `vp run new <name>` writes a working figure to
`examples/<name>/`: a pure model with its tests, a desktop and a phone layout
that pass `checkLayout`, the page, its `assets.json`, and an empty `plan.md`. For
a figure outside the skill, run `node <skill>/scripts/new-figure.mjs <name> --dir
<folder> --kit <import base>`, where the import base is how that folder imports
the skill, such as `factory-skill`. Replace the starter's model, layout, view and
tables, and keep its structure.

The page runs on `startFigure` from `kit/figure.mjs` with the styles in
`kit/figure.css`. `startFigure` owns the loop, playback, visibility, reduced
motion, the phase headings, narration, load errors and `window.factoryDemo`. A
figure supplies its trace, its layouts, a `view` for each frame, a `describe` for
the scene's text equivalent, and its tables. Do not copy the loop or the base
styles into a figure; add only the rules the figure needs below the `@import`.

`examples/array-pipeline/` is a complete small figure. Its filter/map/reduce
trace matches JavaScript’s eager array evaluation: all filtering happens before
mapping, then reduction. Do not silently draw it as a fused streaming pipeline.
Use it as an example, not as a required subject or fixed layout.

A figure is a folder with an `index.html`, modules that import the kit, and an
`assets.json` that lists the sprite IDs it draws as `{ "ids": [...] }`. Vite
picks up every such folder as a page. The sidebar lists it by its `<title>`,
after `Factory ·`, with the icon of the object that `"icon"` in `assets.json`
names. `kit/trace.mjs` provides deterministic looping playback and stepping.
`kit/sprites.mjs` draws supported native sprite layers; `kit/scene.mjs` provides
tile coordinates, belts, objects, moving value tokens, and machine activity.
`kit/transport.mjs` places adjacent inserters and supplies pickup, carry,
release, and return poses. See [kit.md](kit.md) before extending their
interfaces.

Choose from the library before inventing an asset selector. Read
[catalog.md](catalog.md) and search with `vp run objects <term>`. The search
prints each match's ID, roles, footprint, directions, frames, variants and notes,
and the fixed meaning of each item token. Do not open `assets/catalog.json` or
`assets/manifest.json`: they are large, and the search prints what a scene needs.
The library holds 68 world objects and 28 item tokens. Use different objects when
their roles help explain the program, not just to decorate it.

Every object carries terms from the shared vocabulary in `catalog/vocabulary.mjs`,
such as `load balancer`, `write-ahead log` or `dead letter`; search them with
`vp run objects <term>`. Each item token has one fixed meaning, which the search
prints: an iron plate is always a record, copper cable a packet, an electronic
circuit a request. Carry each kind of data on the token with that meaning, and
never give a token another meaning.

Load only the IDs a scene uses. To expand the library, `vp run assets` reads the
game's `data/` folder and its `--dump-data` and `--dump-icon-sprites` output.
Read [assets.md](assets.md) for locations, coverage and limitations. The game
data is the source of truth for dimensions, offsets, directions, and frame
counts. Do not guess crops or substitute item icons for world entities without
making that visual choice explicit.
