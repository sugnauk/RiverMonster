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
