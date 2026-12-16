# Soundings • Two Breaths

A playable development build of an original Amazon fishing investigation for keyboard and mouse. The survey, community and characters are fictional. The remaining expeditions are not yet built.

## First catch

Open the standalone HTML in desktop Chrome or Edge. Leave the view facing forward. Hold and release the left button. Wait through the first twitch and right-click on **Strike now**. Hold left to reel, press E to bring the fish alongside and E again to photograph and release. The scroll wheel changes drag. Shift gives line. If you miss, give the fish a few seconds and cast again.

Press Escape for assists and settings, or to retrieve an active line. Press Tab for the notebook and Q for tackle. Move with WASD. Aim with arrows, middle drag or L for pointer lock. E boards near a survey stop. W paddles, M toggles engine power, B anchors and C changes boat camera. U shows the underwater rig. F enters observation and a click records a visible flank. F3 shows renderer statistics. Click Resume to leave menus. Free fishing hides the case prompt and shares your records.

## Reproduce the investigation

1. Press Q and borrow Heavy with Float and Assisted. Use the short fight and auto strike options in Escape for a quick test.
2. Use Tab → Map for Bento's lift to the sheltered lake or split fig. From the arrival heading cast without steering. Keep drag at 69 N. If navigating manually, stop the motor and let the fish settle.
3. Document a release at each site, or use F and click on each surfacing animal. Select Two · flank photos in Case. You may catch the marked fish first.
4. For the second route, ask Lia to synchronise the clocks. Deploy a trail camera in Map at one of the two posts. Travel to the other and use F to photograph a surfacing animal while the remote camera records the other. Repeat during the next breath if necessary. Choose Two · timed observations. Both paths require a recorded release of the marked lake fish.
5. Return to Timber landing via Map, open Case → Lia → File report. Revisit the notebook for the result.

## Local development

Use Node 24 and npm. Run npm ci, npm run dev, npm run check, npm run validate, npm test, npm run bench, npm run build and npm run preview. The production file is dist/index.html. Append ?gl2 to force WebGL 2. F3 reports the active backend. Software WebGPU can lose its presentation surface and automatically reload in WebGL 2.

For the nested browser test use npx playwright install chromium and serve a copy of dist/index.html at /RiverMonster/ on port 4173 as shown in the build workflow. Run npm run browser. Override URL or CHROME to use another route or executable. Run URL=http://127.0.0.1:4173/RiverMonster/ node tests/probe.mjs to check the automatic backend in a wide viewport.

Use npm run windows to package the unsigned x64 application. Extract the whole output before launching Soundings.exe. No runtime connection or account is required. GitHub Pages requires the repository Pages source to be GitHub Actions. Deployment is limited to main.

Autosaves are local to the browser origin. Use Escape → Saves at rest to export JSON before switching browsers, changing file paths or moving to desktop. Import restores the exported state. Three slots and one previous autosave use local storage. The desktop also writes survey.json in Electron userData. On startup the browser store is checked first, then its backup, then the desktop file. Recover at landing resets navigation without losing records. Interrupted fights return to the pre-cast checkpoint.

## Touch controls

Touch devices enable the controls automatically. On a hybrid device you can enable them in Menu. The `?touch` URL option also enables them for testing.

Drag the Move stick to walk or steer the skiff. Swipe anywhere on the river to aim. Hold Cast and release to throw. Tap Strike on the take, hold Reel, and use Give line during a run. Tap Alongside and Release to document the catch. Notebook and Tackle open the field menus. More contains the camera, boat motor, anchor, drag and sensitivity controls.

Both portrait and landscape layouts are supported. Run `node tests/mobile.mjs` after installing Playwright Chromium to exercise touch input and a catch. Set `CHROME` to use another Chromium executable.
