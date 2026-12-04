# LUMARA

From this directory, run `npm install` and `npm run dev` for development, or `npm run build` and `npm start` for production.

The product records live in `src/data/collection.json`. All six scenes share a single sticky viewport inside a 600vh track. The dots and footer links target real scroll positions; reduced-motion visitors get six ordinary sections instead.

## Render handoff

Copy the finished 1000 × 1400 transparent PNGs into `public/renders/` before starting the production server. The filenames are `can-crimson.png`, `can-yuzu.png`, `can-emerald.png`, `can-violet.png`, `can-golden.png`, and `can-azure.png`.

`npm run build` does not require the art. `npm run check:renders` is the separate asset gate: it names every missing or invalid PNG and exits nonzero. A failed image request also reports its path in the browser console without substituting artwork or visible status text. After copying the files, run `npm run qa` for the render, TypeScript, and lint checks.
