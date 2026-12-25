# Contributing to AI Tree

## Add a milestone

1. Edit the matching year in [src/data](src/data). Use [origins.json](src/data/origins.json) for events before 30 November 2022.
2. Keep dates in order. Assign the next unused ID so existing scene selections stay stable. Include both languages, matching label counts and one or two primary sources. Add `paper`, `github` or `modelCard` when available.
3. Run `npm run validate` to check the timeline and regenerate both languages in CSV and Markdown.

For a new year, update [the ruler](src/timeline/scale.ts), [year filters](src/timeline/Archive.tsx) and [tree levels](src/scene/createScene.ts).

## Check the site

Use Node.js 24, npm and Chrome. Run `npm ci` after cloning.

```sh
npm run build
npm run preview -- --host 127.0.0.1 --port 43826 --strictPort
```

Run `npm test` in another terminal for physics checks and desktop and mobile browser tests. Set `BASE_URL` to check another deployment. Pushing to `main` publishes the site and exports through [GitHub Pages](.github/workflows/pages.yml).

## Export a movie

With the preview running and FFmpeg installed, use `npm run render -- film en 1080 24` or change `en` to `zh`. The result is a silent 60-second H.264 video at 1080 × 1350.

## Credits

The site uses React, TypeScript, Vite, Three.js, Tailwind CSS, Base UI, Lucide and Octicons. See [third-party notices](public/THIRD-PARTY-NOTICES.txt).
