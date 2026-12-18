# OrderLens

A local quote-to-purchase-order review tool for founders who still approve manufacturing jobs by hand.

[Architecture](docs/OrderLens-Architecture.png) · [Pitch](docs/OrderLens-Pitch.pdf) · [AI disclosure and time estimates](docs/Devpost.md) · [Test results](docs/Test-results.md)

## Quick start from GitHub

Use Node.js 24 or 26 with npm. The model and browser runtime are included. The install step downloads open-source dependencies. No model service, key, or paid account is required.

```sh
git clone https://github.com/sahilshingate01/OrderLens.git
cd OrderLens
npm ci
npm run build
npm run preview -- --port 4276
```

Visit [OrderLens on your computer](http://127.0.0.1:4276/). For a quick walkthrough, follow [the four sample decisions](docs/Devpost.md#how-to-try-it).

![OrderLens architecture](docs/OrderLens-Architecture.png)

## Run offline after building

After building, the dist folder contains the complete app. The separate judge ZIP already includes the build. Run **python3 start.py** from this folder. Windows users can use **py start.py**. It opens a browser on the loopback interface. Use a recent desktop Chromium browser with WebAssembly. Stop with Ctrl+C. No account, API key, database or model download is needed. Opening index.html by double click will not load the model.

Open Guide for the workflow. Choose New review to paste, upload or reload the synthetic sample. The example has 12 quote lines, 12 PO lines, four flags and zero net change. Look for “MiniLM on device”. A fallback warning means model inference failed. Use the supplied local server and verify every file in public/model was copied to dist/model.

The interactive pitch is at /pitch.html. The evidence register is at /evidence.html. Both are reached from Guide. External references open only if clicked. All example data is fictional.

## Build from source

Use a current Node.js release compatible with Vite 8, such as Node 24 or 26, and npm. Install requires network access to the npm registry. The runtime has no external AI dependency.

```sh
npm ci
npm test
npm run build
npm run preview -- --port 4276
```

Open http://127.0.0.1:4276/ or use **npm run dev** for editing. In a second terminal run **npx playwright install chromium** then **npm run check:browser**. Set APP_URL to another served root including a trailing slash if needed. Set TEST_XLSX to the path to a single-sheet workbook made from public/quote.csv for the optional Excel import check. The default test uses CSV. SINGLE_PROCESS=1 selects a constrained headless test environment only.

For static hosting publish the contents of dist together. Use a server that returns application/wasm for wasm and JavaScript for mjs. No service worker or third-party analytics. Keep local if trade secrets or device policies require it.

## Sample and limits

Header example: SKU,Description,Qty,Unit,Unit price,Revision,Delivery

Include a header and at most 100 rows per side. Required fields are description, positive whole quantity and nonnegative decimal unit price with at most two decimals. No thousands separators or currency symbols. Optional Currency must agree with the selected currency. Other unrecognized columns are ignored. Use plain ISO dates and text part numbers, especially with leading zeros. Remove formulas and check the displayed subtotal against the source. Only load trusted files. No scans, PDF OCR or merged worksheets.

The comparison uses greedy one-to-one suggestions. Missing codes, units, revision or delivery require review. Dates and units are compared as supplied. A missing row contributes the negative quote amount and an extra PO row its positive amount. Absolute changes can therefore overstate differences before a correct rematch. Never infer loss, equivalence or contract approval from these numbers.

## Project map

- src/engine.ts handles validation, deterministic comparisons, reversible matches and the buyer draft.
- src/ai.ts loads the local model, tokenizes, pools and normalizes vectors. Scores are cosine similarities, with a heuristic floor of 0.53.
- src/main.tsx, src/input.tsx and src/review.tsx implement the review, input, checkpoint, snapshots and exports.
- src/evidence.tsx and src/data/sources.json provide optional local evidence search.
- docs contains the project narrative, time-saved report, AI disclosure, limitations, architecture and pitch.
- public/model and public/notices include the model and runtime files and the third-party notices. See public/notices/Model.txt for origins and checksums.

**Privacy.** Active reviews are in memory. Save creates an unencrypted local browser snapshot for this origin. Delete it under Saved. Clear workspace resets the active session only. JSON contains sensitive source text and notes. Export does not send a message. Review raw data and attachments separately before any commitment. See docs/Devpost.md for full responsible AI and development disclosure.

## Validation
Use samples/Protocol.md and the two additional synthetic cases for a manual versus assisted trial. Record only real measurements in docs/Validation.csv. Read samples/Answer-Key.md after completing the trials.
