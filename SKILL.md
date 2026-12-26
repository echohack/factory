---
name: factory
description: Build interactive visualizations of programs, algorithms, and software systems using Factorio objects and locally imported game artwork. Use when the user asks for a Factorio-style explainer or invokes /factory; map execution state to belts, inserters, machines, items, buffers, and circuits.
metadata:
  opencode/slash: "true"
---

# Factory

Explain a program as a working factory. Moving items are values, machine cycles are
operations, and accumulating stock is program state. The mechanism should make the
program understandable before the reader studies its labels.

Requires a Node.js release that `engines` in `package.json` allows (Node.js 24 runs
everything, Portless included), a browser, and Factorio artwork imported from the user's
own copy of Factorio 2.0 with Space Age. The repository ships the library's
manifest and catalog but no game art. If `assets/` holds no PNG files, stop and
ask the user to import it as the README's Game assets section describes. Never
download Factorio art from anywhere else.

The repository is laid out by job: instructions here, reusable
code in `kit/`, the object library in `catalog/`, factory patterns in `patterns/`,
complete examples in `examples/`, focused guidance in `references/`, and
deterministic preparation/checking tools in `scripts/`.

## Work in phases

A figure is built in six phases. Each phase reads `plan.md` in the figure's folder
and the files the table names, does its own work, and writes its own section of
`plan.md`. The plan carries everything the next phase needs, so any phase can start
in a fresh context, without the conversation or the reading of the phase before it.

| Phase | Reads | Writes | Done when |
| ----- | ----- | ------ | --------- |
| 1. Survey | the program's code and docs; [scope.md](references/scope.md) | `plan.md` Inventory | every item has a file reference, and the expert question is answered |
| 2. Map | `plan.md`; [scope.md](references/scope.md), [programs.md](references/programs.md), [patterns.md](references/patterns.md), [build.md](references/build.md) | `plan.md` Mapping | each inventory item has an object, a token, a pattern and a district, or an omission with a reason |
| 3. Model | `plan.md`; [programs.md](references/programs.md), [inserters.md](references/inserters.md) | `model.mjs`, `model.test.mjs`, `plan.md` Model | tests prove the result, conservation, edge inputs, and that stepping and playback agree; the Model section lists the exports, events, state and routes |
| 4. Layout | `plan.md`; [build.md](references/build.md), [patterns.md](references/patterns.md), the Layout section of [kit.md](references/kit.md), [design.md](references/design.md) | `layout.mjs`, its tests, `assets.json`, `plan.md` Layout | `vp test` passes, with `checkLayout` on the desktop and phone layouts, and every station the model names has a place on both |
| 5. Page | `plan.md`; [page.md](references/page.md), [kit.md](references/kit.md), [inserters.md](references/inserters.md), [design.md](references/design.md) | `app.mjs`, `index.html`, `style.css`, `plan.md` Page | `vp test` passes, and the page loads and plays in `vp run check` |
| 6. Check | `plan.md`; [verification.md](references/verification.md), [page.md](references/page.md), and the Layout section of [kit.md](references/kit.md) when a label or layout check fails | fixes, `plan.md` Check | `vp run check` passes and the contact sheet matches the inventory |

Start with the scaffold. It writes a small working figure and an empty `plan.md`
with one section per phase:

```sh
vp run new <name>
node <skill>/scripts/new-figure.mjs <name> --dir <folder> --kit factory-skill
```

The first form writes to `examples/`. The second writes a figure outside the
skill; `--kit` is how that folder imports the skill.

A subagent starts cold: it rereads the skill, the plan and its references, and you
then read its reply, so delegate a phase only when that cost buys something. When
you can start subagents, run Survey in one if the program is large, since it reads
the most, decides the least and hands back only the Inventory; run it on a smaller,
faster model when you can. Do Map yourself, on the strongest model, because the
mapping decides whether the figure is right. Model, Layout, Page and Check build on
each other's code, so run them in one context, yours or one subagent's, and hand off
to a fresh subagent through `plan.md` at a phase boundary only when the conversation
has grown long. Give a subagent the skill folder, the figure folder, the source
location and its phases, and tell it to read `SKILL.md`, do only those phases, and
reply with what it wrote, what failed and what the next phase must know, leaving the
details in `plan.md`. Read `plan.md` after a subagent finishes instead of the files
it read. Without subagents, run the phases in order; when the conversation grows
long, tell the user that they can clear it at a phase boundary, because `plan.md`
holds the work.

## Spend context on the program

- Search the library with `vp run objects <term>` and `vp run patterns <term>`.
  Never open `assets/catalog.json` or `assets/manifest.json`.
- Read source files in the parts you need. Put findings in `plan.md` with a file
  reference, not in the conversation.
- Every later phase reads the whole plan, so keep each section of `plan.md` under
  about 5 KB: decisions and facts with their file references, not the reasoning
  behind them.
- Learn the earlier phases' code from `plan.md`, not by reading their files. The
  Model section lists the model's exports, events and state, and the Layout section
  lists the stations and what the view must draw. To check one value, import the
  module in a one-line script.
- The references document the kit and the patterns. Open kit, pattern or example
  source only for a question the references do not answer, and read only the part
  that answers it.
- Change files with small edits. Do not rewrite a whole module to change a few
  lines, and do not read a file back after writing it.
- Build the page on `startFigure` from `kit/figure.mjs` and the styles in
  `kit/figure.css`. Write only the figure's model, layout, view and tables.
- Check a page with `vp run check <url>`. It prints one line per check and writes
  one contact sheet. Read the sheet; open a single screenshot only to look closer.
  Never dump the page through browser tools such as a page read, page text or a
  DOM snapshot: the scene is a canvas, and the check already reads the page.

## Principles for every phase

Explain the whole system, not one path through it. Independent threads run in
parallel lanes, and each major part of a system gets its own dotted area. A core
data path is never an omission. Smaller examples are fine for values, counts and
time scale, but not for structure. [scope.md](references/scope.md) has the full
rules.

Keep the model pure and independently executable. Compute displayed values,
counters, highlighting and machine activity from that model. Animation may
interpolate between events, but it must not invent work, lose values, or change
the answer. A stopped machine is visually stopped.

Draw no status dots. A station shows its state through its machine, its stock or a
wired lamp that the model drives, and its name turns amber while it works.

A belt is a stream, an inserter is a discrete handoff, a chest is stored state,
an assembler is work, and a splitter can represent a branch. Each item token has
one fixed meaning; carry each kind of data on its token. Place every building,
belt and inserter by the ground rules in `patterns/rules.mjs`.

## Commands

Every command runs through Vite+. From the skill directory, after `vp install`:

```sh
vp run dev
```

It serves every figure with live reload at `https://factory.localhost:1355`,
through Portless, which needs Node.js 24 and runs as the user on port 1355.
Never run Portless with sudo, on port 443, or as a startup service
(`portless service install`); if it asks for sudo, stop and tell the user.
The home page is a sidebar of every figure. Open
`https://factory.localhost:1355/#<figure>` in the user’s external browser to show
one in it; `/<figure>/` shows the figure alone, the object browser is `#catalog`,
and the pattern gallery is `#patterns`.
The Share button at the top right of a figure saves it as one HTML file that
opens from disk with no server and no network. Use it when the user wants to send a
figure to someone. The file holds game art: the user sends it to a person, and
nobody hosts it or commits it.
Without Portless, `vp dev` serves the same pages on localhost. `vp build` writes a
static site to `dist/` with only the sprites each page lists, and `vp preview`
serves it on port 4173. `vp run assets` regenerates the library from the user's
game files, and `vp test` runs the tests. Generated output is ignored by Git.

`vp run new <name>` makes a figure, and `vp run check <url>` checks one in a
headless browser; see [verification.md](references/verification.md) for its setup.

When refining, remove superseded directions. Keep only the chosen implementation
and a baseline if comparison remains useful. Deliver the working figure and
briefly state what it explains and any material limits.

## Asset boundary

Factorio artwork belongs to Wube Software. Git ignores the imported PNGs in
`assets/`; only `manifest.json`, `catalog.json` and `materials/` are tracked. Never
commit game art or built output. New asset selections belong in
`catalog/objects.mjs`; regenerate their hashes and manifest with `vp run assets`.
A factory should copy only the sprites it uses. This skill does not publish
anything, install unrelated software, or change game files.
