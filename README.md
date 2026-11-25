# TxtMapper

TxtMapper is a browser-based tool for animated typography and projection mapping. Animate a sequence of text lines, warp the image to fit your projection surface, and export the result as a video. The preview and export share the same 1920 × 1080 rendering pipeline.

## Getting started

```sh
git clone https://github.com/alchymi/txtMapper.git
cd txtMapper
```

Open [`index.html`](index.html) in a recent browser with WebGL enabled. TxtMapper runs directly from the project files. Rendering and video export have been verified in Chrome.

1. Enter one text item per line in **Text**. The preview skips blank lines and loops through the sequence.
2. Choose a font, size, and colors. System fonts work offline. Google Fonts load on demand when an internet connection is available.
3. Under **Animation**, adjust the entry and exit sides, easing, and duration of each phase. Use **Center movement** and **Center travel** to control the direction and distance of the motion at the center.
4. Select **Full screen** and open the grid to align the image with your projection surface. Drag the **Settings** header to move the panel.

![TxtMapper preview with the settings panel open](docs/screenshots/studio.png)

## Calibrating the projection

Under **Warp**, choose 1 to 24 subdivisions per axis. The default grid is 4 × 4. Select **Edit grid** and drag the control points, including those along the edges. Changing the subdivision count interpolates the existing calibration. Reducing the grid density can discard some local adjustments. **Reset** returns the points to their regular positions and keeps the subdivision count.

| Shortcut | Action |
| --- | --- |
| **F** | Enter or exit full screen. |
| **Space** | Pause or resume playback. |
| **G** | Show or hide the grid. |
| **H** | Show or hide the settings panel. |
| **O** | Hide the grid, panel, and toolbar. Press again to restore their previous state. |
| **Page Up / Page Down** | Select a control point when the grid has focus. |
| **Arrow keys** | Move the selected point. Hold **Shift** for larger steps. |

![Calibration grid overlaid on the projection in TxtMapper](docs/screenshots/calibration.png)

## Effects

Under **Animation → Effect**, select **Typographic composition** and use **Variant** to choose a layout, from **Editorial poster** to **Split-flap display**. The **Motion design** group includes **Letter fragments**, **Diagonal press**, **Counterform**, and **Folded prism**. Use **Intensity** to adjust the effect and **Restart** to replay its entrance.

[Browse all 27 animations](docs/animations.md).

![An animated typographic composition in TxtMapper](docs/screenshots/motion-design.png)

## Saving and exporting

- **JSON** — In **Files**, use **Export JSON** to save `txtmapper.json` with the text, animation settings, warp grid, and video frame rate. **Import JSON** loads these settings. The browser also remembers them locally when storage is available.
- **Video** — Choose **60 fps** or **30 fps** and select **Export sequence as video**. The download starts after the last text item. The video records the warped projection canvas. WebCodecs encodes VP8 frames for the fixed-frame-rate WebM file. The real-time fallback uses browser capture, so its frame rate can vary.
- **JSON compatibility** — The current format is version 1. Missing fields use their defaults. Points are `[x, y]` pairs normalized to the 0–1 range and ordered left to right, then top to bottom. A grid with `columns × rows` cells contains `(columns + 1) × (rows + 1)` control points. Invalid point arrays are replaced with a regular grid.

## Development

| File | Role |
| --- | --- |
| [`index.html`](index.html) and [`style.css`](style.css) | Interface structure and styles, and script load order. |
| [`app.js`](app.js) | State, JSON validation, controls, animation, WebGL grid, and export workflow. |
| [`motion-composition.js`](motion-composition.js) | Word and letter composition effects. |
| [`motion-graphic.js`](motion-graphic.js) | Cutout, folding, and framing effects. |
| [`webm.js`](webm.js) | Packages encoded VP8 frames into a WebM file. |
| [`google-fonts.js`](google-fonts.js) | Google Fonts family catalog for the font picker. |

`paint(settings, sequence, time)` draws a frame on a 2D canvas. The WebGL renderer initialized by `createRenderer()` maps that frame onto a triangular mesh. `renderFrame()` connects these steps for both preview and export. The calibration grid uses a separate canvas.

To add a motion design effect, register a `{ label, draw }` entry with a stable ID in `motionCompositionEffects` or `motionGraphicEffects`. The effect menu and JSON validation pick up new entries automatically. The `draw(ink, settings, message, frame, strength)` function receives a 2D context with the origin at the text center, frame timing and visibility, and an intensity from 0 to 1. Base the animation on `frame.phase` and `frame.visibility` so preview and export produce the same result at a given point in the animation.

### Checking a change

1. Open the app, enter a few lines with accented characters, and test the effect on entry, at the center, and on exit. Check more than one intensity.
2. Move several grid points, including points near the edge. Export and reimport the JSON, then confirm the settings and calibration match.
3. Export a short sequence at both 30 and 60 fps. Play the files and check the 1920 × 1080 resolution, text order, and warp.

If Node.js is available, check the syntax before testing in a browser.

```sh
node --check app.js
node --check motion-composition.js
node --check motion-graphic.js
node --check webm.js
node --check google-fonts.js
```
