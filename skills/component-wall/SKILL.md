---
name: component-wall
description: >-
  Render a light or dark component wall video from just a UI library URL, or use supplied screenshots. Use for a vertical scrolling wall behind a fixed logo or a camera push into one card to demonstrate an interaction, including ExpoKit-style component reels.
compatibility: Node.js 22+, npm, FFmpeg with libx264, ffprobe. Website mode installs Playwright Chromium.
---

> 中文版: [SKILL.zh-CN.md](SKILL.zh-CN.md)

# Render a component wall

Use `wall` by default, `focus` for an interaction or `both` for two separate videos.

- `wall` moves the entire grid upward for eight seconds. The logo fades in at the center over a soft radial fade. Keep the camera fixed and use cursor-free stills throughout.
- `focus` starts wide, fades the logo away and moves the camera to one tile. At three seconds the camera settles and the interaction starts. Hold the result, then pull back to the logo. The shot lasts six seconds plus the interaction.

## Start with a website

The only required input is the website URL. Set `SKILL_DIR` to the absolute directory containing this file and `SITE_URL` to the supplied URL. Run one command from the desired output directory. Append `focus` or `both` when requested.

```bash
node "$SKILL_DIR/scripts/website.mjs" "$SITE_URL"
```

For both videos in dark mode with four columns and the full header logo, run

```bash
node "$SKILL_DIR/scripts/website.mjs" "$SITE_URL" both --theme dark --columns 4 --logo full
```

- `--theme light` is the default. Use `--theme dark` for Bencho’s dark palette and to request dark previews from the site. The canvas and fade use `#0a0a0a`, frames use `#181818` and card backing uses `#0f0f0f`. Sites with light-only previews and supplied screenshots keep their own colors.
- `--columns N` fits 1–24 equal-width columns across the wide shot (default 4). Card sizes adjust automatically. Use fewer columns for larger previews.
- `--logo mark` uses the site icon or header mark by default. Use `--logo full` for the complete header branding, including the name. If the site only exposes an icon, ask for the full artwork.

The command creates a fresh project, installs its dependencies, finds the header mark or icon, and captures up to 40 previews from the site or its linked component gallery. For `focus`, it tries up to six example pages, checks for a visible response to hovering at different positions and records a three-second chart interaction. It prints the project path and the selected page.

Use the bundled command directly. Skip the manual setup and go to the output checks in step 3. If discovery fails, report the missing mark, gallery or responsive chart. If `both` finds no responsive chart, the command saves the wall before reporting the focus error. Deliver that video. A public gallery URL can help when the homepage lacks a gallery link. Use the manual workflow for supplied assets, a local project or a specific interaction.

## 1. Gather the artwork manually

Use the requested mark or full logo from supplied files, the site's header or project assets. Export the tightly cropped logo with transparency as `logo.png`. Choose artwork that contrasts with the selected background. In dark mode, the renderer displays dark monochrome logos with transparent backgrounds in white.

Choose a fresh project directory. Keep the assets, renderer and output together.

```bash
mkdir component-wall
cp -R "$SKILL_DIR/scripts" component-wall/renderer
cd component-wall
npm ci --prefix renderer --ignore-scripts --no-audit --no-fund
```

Place the logo here and individual PNG, JPEG or WebP component screenshots in `cards/`. Aim for 30 or more distinct crops, at least 440 px wide. Mix short controls with taller cards. Keep the UI at a consistent scale and exclude browser chrome, pointers and page headings. The renderer adds rounded frames and repeats cards as needed. In `focus`, leave the featured card out of `cards/`. The first interaction frame supplies that tile.

For a codebase, run its preview gallery or build a local page using the actual components. Use the capture step for any missing screenshots or interaction.

## 2. Capture missing assets

Skip this step when the assets are ready. For `focus`, an existing 1 to 12 second clip also works. Crop it to one component with a steady frame, including any opened menu or tooltip. Keep the pointer and the visible response in the crop.

For browser capture, write `capture.json` in the project. Replace the example URL and selectors. Each selector must match one element. Omit `focus` in wall mode and omit `cards` if screenshots already exist.

```json
{
  "url": "http://localhost:3000/examples",
  "cards": ["#calendar", "#wallet", "#chart"],
  "focus": {
    "selector": "#reminder-panel",
    "points": [
      [0, 0.9, 0.86],
      [40, 0.52, 0.62, "down"],
      [105, 0.29, 0.62, "up"],
      [140, 0.8, 0.8],
      [179, 0.8, 0.8]
    ]
  }
}
```

Each point gives the frame, horizontal fraction from the left, vertical fraction from the top and optional mouse action (`click`, `down` or `up`). Start at frame 0 and end at 59 to 719, at 60 fps. Repeat the final position for a readable hold. Choose a stable wrapper that fits a 1440 × 1000 viewport. Include enough space for every state. Use a demo with sample data for actions that change state.

```bash
./renderer/node_modules/.bin/playwright install chromium --only-shell
node renderer/capture.mjs capture.json
```

The capture creates fresh `cards/` and/or `demo/` directories. Move existing ones aside before recapturing. Inspect the first, action and final frames. Check that the pointer hits the intended control, the UI responds and the crop stays fixed. Playwright advances JavaScript time in steps. For CSS or media animation that runs at a different speed, use a real-time recording.

## 3. Render and check

Run the command for the chosen mode. Replace `demo` with the clip path for prerecorded input. Append `--columns N` to either command to set the count on each render. For dark mode append `--theme dark` to both the capture and render commands. Use the same theme when rerendering a website project. The renderer uses the artwork in `logo.png`.

```bash
node renderer/render.mjs wall
node renderer/render.mjs focus demo
```

The renderer verifies dimensions, frame rate and frame count before replacing `component-wall.mp4` or `component-focus.mp4`. Both are silent 1920 × 1080 H.264 videos at 60 fps.

- In `wall`, compare the start, middle and end. Check that the requested number of columns fits across the frame with equal widths, card edges travel only vertically, and the requested logo stays centered after fading in.
- In `focus`, follow the target from the wide shot through the zoom. Check for a seamless transition into the demo, a legible state change and a smooth return. Fix any missed action or cropped content and rerender.

Return the MP4 and the editable project location. Identify the component and interaction used in `focus` and disclose any reconstructed artwork.
