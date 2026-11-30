# TxtMapper

TxtMapper is a browser-based tool for animated typography and projection mapping. Animate a sequence of text lines, warp the image to fit your projection surface, and export the result as a video. The preview and export share the same 1920 × 1080 rendering pipeline.

## Getting started

```sh
git clone https://github.com/alchymi/txtMapper.git
cd txtMapper
```

Open [`index.html`](index.html) in a recent browser with WebGL enabled. TxtMapper runs directly from the project files. Rendering and video export have been verified in Chrome.

1. Under **Content**, keep **Text** selected and enter one text item per line. The preview skips blank lines and loops through the sequence. To project pictures instead, see [Image mode](#image-mode).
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
| **T** | Show or hide the toolbar. Double-clicking the projection also shows it again. |
| **O** | Hide the grid, panel, and toolbar. Press again to restore their previous state. |
| **Page Up / Page Down** | Select a control point when the grid has focus. |
| **Arrow keys** | Move the selected point. Hold **Shift** for larger steps. |

![Calibration grid overlaid on the projection in TxtMapper](docs/screenshots/calibration.png)

## Effects

Under **Animation → Effect**, select **Typographic composition** and use **Variant** to choose a layout, from **Editorial poster** to **Split-flap display**. The **Motion design** group includes **Letter fragments**, **Diagonal press**, **Counterform**, and **Folded prism**. Use **Intensity** to adjust the effect and **Restart** to replay its entrance.

[Browse all 27 animations](docs/animations.md).

![An animated typographic composition in TxtMapper](docs/screenshots/motion-design.png)

## Image mode

Under **Content**, select **Image** to animate a sequence of pictures instead of text. The text and its settings are kept, so you can switch back at any time.

1. Select **Add images** and choose one or more files. Any format the browser can display works. Animated files show their first frame.
2. Use **↑**, **↓**, and **✕** to reorder or remove pictures. They play in list order with the same entry, center, and exit timing as text.
3. Set **Image size (%)**. At 100, the picture fits the frame. Higher values crop it. Transparent areas show the **Background** color.
4. Choose an **Effect**. Image mode offers the effects that move the whole picture: the classic effects, **Diagonal cuts**, and **Folded prism**. **Neon glow** adds a **Glow color** setting.

Pictures larger than 1920 × 1080 are scaled down on import and stored inside the configuration, up to 48 per sequence.

## Mixed mode

Under **Content**, select **Mixed** to play texts and images one after another in a single sequence.

1. The first time you open the mode, the list starts with your existing texts and images, alternating. The Text and Image lists stay unchanged.
2. Use **Add text** and **Add images** to add items. Type each text directly in its row. Rows with no text are skipped.
3. Use **↑**, **↓**, and **✕** to reorder or remove items.
4. Texts use the font, **Size**, and **Text effect** settings. Images use **Image size** and **Image effect**. Entry, exit, easing, and timing apply to every item.

A mixed sequence holds up to 96 items.

## Saving and exporting

- **JSON** — In **Files**, use **Export JSON** to save `txtmapper.json` with the text, images, animation settings, warp grid, and video frame rate. **Import JSON** loads these settings. The browser also remembers them locally when storage is available. A large image sequence can exceed the browser's storage limit. TxtMapper then shows a message and remembers everything except the images, so export the JSON to keep them.
- **Video** — Choose **60 fps** or **30 fps** and select **Export sequence as video**. Set **Loops** to repeat the whole sequence several times in the same file, up to 50. The sequence is rendered once and its encoded frames are copied for the other loops, so extra loops add file size but almost no export time. The real-time fallback plays every loop instead. The download starts after the last text item or image of the last loop. The video records the warped projection canvas. WebCodecs encodes VP8 frames for the fixed-frame-rate WebM file. The real-time fallback uses browser capture, so its frame rate can vary.
- **JSON compatibility** — The current format is version 1. Missing fields use their defaults. Points are `[x, y]` pairs normalized to the 0–1 range and ordered left to right, then top to bottom. A grid with `columns × rows` cells contains `(columns + 1) × (rows + 1)` control points. Invalid point arrays are replaced with a regular grid. `mode` is `"text"`, `"image"`, or `"mixed"`. `images` is a list of `{ name, src }` entries where `src` is a base64 `data:image/…` URL. `items` is the mixed sequence: each entry is `{ type: "text", text }` or `{ type: "image", name, src }`. Other entries are ignored.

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

To make an effect available in image mode, draw the content only with `frame.fill(x, y)` and add `image: true` to its entry. `frame.fill` draws the text line or the picture centered on the given point. For a picture, `message` is the picture object instead of a string and `settings.size` is a quarter of its drawn height.

### Checking a change

1. Open the app, enter a few lines with accented characters, and test the effect on entry, at the center, and on exit. Check more than one intensity.
2. Move several grid points, including points near the edge. Export and reimport the JSON, then confirm the settings and calibration match.
3. Switch to **Image**, add an opaque picture and a transparent one, and repeat steps 1 and 2.
4. Export a short sequence at both 30 and 60 fps. Play the files and check the 1920 × 1080 resolution, text order, and warp.

If Node.js is available, check the syntax before testing in a browser.

```sh
node --check app.js
node --check motion-composition.js
node --check motion-graphic.js
node --check webm.js
node --check google-fonts.js
```
