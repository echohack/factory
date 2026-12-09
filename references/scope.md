# Scope

Read this in the Survey and Map phases. Survey writes the architecture inventory into `plan.md`; Map turns it into the semantic mapping.

## Start from the program

Read the relevant code or algorithm. Identify its input, transformations, branches,
stored state, and observable result. Choose a small example that exercises the
interesting behavior. Do not imply that visual concurrency or physical distances
measure program timing unless the data supports that.

## Match the system's real scope

A request to explain a system covers the whole system, not one path through it.
"How does OBS work" means sources, compositing, audio mixing, encoders and every
output. One frame on one belt is not enough. Before you arrange anything, write an
architecture inventory from the code. Give a file reference for each item:

- threads and processes, and what each one runs on its own clock
- queues, caches and buffers, with their bounds
- each kind of data that moves (video frames, audio chunks, packets, requests)
- fan-out and fan-in: one producer feeding several consumers, or one stage that
  joins several inputs
- every rule that drops, repeats, reorders, blocks or retries data

Draw every component that a regular user or contributor would name when they
describe the system. Independent threads become parallel lanes that run at the
same time. They do not become stages of one line. Use a single line only when the
program really is one path. Smaller examples are fine for data values, frame
counts or time scale. They are not fine for structure.

When the system has several major parts, such as a web frontend, a worker and a
database, or an outside service like GitHub, give each part its own named, dotted
area with the `districts` pattern.

Record omissions in the figure's reference table, each with a reason. A core data
path is never an omission: no audio in a media pipeline, no writes in a database,
no second output when the system feeds several. Before you build, ask what an
expert in the system would say is missing. Add it, or record why it is out of
scope. Scale time when you must, but keep the real ratios between rates, and
state the scale.

Write the semantic mapping before arranging objects. Use
[references/programs.md](programs.md) for mapping choices. A belt is a
stream, an inserter is a discrete handoff, a chest is stored state, an assembler is work, and a splitter
can represent a branch. A cache needs hit/miss behavior; a queue needs ordering.
The name of the prop alone is not the explanation. Then choose factory patterns
for the arrangement, as [build.md](build.md) and [patterns.md](patterns.md) describe.

Keep the model pure and independently executable. Compute displayed values,
counters, highlighting, and machine activity from that model. Animation may
interpolate between events, but it must not invent work, lose values, or change
the answer. A stopped machine is visually stopped.
