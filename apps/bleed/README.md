# Make it Bleed

A browser tool that adds print bleed to an image and checks effective DPI.

The image stays in the browser. The app does not send the image to a server.

## Use the app

1. Upload a PNG, JPEG, or WebP image.
2. Set the trim size (final cut size) in inches or millimeters. Use a preset if you need one.
3. Set the bleed. The default is 0.125 in.
4. Check the DPI status. Print-ready is 300 DPI or more at the trim size.
5. Download a PNG of the full bleed size.

## Run locally

```bash
cd apps/bleed
npm install
npm run dev
```

Open http://127.0.0.1:5173

## Scripts

- `npm run build` — production build
- `npm test` — DPI and unit tests
