# Crosscut

duel.ts handles hook tension, bursts and feedback. sim.ts couples this to drag, spool length, feeding, telemetry, player orientation and the Crosscut hunt. The tigerfish model in tiger.ts uses a generated side-view texture on a sectioned body with articulated tail, fins and jaws. crosscut.webp is embedded by Vite. Other scaled fish use a procedural scale texture. No external image requests are needed at runtime.

Run npm test, then node tests/world.mjs, node tests/routes.mjs and node tests/chase.mjs. The normal fight tests now vary player input with line pressure. The browser hunt test checks a manual failed encounter with real inputs. The complete film test and mobile smoke test use Short fights. The simulation win tests use scripted input. They do not estimate player success rates.

# Wild Waters • landing and reel update

Added mouse tracking with transient rod movement, resistance under load, broader size bands, a decimetre ruler, release awards and an HQ register. The new save fields are optional when loading older files. Run npm test for the simulation checks. The Playwright check node tests/mouse.mjs checks aim from the recorded cast direction.

# Lost Signals • Amazon update

The receiver points at a simulated individual. The save holds the seed, receiver state and tagged measurements. The six callsigns correspond to six Amazon species. Recovered lengths determine the scale of mounts in the lodge. The freshwater fish models have procedural fin membranes and revised body colouring. The audio uses Web Audio synthesis. Night insects appear in dry conditions along the Amazon banks.

Run npm test for 25 checks including 20 seeded tracking campaigns with 120 recoveries, bycatch retries, persistence and the lift window. These use scripted aiming, auto strike and short fights for the capture trials. The separate lift test uses normal fight duration. Run node tests/signals.mjs with the same setup as campaign.mjs for browser navigation and persistence. The browser migration test accepts the immediately preceding season build. Earlier test results below refer to the corresponding builds.

# World expeditions • 16 December 2026

The notes below this section describe earlier versions. The current prototype adds a ten-case Atlas, trophy behaviour, changing conditions, fishing techniques, a walkable headquarters and documentary production. Atlas data and campaign state live in atlas.ts. See landscape.ts for procedural scenery, film.ts for rendering and export, sim.ts for the fishing simulation and survey.ts for persistence.

## Reproducing the checks

Run npm ci with Node 24, then npm test and npm run build. All 23 tests passed. The following checks use the scenario scripts included in tests.

- node tests/world.mjs landed 160 targets across ten destinations, eight start times and two fight lengths using assisted input.
- node tests/chase.mjs compared four long runs. Holding position exhausted the spool in each one. Pursuing the fish succeeded in all four.
- node tests/routes.mjs landed 120 assignment fish on the original route.
- Set URL to the built index.html file URL with ?gl2 and CHROME to your Chromium executable, or use the HTTP server in the workflow. VIDEO=1 node tests/campaign.mjs completed a Congo film at 96/100, downloaded it, upgraded the lab, walked inside HQ, reloaded and departed for the Mekong. This option writes ../film.webm.
- node tests/upgrade.mjs followed by the path to the previous standalone HTML checked loading a prior save with credits, settings and a photo. The original photo route and mobile emulation also passed.

Browser checks used software WebGL 2 on Linux. The unsigned Windows archive reuses the previous Electron runtime with an updated app.asar. Its extracted HTML and desktop entry points matched the tested files. Native Windows execution, physical phones and hardware WebGPU remain unverified. Regional sites share a 944 m course. These checks measure reachability under scripted inputs, not difficulty or biological realism.

---

# Development record • 16 December 2026

## Current build

A first catch is playable. B and C are partial. The procedural route spans 944 metres between six stops. Six provisional fish profiles share a fixed 60 Hz simulation. The two named arapaima are present at spawn. The notebook supports two evidence routes and early catches. Gear, contacts, field records and JSON transfer are functional prototypes.

## Verification

- Node 24.24.0, Three 0.187.0, TypeScript 7.0.2, Vite 8.4.4 and Playwright 1.66.0. The lockfile pins the dependency tree.
- Eleven Node regression tests exercise catch and release, retry, no fish, motor noise, slack, spool and overload, root deflection, deterministic stepping, both evidence routes, early trophy, migration and content IDs. The timing route uses a controlled simultaneous observation. These tests do not establish human playthrough pacing.
- Linux container, AMD EPYC 9V74, Node simulation only, 20 runs of 7,200 steps. Median 74.56 ms per run and p95 84.15 ms. This is CPU simulation throughput only.
- Headless Chromium 158 on SwiftShader WebGL 2, 960 × 540, High scale, nested production path. Verified cast, strike, reel, landing, release, reload, notebook, boat and underwater camera. Inspected 1050 × 450 recovery view. Chromium software WebGPU initialised but failed swap-chain presentation. Verified recovery to WebGL 2. No hardware frame rate claims.
- Electron 45.7.0 Windows x64 packaged on Linux. Native Windows launch, controller, Windows file transfer, GPU hardware and Steam remain unverified.

## Next work

1. Verify the installed app offline on Windows and test the same bend on native WebGPU. Play through both solutions manually. Profile extended sessions, camera movement and photo recovery. The renderer currently culls preallocated scenery groups. It does not stream them from disk.
2. Improve the solver and cover contacts, handling, dynamic weather, shoreline access, boat collision and transitions. Walking is limited to platforms. Presentation, fish feeding and contact physics are simplified. The current line uses stretch, drag and visual sag. Gear is preset based. The report and manual measurements need further work. Only automatic release documentation is implemented.
3. Replace temporary geometry, including fish, foliage and boat, and add hands, characters, spatial audio and water reflections. The crew currently speaks through notebook text. Finish controller navigation, binding edits, practice and accessibility options. Saves use local storage with bounded JPEG previews rather than IndexedDB.
4. Verify local species and conservation information before expanding to 20. Add the other nine researched regions only after Amazon validation. Progression, economy, mastery, achievements, Steam adapter, Linux build and platform tests remain open. No Steam publishing.

## Sources and assets

- Original project geometry, CSS, text, generated noise, Web Audio and icon by the Soundings project, created for this build. Provisional assets. No television footage, copied artwork or licensed recordings. Three.js MIT notice in THIRD_PARTY.txt. Electron distribution includes its own notices.
- [Air-breathing ecology](https://doi.org/10.1002/aqc.3580) supports using arapaima breaths as observation cues. Study timings vary with context. Surfacing cycles in seconds, appetite, combat, size and all survey evidence are fictional game tuning. [Counting reference](https://doi.org/10.1577/M02-024.1) remains a follow-up. Other species profiles are unverified gameplay sketches, not a regional field guide.
- [Three renderer](https://threejs.org/manual/pages/webgpurenderer), [Vite deployment](https://vite.dev/guide/static-deploy.html), [Electron security](https://www.electronjs.org/docs/latest/tutorial/security), [Steamworks](https://partner.steamgames.com/doc/sdk/api).

## Dock visibility fix

The original fully retrieved line put fish 1.6 m from the angler, inside the timber landing. The close camera now tracks the fish, clears nearby solid obstacles and follows the release briefly. Normal retrieval stops at 2.95 m. Run `node tests/visibility.mjs` after installing Playwright Chromium. It compares rendered pixels with and without the subject in six views including a post, the split fig platform and the boat. This uses WebGL 2.

## Two Breaths update • 16 December 2026

This section supersedes the opening status for changed features. The Amazon remains the only playable region. The original six provisional species have new profiles and models. The arapaima patrol separately and their observation windows overlap periodically. Game seconds and all fish behaviour are fictional tuning. A pass by the ferry produces a wake. The new water shader approximates bank reflections with the river function and view direction. It does not reflect arbitrary objects. The landing walkways reach the bank. There is no free-roaming village yet.

The investigation now has a chart, photo comparisons, synchronised observation log, guided lesson, optional manual measurements, assisted documentation, a report and free fishing after reload. The five-cast practice mode leaves releases untouched. Old version 2 saves load with defaults. Loading a slot rebinds the active game to the camera and scene. The desktop protocol now accepts the exact WebGL recovery URL.

### Verification for this update

- TypeScript and production build passed. 16 simulation and save tests passed including eight different lake arrivals, independent breathing windows, an immutable filed conclusion and practice scoring.
- Chromium 158 using software WebGL 2 completed both case routes through report and reload in the standalone production file. Both used short fights, automatic strike and manual measurement. The photo route caught the trophy before interviews. The timing route used a trail camera and the live observation lens. Tests are automated and do not measure human pacing.
- First catch, records, mobile multi-touch and six visibility checks passed during development. The automatic backend probe at 1050 × 450 recovered to WebGL 2. Native WebGPU remains unconfirmed.
- Node 24 simulation only, 20 runs of 7,200 steps, median 54.73 ms and p95 88.52 ms. These figures are unrelated to graphics frame rate.
- Offline Electron x64 archive passed ZIP verification. The extracted app archive matched the production HTML and both desktop scripts byte for byte. Native Windows launch and hardware gamepad testing remain open.
- Next milestone is Amazon validation on native hardware. Improve shore and boat transitions, including docking through platforms, dynamic weather, readable surface photos in portrait, rod and cover physics, tutorial pacing and equipment progression. Verify species data before adding the remaining fourteen Amazon species. Later cases and Steam integration remain outstanding.

## River assignments update • 16 December 2026

Six home-reach assignments use the existing six species. The recommended trip equips tackle and aims the player. Fish remain in the simulation, respond to nearby bait and can still escape. Fruit, insects, cut bait and minnows affect attraction. The weighted rig settles on the bed. A sloped bed now follows the simulation depth and the underwater camera follows deep bait. Fish lengths vary deterministically across sites. Old saves retain their specimen sizes.

Awards derive from records and evidence. Purchased gear and one favourite combination persist with the original version 2 schema. The detailed log stores up to 100 new releases and exports CSV. Prior catches contribute credits and personal bests without invented catch conditions. Dawn, noon, dusk and night have different lighting and water colours. Night lights and luminous floats aid navigation. Weather changes periodically on a new game and can be overridden.

### Verification

- Type check, production build, content validation and 21 unit tests passed. The route test passed all 120 cast simulations using auto strike and short fights. It tests the supplied setups in controlled conditions and does not estimate typical player success.
- Chromium WebGL 2 completed both case routes and mobile catch and release. The fieldwork test caught a redtail at night, checked its exported CSV, bought the depth sounder, restored favourite tackle and confirmed the equipment after reload. The migration test caught a bass with the previous standalone build, opened its save with this version and verified the photo, settings, catch record and resulting credit award.
- A clean runtime-only Electron x64 package was built from the previous app manifest and the new HTML. The archived HTML, desktop and preload scripts matched their tested inputs. Windows execution, native GPU performance and physical controller play remain unverified.
- Remaining work includes human difficulty testing, independent verification of the provisional fish roster, further species and regions, more detailed traversal, reel physics and a native Windows test. No external deployment was performed.
