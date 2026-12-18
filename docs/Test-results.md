# Verification log | 18 December 2026

- Built locally on macOS ARM64, Node 26.9, npm, Vite and TypeScript. The ONNX graph ran in Chromium headless with one WASM thread.
- npm test passed 20 checks. These include invalid quantities, decimal limits, duplicate columns, mismatched currency, ambiguity, missing data, conservative fallback, relinking, review gates and draft isolation. The synthetic similarity value in unit tests is a controlled stub. Browser checks use the actual model.
- Browser workflow passed on the Python-served production build with an XLSX quote and CSV order, then a model failure induced by blocking its file. Checked body width at 360, 390, 768, 912, 1280 and 1440 CSS pixels. The test observed zero HTTP requests outside the served origin. This is a local test, not a security certification.
- The original sample matched the collar at cosine 0.791. With model access blocked, the collar appeared as one missing and one extra row. Reference sample results are 12 pairings, 4 exceptions and 113 tokens in two batches. Individual results vary with the device.
- One initial development check exposed a missing WebAssembly loader. Including both the loader and binary fixed it. A later reload test caught a saved-review race. Saved is disabled until the current run finishes. Both tests passed after these fixes.
- The two additional synthetic cases each produced four flags, with net changes of ₹13,500 and ₹22,500. No human participant has been timed.
- Optional evidence search ranked the ADI case first for “time spent on order entry” in this test. In the pitch calculator, changing the assisted time to 10 minutes produced −40 weekly minutes with the other default values.
- The demonstration uses scripted browser clicks and synthetic narration. Do not use its pace as evidence of measured human savings. No external deployment, public submission, customer validation or legal review was performed.
