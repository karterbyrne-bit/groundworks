# House rules for Groundworks

## Who it's for

Groundworks is for football, rugby and athletics fans sketching their dream grounds, plus Wrestleball. Fun comes first; the safety checks are a bonus, not the point. Wrestleball is the owner's own made-up sport: it stays, and it isn't a mistake to "fix". It's hidden from the public on purpose: it only shows on a device where the site has been opened once with `?wrestleball` on the end of the address (designs that already use it open anywhere).

Visitors see the app as **Stadio**, at buildstadio.app. Groundworks is the project's own name.

## Talking to the owner

- The owner isn't a developer. Explain everything in plain English: what changed, what it means for the app, and what (if anything) they need to do. No jargon without a one-line explanation.
- Don't add features that weren't asked for. If you spot a good idea, suggest it instead.
- One job per request. Keep changes small and focused.

## Editing

- Only edit files in `src/`. Touch anything else (tests, docs, `build.mjs`) only when the request is about it.
- Never hand-edit `index.html`. It's built from `src/` by `npm run build`.
- `build.mjs` joins the files in `src/` into one shared scope, in the fixed order listed in its `FILES` list. Anything a file uses at start-up must be defined in that file or an earlier one. If you add a file, add it to `FILES` in the right place.

## After every change

1. Run `npm run build` and `npm test`. Both must pass. (The test opens the app in a real browser and can take up to about 20 minutes.)
2. Commit the rebuilt `index.html` along with your changes. GitHub checks it matches `src/`.

Claude Code sessions run the full `npm test` locally before opening a pull request. GitHub's "Check" runs only on pull requests, and runs the quicker `npm run test:quick` (the pinned capacities, then the main features at phone size) to save Actions minutes. To have GitHub run the full test, add the `full-test` label to the pull request, or run "Check" by hand from the Actions tab.

## Capacities are pinned

`tests/expected.json` holds the exact capacity and number of check issues of the default design and every preset. `npm test` fails if any of them changes, and shows the old and new number.

- If a capacity or issue count changes, tell the owner which presets changed, by how much, and why.
- Only run `npm run update-expected` (which rewrites `tests/expected.json`) once the owner has agreed the change is intended. Never update it just to make the tests pass.

## Budget

Groundworks has to stay quick on a phone, so its size is capped.

- `index.html` must not grow past **1,180,000 bytes** (raised by the owner on 30 December to make room for corner gaps and the stairs between seats and terracing) without the owner's OK. If a job would push it over, say by how much and why, and ask first.
- `build()` in `src/build/stadium.js` must not grow past **29 lines** (its length since it was split into stages; it was 1,293). It only lists the stages in order: the work goes in the stage files, and new features go in their own files, called in one line.
- Before adding any new control (a switch, slider, menu or button), check whether an existing one could do the job, and say which you checked.
- At the end of every job, report `index.html`'s size and `build()`'s length:
  - size: `wc -c < index.html`
  - length: `awk '/^function build\(/{s=NR} s && /^}/{print NR-s+1; exit}' src/build/stadium.js`

## Map of the files

| File | What it does |
|---|---|
| `src/boot.js` | Starts first: the loading screen, the friendly error card, and offline support |
| `src/data.js` | Sports (football, rugby, athletics, Wrestleball and a plain floor), seating types, safety rules, architectural styles and presets, and opening old designs that used a removed sport as football |
| `src/core.js` | Geometry, tier stacking and sightline maths, the 3D scene and materials |
| `src/build/basics.js` | Shared building helpers: who gets each corner, row counts, colour-tinted materials, the pieces of a bowl |
| `src/build/atmosphere.js` | Seat patterns and lettering, the crowd, away end and home end, players, the Mexican wave, sky, scenery, day and night, the night-match spectacle (LED halo, flares, smoke, fireworks) |
| `src/build/architecture.js` | Signature architecture: outer skins, arches, ramp towers, entrance towers, the plaza, lattice pylons |
| `src/build/fittings.js` | Floodlights, screens, sponsors' boards and banners, the tunnel and dugouts, wheelchair spaces, entrances |
| `src/build/walls.js` | The outside walls: façade looks, brick/concrete/metal/timber textures, lettering, windows |
| `src/build/roofs-site.js` | Roof-edge floodlights, the surroundings (roads, rivers, houses), roof trusses and lamp heads, roof sheeting |
| `src/build/ground-roof.js` | The one roof over the whole ground: its rafters, trusses and girders, and the famous roofs to start from |
| `src/build/trusses.js` | The big trusses that carry a stand's own roof: the goalpost truss along its front edge, and the one along the top (on posts, on legs outside, or a great arch), all dead straight from above |
| `src/build/neighbourhood.js` | The streets, terraced houses, car park, trees and bigger buildings round the ground (decoration only), and roads that snap to the plot's edge |
| `src/build/views.js` | Obstructed views: which seats have pillars, overhangs, masts or screens in the way, and how badly, plus the amber/red colouring |
| `src/build/leveller.js` | The tier leveller: an upper tier set to line up with the same tier of another stand |
| `src/build/setup.js` | Stage 1 of `build()`: measures the ground, clears the scene, and makes the checks that come before any stand is drawn |
| `src/build/gangways.js` | Finds the straight line each gangway and exit tunnel climbs, square to the rows, and the gaps it leaves in the seats |
| `src/build/tiers.js` | One tier of a stand: its checks, its rows, gangways and exits, and the tunnel, dugouts and platforms cut into it |
| `src/build/stand-outside.js` | The outside of a stand: its own roof, towers, entrances, walls and names |
| `src/build/stand.js` | One stand, bowl or corner: the order it's built in, and working out its tiers before anything is drawn |
| `src/build/layouts.js` | Lays out the whole ground: a bowl, four stands or a mix, and the one roof over it all |
| `src/build/totals.js` | Adds up capacity, cover and views, and makes the checks on the ground as a whole |
| `src/build/track.js` | The see-through running track guide, laid over a football or rugby ground (a picture only) |
| `src/build/finish.js` | The last stages of `build()`: turns it all into 3D, with the floor, crowd, surroundings and lights |
| `src/build/stadium.js` | `build()`: the list of stages, in order, plus the one-tap fix search |
| `src/ui/cards.js` | The Results tab's cards: warnings grouped by cause in plain words, and the one-tap fixes behind their buttons |
| `src/ui/readout.js` | The capacity, the size comparison, the figures under Details (a closed section of Results), pop-up messages, and the tabs of controls (Start, Ground, Seats, Roof, Outside, Look, Results) |
| `src/ui/camera.js` | The camera and saved views, the kick-off flyover and its video, dragging handles and the plot in 3D, the drawing loop, light/dark theme, undo/redo and autosave |
| `src/ui/stand-editor.js` | The stand picker and stand editor shared by the Seats, Roof and Outside tabs (tiers, roofs, walls, stand presets and my stands), and the one roof over the whole ground |
| `src/ui/ground.js` | Seating sizes and rules, floors and sports, the site plot and surroundings, screens, layouts, Architecture (on the Outside tab), the preset buttons |
| `src/ui/saving.js` | My stands, saved designs, design codes, share links (long and short), Save as image, the poster and Surprise me |
| `src/ui/simple.js` | Simple and Advanced: which controls Simple shows (new visitors start in Simple) |
| `src/ui/welcome.js` | The welcome card, the guided tour of a first build, the install tip, help, keyboard shortcuts, keeping the controls in step with the design, and starting the app |
| `src/ui/analytics.js` | Counts visits and which features get used (GoatCounter): names only, on the live site only. (Vercel's own visit counter is added by `build.mjs`.) |
| `src/styles.css`, `src/body.html` | The page's look and layout |
| `src/fonts/` | The typefaces built into the page, and their licences (numbers and small labels use each device's own typewriter-style font) |
| `build.mjs` | Joins and minifies `src/`, three.js, the fonts and Vercel's visit counter into `index.html`, and makes `dist/` (what the live site serves), the sitemap and robots.txt |
| `slim-three.mjs` | Used by `build.mjs`: leaves out the parts of three.js's drawing code (shaders) the app never uses, worked out from `src/`, and squeezes the rest |
| `grounds/` | The real grounds: their list (`grounds.json`, which the Start tab reads too), pictures, and `pages.mjs`, which `build.mjs` runs to make one small web page per ground (e.g. Carrow Road) |
| `api/` | Short share links: `share.js` stores a design and its picture, `s.js` opens the link |
| `sw.js`, `manifest.webmanifest`, icons, `og.png` | Offline support, installing it as an app, and the picture shown when the site is shared |
| `vercel.json` | How Vercel builds and serves the site |
| `docs/NFRs.md` | Targets for how well it should work (speed, size and so on) |
| `tests/smoke.mjs` | Opens the app in a real browser, checks the pinned capacities, then clicks through the main features (`--quick`: at phone size only) |
| `.github/workflows/check.yml` | GitHub's check on each pull request: the build matches `src/`, then the quick test (or the full one with the `full-test` label) |
| `tests/expected.json` | The pinned capacity and issue count of every preset |

`build()` passes one shared set of working variables, `ALL`, from stage to stage. Each stage takes what it needs from it at the top and adds what it worked out at the bottom. `STAND` and `TIER` do the same for one stand and one tier. A number that several stages change (such as `ALL.total`) is always written with its prefix, never copied out first.
