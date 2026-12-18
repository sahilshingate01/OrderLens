# OrderLens

Catch order changes that disappear in the total.

## The problem

A small machine shop sends a quote. The buyer sends a purchase order with the exact same total. Is it safe to start work?

In our synthetic example, the buyer reduced the unit price of 40 shafts by ₹300 and ordered 20 extra plates at ₹600. Both documents show ₹3,90,000. The owner now has to deliver more parts for the same total. The buyer also changed a drawing revision and used a different code for one component.

A [TOTO India implementation](https://www.meghtechnologies.com/case-studies/quote-po-matching/) describes the real task of checking incoming orders against quotes. We designed for an owner-estimator who works from spreadsheets and personally decides whether to commit. We have not tested demand with real customers yet.

## What it does

OrderLens compares a supplier’s quote with the buyer’s purchase order before production. It pairs part descriptions, checks seven fields and surfaces changes with their exact source rows. It also shows how opposing changes cancel out. The founder can inspect alternatives, correct the pairing, request clarification, hold a line internally or accept a change with a reason.

The result is an editable buyer draft and a separate private review record. No account, API key, paid plan or ERP connection is required.

## How to try it

1. Open the local app using the README instructions. The synthetic sample runs automatically. Alternatively choose New review, Load sample and Compare documents.
2. Confirm both totals match. Open the shaft price and plate quantity flags. Choose Query buyer for each and save each decision.
3. Hold the bracket internally with an engineering note. Inspect the collar’s alternate matches and synthetic catalog entry. Accept it only if satisfied and record why.
4. Finish review, verify the record and check the draft. The internal note and the accepted alias stay out. Download the private JSON audit to inspect the model metrics, line pairings and decisions.
5. Reopen the review. Unpair a line using Change match. Earlier decisions clear and the final gate locks again.

## Architecture and reliability

The browser validates CSV, TSV, pasted tables or a single-sheet XLSX. The local embedding model encodes descriptions. Unique matching codes take priority. Unpaired rows compete for a one-to-one match by exact description or cosine similarity. A score below 0.53 leaves a nonidentical description unpaired. This threshold is a heuristic. A high score is never evidence of engineering equivalence.

Deterministic logic checks code, description, quantity, unit, unit price, revision and delivery. Prices use integer minor units. Unpaired lines stay visible. If the model cannot load, an explicit warning appears and only exact-code or exact-description candidates are proposed.

The bundled diagram is OrderLens-Architecture.svg. A local build passed 20 automated tests and a Chromium workflow covering six viewport widths, rematching, import, decision gates, private draft separation, audit download, reloading a snapshot and a blocked model request.

## Human judgment

A buyer’s renamed part may be a valid alias. A revised drawing can require new tooling. The model has no authority to decide either. The founder checks the drawing or catalog, can overturn the proposed match, and must classify every flag before acknowledging the whole record. Holds and acceptances require private reasons. Only chosen questions enter the draft. The founder decides whether to contact the buyer. OrderLens cannot send anything, authorize production or change an ERP.

## Time-saved report

For one 12-line order with four exceptions, the working estimate is **8 minutes manually and 3 minutes assisted**, a saving of 5 minutes or 62.5%. These are modeled times, not an observed human trial.

| Activity | Manual | Assisted |
|---|---:|---:|
| Prepare sources | 30 s | 45 s |
| Compare lines | 300 s | 5 s budget |
| Check flags and remaining rows | Included in comparison | 100 s |
| Record findings and review draft | 150 s | 30 s |
| Total | 480 s | 180 s |

Five warm runs of the synthetic order in a local headless Chromium check each displayed about 0.05 seconds for parsing, embedding and pairing. A separate initial run displayed 0.69 seconds. Timings vary by device. They exclude the human work. The in-app timer includes idle time and stops at final confirmation, before any further draft edits. The recorded demo is scripted and is not an independent time trial.

At 20 orders a week this would free 100 minutes. At an assumed ₹900 per hour that represents ₹1,500 of founder capacity, not cash recovered. Scans requiring manual entry can erase the gain. See [the trial protocol](../samples/Protocol.md) for a counterbalanced comparison.

## AI disclosure

| Component | Source, role and access | Usage |
|---|---|---|
| all-MiniLM-L6-v2 | Sentence Transformers, Xenova quantized ONNX conversion from Hugging Face, Apache 2.0 open weights. Encodes part descriptions locally with ONNX Runtime Web. | Sample has 24 descriptions, 113 input tokens including special tokens, two local batches. Zero paid calls. |
| Matching and buyer draft | TypeScript rules, integer arithmetic and a fixed template. No generative model. | Zero API calls or generated tokens. |
| Optional evidence explorer | Same local MiniLM for ranking 44 project research abstracts. Separate from order review. | First semantic search uses four corpus batches and one query. Later queries use one batch per page session. |
| OpenAI ChatGPT / Codex | Development assistance for research, selection, copy, code, tests, packaging and demo scripting. Existing ChatGPT Plus access. | Build time only. No OpenAI product is needed by a user or judge. Build tokens were not metered here. |
| Kokoro v1.0 int8 | Open-weight Kokoro via kokoro-onnx with the af_heart voice. Synthetic narration for the demo. | 13 locally narrated segments in the final video, zero agent calls. |

Pre-existing software includes React, TypeScript, Vite, Papa Parse, read-excel-file, ONNX Runtime Web, Inter, Manrope, Lucide, Node, Python, Playwright, Chromium, NumPy, SciPy, @napi-rs/canvas, qrcode and FFmpeg. Model and runtime notices ship with the project. The research used public web search. The code was created during the challenge window with substantial AI assistance.

## Responsible AI

Only fictional business names, catalog details, quotes and purchase orders appear in the demo. No private interview data was used. Inputs and model computation stay on the device in the supplied local build. Saved browser snapshots are optional and unencrypted. The complete private audit contains source tables, internal notes and decisions. Treat it as confidential. Clear snapshots and separately remove downloaded copies on shared devices.

English embeddings can perform poorly on other languages, abbreviations and nearly identical sizes. The local tokenizer limits each description to 64 tokens. Similarity scores are not calibrated probabilities. A greedy assignment can pair the wrong row. Check original files and the All lines view. Only trusted tabular files with whole quantities, a single currency and unit rates with at most two decimals are supported. No PDF OCR, tax reconciliation, unit conversion, payment-term analysis, split shipment reconciliation or drawing interpretation is provided. The app cannot check whether an omitted column, missing attachment or stale quote changes the agreement.

## What we learned

The total is a poor test for unchanged work. Pairing every line automatically also creates a false sense of certainty. We made the remaining uncertainty visible and gave the founder a practical way to correct it.

The next study would compare this workflow with a spreadsheet lookup on unseen, consented orders. We would measure end-to-end time and missed changes together.
