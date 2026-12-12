# Contributing

Issues and pull requests improving open-standard container format coverage (PNG, JPEG, WebP, AVIF, HEIF, ISO BMFF, RIFF, ID3) or test fixtures are welcome.

Before opening a pull request, verify:

```sh
npm run check
npm run audit:public
```

Keep runtime dependencies at **zero** so `src/index.js` continues to run unmodified in both Node.js (`>=22`) and modern browsers.
