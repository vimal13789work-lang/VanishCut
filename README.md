# VanishCut

A video editor that runs entirely in the browser. Cover or blur unwanted marks, crop, caption, merge and compress. Videos are processed on your own device and are never uploaded.

**Live:** https://videoeditor.privacy360.online

![VanishCut editor](docs/screenshot.webp)

Remove watermarks only from videos you own or have permission to edit.

## Features

- **Erase:** blur, pixelate, inpaint from nearby pixels, or cover with a box, text, sticker or image. Zones can be timed and can follow a moving mark with keyframes.
- **Crop and frame:** 16:9, 9:16, 1:1, 4:5, 21:9 and more, with a blurred, solid or gradient background.
- **Look:** 11 filters, colour controls, vignette, film grain, scanlines and bloom.
- **Text:** animated titles, timed subtitles and stickers.
- **Audio:** volume up to 300%, fades, equaliser presets and background music.
- **Layers:** extra video and audio tracks, including picture-in-picture.
- **Merge, split and compress:** join clips with transitions, cut into equal parts or social-length chunks, or reduce to a target size.
- **Recipes:** 27 one-click presets, such as Reels clean-up, film noir and number-plate censoring.
- **Projects:** undo and redo, a draft saved in the browser, and project files you can export and import.
- **Export:** up to 4K at 24, 30 or 60 fps, plus PNG frames. Five editor themes.

Export uses the browser's own recorder. You get MP4 where the browser supports it and WebM otherwise.

## Shortcuts

| Key | Action |
|---|---|
| `Space` | Play or pause |
| `J` / `L` | Back / forward 1 second |
| `I` / `O` | Set trim start / end |
| `S` | Split at the playhead |
| `N` | New erase zone |
| `C` | Compare before and after |
| `P` | Save the current frame |
| `E` | Export |
| `Ctrl+Z` / `Ctrl+Y` | Undo / redo |
| `Ctrl+K` | Command palette |
| `?` | All shortcuts |

## Run it locally

Needs Node.js 22 or newer. No API key is required.

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # output in dist/
```

## Project structure

| Path | Contents |
|---|---|
| `src/App.tsx` | Editor state and layout |
| `src/components/` | Tool panels, canvas, timeline and dialogs |
| `src/utils/videoEngine.ts` | Frame rendering and export |
| `src/utils/multiVideoEngine.ts` | Merge, split and compress |
| `src/utils/audioLayerEngine.ts` | Audio tracks |
| `src/utils/predefinedMacros.ts` | One-click recipes |

Built with React, TypeScript, Vite and Tailwind CSS.

## Hosting

Cloudflare builds and deploys `main` as a static site.
