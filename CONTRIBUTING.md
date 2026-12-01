# Contributing to aidisclose

Thanks for helping! aidisclose helps people disclose AI-generated content clearly. Every translation, file format and rule update makes honest labelling easier.

## Ways to contribute

| You can… | How |
|---|---|
| Improve a translation | Edit `TEXT` in [src/label.ts](src/label.ts); say in the PR that a native speaker checked it |
| Add a language | Add all three kinds (generated, edited, composite) to `TEXT` |
| Add a generator trace | Add a test to `GENERATORS` in [src/image/index.ts](src/image/index.ts), with a sample file and a link showing the tool writes that metadata |
| Update a rule | Edit [src/rules.ts](src/rules.ts), link the official source, and update `checked` |
| Report a broken image | [Open a bug report](https://github.com/ckgiri/aidisclose/issues/new?template=bug-report.yml) with the file (if you can share it) and what happened |

## Set up

You need Node.js 18 or later.

```bash
git clone https://github.com/ckgiri/aidisclose.git
cd aidisclose
npm install
npm test           # all tests
npm run typecheck  # TypeScript
npm run build      # builds dist/
```

## Project layout

| Path | What's in it |
|---|---|
| [src/kinds.ts](src/kinds.ts) | The three kinds, with their IPTC and schema.org values |
| [src/label.ts](src/label.ts) | Labels and translations |
| [src/markup.ts](src/markup.ts) | JSON-LD and the API field |
| [src/image/](src/image) | Reading and writing JPEG, PNG and WebP metadata, and detection |
| [src/rules.ts](src/rules.ts) | The rule summaries |
| [test/](test) | Tests, with real images made by Chrome's encoders and the C2PA SDK's test files |

## Rules that keep aidisclose reliable

1. **Never damage an image.** Marked images must decode with identical pixels; the tests check that the mark reads back, and that an independent library (exifr) reads it too.
2. **Never break Content Credentials** without the caller asking.
3. **Standards only.** Use the IPTC vocabulary and schema.org values; don't invent fields.
4. **Sources for rules.** Every rule summary links to its official text or a reputable summary, and never promises compliance.
5. **Zero runtime dependencies.**

## Pull requests

- Keep each PR focused on one thing.
- All checks must pass on Node 18, 20, 22 and 24.
- Don't bump the version or edit the changelog; that happens at release time.

## Code of conduct

Be kind and assume good intent. Everyone taking part agrees to the [Code of Conduct](CODE_OF_CONDUCT.md).
