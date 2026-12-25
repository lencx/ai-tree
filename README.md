# AI Tree

[Explore in English](https://lencx.me/ai-tree/) · [中文版](https://lencx.me/ai-tree/?lang=zh) · [English CSV](https://lencx.me/ai-tree/timeline-en.csv) · [中文年表 CSV](https://lencx.me/ai-tree/timeline-zh.csv)

A Christmas tree made of 535 milestones in artificial intelligence. Follow the light from Hartley’s 1928 paper on information through AlphaGo, ChatGPT and the models, tools and research that followed. The latest entry is dated 23 December 2026.

<p align="center"><a href="https://lencx.me/ai-tree/"><img src="docs/ai-tree.png" width="420" alt="Names of models and discoveries wrap around a golden particle tree."></a></p>

## Explore

- Drag horizontally to spin the tree. Sweep the pointer over the lights to leave a trail.
- Scroll, swipe vertically or drag the calendar ruler to move through time. Arrow keys step between events. Home and End jump to the first and last dates.
- Select a name to read the event and open its sources. Use the history icon to search in either language, filter the archive or export matching rows.
- Choose **Fireworks** to launch the names. Tap the sky for more bursts. The ruler follows the dissolving layers back through history and sweeps forward as the tree reforms.
- Switch languages without losing the selection. With reduced motion enabled the page opens on the assembled tree.

A browser with WebGL 2 can render the scene. The timeline also works without WebGL.

## Develop

Use Node.js 24 and npm.

```sh
npm ci
npm run dev
```

The site uses Vite, TypeScript, React, Tailwind CSS, Base UI and Three.js. Controls use Lucide and the GitHub mark comes from Octicons.

| Path | Responsibility |
| --- | --- |
| [src/data](src/data) | Bilingual records by date, including source, repository and model links |
| [src/timeline](src/timeline) | Calendar mapping, accessible dialogs, filters and CSV export |
| [src/scene/controller.ts](src/scene/controller.ts) | Gestures, camera, playback and the return from fireworks |
| [src/scene/helix.ts](src/scene/helix.ts) | Curved text geometry and the font atlas |
| [src/scene/lights.ts](src/scene/lights.ts) and [splats.ts](src/scene/splats.ts) | GPU particles and procedurally generated ellipsoids projected as Gaussian light |
| [src/scene/flight.ts](src/scene/flight.ts) and [shells.ts](src/scene/shells.ts) | Motion under gravity and linear drag, branching sparks and trails |

## Update the archive

1. Add a record to the matching year in `src/data`. Dates before 30 November 2022 go in `origins.json`. Keep the file in chronological order.
2. Use the next unused integer ID, even for an earlier discovery. Existing IDs keep their visual roles. Provide the same number of labels in both languages and one or two HTTPS sources. Optional fields are `paper`, `github` and `modelCard`.
3. Run `npm run validate` to check the data and regenerate the English and Chinese Markdown and CSV files. Use `npm run build` for type checking and production output.
4. For new years, extend the ruler in [scale.ts](src/timeline/scale.ts), the year choices in [Archive.tsx](src/timeline/Archive.tsx) and the turn assignments in [createScene.ts](src/scene/createScene.ts).

This is a curated selection. Dates reflect the cited paper, announcement or release log. Some early records have only month or year precision. Model cards may represent one checkpoint from a family. Check each project’s license before using its weights.

## Check the experience

Start the preview after building.

```sh
npm run preview -- --host 127.0.0.1 --port 43826 --strictPort
```

In a second terminal, run `npm test` for flight checks and desktop and mobile browser tests. Google Chrome is required. Set `BASE_URL` to test another deployment.

The capture script uses the same scene and a deterministic clock. To export a silent, 60-second H.264 movie at 1080 × 1350 and 24 fps, install FFmpeg and run either command.

```sh
npm run render -- film en 1080 24
npm run render -- film zh 1080 24
```

The movies fade to the night sky. The interactive site continues into another tree. Pushing to `main` runs the [Pages workflow](.github/workflows/pages.yml) to publish the site and both timeline exports.

## License

[MIT](LICENSE) © 2026 [lencx](https://lencx.me). See [third-party notices](public/THIRD-PARTY-NOTICES.txt) for dependency licenses.

Created by [lencx](https://lencx.me). [GitHub Sponsors](https://github.com/sponsors/lencx) · [Buy Me a Coffee](https://www.buymeacoffee.com/lencx)
