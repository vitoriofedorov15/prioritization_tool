# Requirements Prioritization Tool

[**Open the interactive demo**](https://vitoriofedorov15.github.io/prioritization_tool/) · No sign-in or API key required.

Choose **Risk first** to see how stakeholder weights change the ranking. Open **AI Intake** to review seven drafts from five synthetic messages, adjust the similarity threshold and merge or split requests. The two examples run independently in the browser. The demo uses a recorded Gemini extraction and precomputed MiniLM similarities. Run the full app locally to analyse your own inputs.

Which onboarding feature should ship first? In a [synthetic fintech case](examples/fintech-quarter/README.md), the verification status tracker leads with Product at 45%, Operations at 35% and Risk at 20%. Switch the weights to 20%, 20% and 60% and document precheck takes the lead. The same 12 features and assessments support both decisions.

This Python, FastAPI and React application started as a research project on ranking requirements under uncertainty. It connects stakeholder feedback to traceable decisions.

| Stage | Responsibility |
| --- | --- |
| Extract | Gemini proposes requirements. The API validates the schema and matches each quote to the stated source. |
| Review | A local MiniLM encoder finds similar descriptions. An optional Gemini check highlights contradictions with quotes from both drafts. A reviewer edits, merges and approves. |
| Rank | The analyst supplies ratings and weights. Python computes the ranking. A slider previews the effect of changing one stakeholder’s influence. |
| Explain | Select a requirement to compare its rank across methods. Gemini can summarize scores, explain disagreements and answer follow-up questions. |

[Full English report](docs/research/requirements-prioritization.en.md) · [Original English PDF](docs/research/requirements-prioritization.en.pdf) · [Research notes](docs/research/README.md) · [Evaluation and examples](examples/ai-intake/README.md)

### Build the interactive demo

Run `npm ci` and `npm run build:demo` in `frontend/`. Serve `frontend/dist/pages/` as a static site. The checked-in similarity table is sufficient for the build. After changing the verification fixture, regenerate the table from the repository root with `python -m scripts.prepare_demo` using the local encoder. Run `node --test tests/*.test.js` in `frontend/` to check the review example and both ranking presets against the saved results.

## Using the workspace

| Methods · Preview the fintech case | Info · Explore the Kano model |
| --- | --- |
| ![Methods with the top three onboarding features](docs/screenshots/methods-workbench.jpg) | ![Kano satisfaction curves and a feature fulfillment slider](docs/screenshots/guide-workbench.jpg) |

- **Methods** starts with a demo. Switch between **Baseline** and **Risk first** to preview the top three when Risk's weight increases from 20% to 60%. For your own data, choose a method and inspect its example CSV files.
- **AI Intake** starts with stakeholder messages. Review drafts and their quotes, then rate approved items and calculate a MoSCoW ranking.
- **Dashboard** compares completed analyses. Select a requirement to see how its position changes, or adjust a stakeholder weight to preview a new ranking.
- **Info** explains six method families and nine variants. Try a slider, expand **Mathematical background** or follow a page link into the 63-page research PDF. The interactive examples use simplified synthetic data. **Try this method** opens the calculation with the selected variant.

## Quick start

Requires Python 3.10+ and Node.js 20.19+.

```bash
git clone https://github.com/vitoriofedorov15/prioritization_tool.git
cd prioritization_tool
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r backend/requirements-dev.txt
cp .env.example .env
cd frontend
npm ci
cd ..
./start.sh
```

Open [Methods](http://127.0.0.1:5173/) and click **Run fintech demo**. The app uploads the included CSV files and runs three analyses through the backend. Dashboard opens with the baseline selected. Choose **Try 65%** to preview a higher Risk weight. This preserves the Product to Operations ratio and leaves the saved analysis intact.

In **Dashboard**, the bar length and blue saturation reflect the score on the displayed scale. Fuzzy AHP Type-1 uses the highest score as the end of the bar scale. Select a row for its exact position in each analysis, or expand **Compare all shared items** for a table of ranks.

For a single method, choose **Methods → MoSCoW → Open method → Use example files → Calculate**. Every method offers a table preview and individual CSV downloads. [Compare methods in Info](http://127.0.0.1:5173/info#compare) if you are unsure which inputs to prepare. Older CSVs with recognized Russian headers are still accepted. Source quotes and user-supplied names keep their original wording.

**No Gemini API key is required.** Calculations, charts and the demo run locally. To enable the optional assistant, add your key to `.env` and restart. Restarting the backend clears in-memory results.

You can switch sections without losing selected files, review drafts or dashboard history. Refreshing or closing the tab clears this workspace. Download the review and results you want to keep.

## AI Requirements Intake

Open [AI Intake](http://127.0.0.1:5173/intake) and select **Load 12 fintech requests** or upload
[fintech-priorities.json](examples/ai-intake/fintech-priorities.json) with **Upload JSON**.
The file includes 36 illustrative MoSCoW ratings and three role weights.
Choose **Review as written** to keep one draft per message locally, or give consent and select
**Extract with Gemini**. Only message IDs, roles and text are sent for extraction.
The app matches ratings by source ID when a message yields one draft.
Check the drafts, confirm the weights and click **Calculate MoSCoW**.
This exercise uses the same 12 features as the fintech demo with a single criterion and new synthetic ratings.

[Walk through the synthetic case and inspect evaluation results](examples/ai-intake/README.md).
Start with six prepared drafts or ask Gemini to extract requirements from English feedback.
Review the exact quotes and compare local semantic matches before merging, editing,
approving or rejecting any proposal. The analyst supplies every rating and confirms
role weights. Approved items go through the existing MoSCoW CSV upload and calculation.

### Review duplicates

Upload [the saved verification example](examples/ai-intake/verification-duplicate-check.json)
and select **Review saved drafts**. It contains seven Gemini drafts from five synthetic messages.
At the default threshold, **Duplicate review** groups four requests about checking ID status.
Choose the wording to keep and click **Merge 4 into one**. The combined draft retains all four quotes,
including two from one message. Approve it once and enter one set of ratings.
The notification and the opposing rules on fraud flags stay separate.

The slider updates suggestions. **Keep separate** dismisses a group, and **Split and restore original drafts**
undoes a merge. Approvals and ratings reset on merge. Resolve suggestions before rating.
New calculations reflect these decisions. Existing Dashboard results stay unchanged.

To enable local semantic search, run these additional commands after the quick start
installation, from the repository root with the virtual environment active.

```bash
python -m pip install -r backend/requirements-intake.txt
python scripts/download_encoder.py
python examples/ai-intake/evaluate.py
```

The downloader checks the pinned tokenizer and ONNX model (about 91 MB) and stores
them in the ignored `.models/` directory. Start or restart `./start.sh`, open
[AI Intake](http://127.0.0.1:5173/intake) and select **Review sample**. This path
runs real local embeddings and uses prepared synthetic extractions. Without model
files, manual review and ranking remain available and similarity shows a setup notice.

### Try a contradiction

Choose **Reject blurry photos** in the sample and look for **Allow blurry uploads**. Their cosine similarity is 0.740. Select the **Allow blurry uploads** row and choose **Compare with Gemini** to send the two descriptions to Google. The service validates both quoted excerpts and returns a suggested relationship and a question for the analyst. Review the quotes before deciding. The [evaluation](examples/ai-intake/README.md#what-was-measured) documents how often similar wording led to false matches.

### Using your own feedback

Edit the messages or switch to JSON, then use **Extract with Gemini**. **Review sample** always loads the original six prepared drafts. Generated titles, explanations and chat replies are requested in English.

Live extraction requires a key and explicit consent. It sends at most five messages
per request to Gemini. The browser keeps completed batches in memory and shows progress.
If Gemini returns a temporary server error, the app retries that batch after two and
five seconds. If it still fails, **Resume extraction** skips completed batches.
Use **Download extraction** before closing the tab. **Upload JSON** restores those
batches, and **Review saved drafts** opens a completed extraction without calling Gemini.
An extraction file contains the original feedback and drafts. It does not record
consent, edits or review decisions. Changing the feedback resets the saved batches.

The service validates structured responses with Pydantic,
checks exact evidence against the cited source and derives IDs and roles locally.
There is no automatic merging or assignment of business priorities. Review state
is client-side. Server checks on export validate consistency with submitted sources,
but do not authenticate the reviewer. This demo is intended for local use.

## What you can do

- Upload CSV assessments and stakeholder weights.
- Rank requirements with MoSCoW, TOPSIS, Kano and fuzzy methods.
- Compare scenarios and inspect stakeholder disagreement signals.
- Add optional Gemini summaries and contextual chat.

| Method family | Variants                       | CSV inputs                             |
| ------------- | ------------------------------ | -------------------------------------- |
| MoSCoW        | Weighted category scoring      | Requirements + stakeholder weights     |
| TOPSIS        | Numeric ideal-solution ranking | One data file                          |
| Kano          | Satisfaction categories        | One data file                          |
| Fuzzy AHP     | Type-1, Type-2                 | Three for Type-1, one for Type-2 |
| Fuzzy TOPSIS  | Trapezoidal, intuitionistic    | Data + scale                           |
| Fuzzy Delphi  | IT2FS, intuitionistic          | One data file                          |

The onboarding case demonstrates MoSCoW and TOPSIS. Other input examples are in [`prioritization_tool/assets/`](prioritization_tool/assets/).

## Reproduce the case without a browser

From the repository root, with the virtual environment activated:

```bash
python examples/fintech-quarter/run_demo.py
```

This exercises multipart CSV upload, analysis and the no-key AI response using FastAPI's test client. It regenerates [`results.json`](examples/fintech-quarter/results.json) and the [complete ranking](examples/fintech-quarter/ranking.md). No external AI requests are made.

```bash
cd frontend
npm run build
```

## How the decision is represented

MoSCoW aggregates category assessments using stakeholder weights. Its score is normalized relative to the strongest option in that run. This TOPSIS implementation normalizes numeric columns, applies the CSV weight to each alternative's row, and calculates closeness to the ideal. It treats all included criteria as benefits. The case uses equal row weights and expresses effort as delivery ease.

Use **rank order and shortlist membership** when comparing these methods. Their displayed 0–100 scores have different meanings. The [case notes](examples/fintech-quarter/README.md) explain the inputs, assumptions and budget calculation.

## Architecture

```text
frontend/                       React, Vite, Tailwind, HTML and SVG charts
backend/
  main.py                       FastAPI application
  routers/                      Upload, calculation, optional AI routes
  services/logic_bridge.py      Bridge to the original algorithms
  services/session.py           In-memory sessions
  services/intake.py            Source validation, extraction and reviewed CSV export
  services/similarity.py        Local MiniLM encoder and cosine search
prioritization_tool/logic/      Original prioritization algorithms
examples/fintech-quarter/       Data, runnable case and results
examples/ai-intake/             Synthetic feedback, reference labels and evaluations
start.sh                        Local backend + frontend launcher
```

The original Tkinter application is retained in `prioritization_tool/`. The quick start above runs the web application.

## API

Interactive documentation: **[localhost:8000/docs](http://localhost:8000/docs)**.

| Request                      | Purpose                                    |
| ---------------------------- | ------------------------------------------ |
| `GET /api/health`            | Service status                             |
| `GET /api/examples/{method}` | Bundled CSV contents and table previews |
| `POST /api/scenario/moscow` | Preview a weight change in a saved analysis |
| `POST /api/upload`           | Upload CSVs and obtain a session ID |
| `POST /api/analyze/{method}` | Run the selected calculation               |
| `GET /api/session/{id}`      | Retrieve results                           |
| `POST /api/ai/interpret`     | Optional generated summary                 |
| `POST /api/ai/conflicts`     | Optional disagreement explanations         |
| `POST /api/ai/chat`          | Optional streaming assistant               |

| Intake request                      | Purpose                                    |
| ----------------------------------- | ------------------------------------------ |
| `GET /api/requirements/example`     | Six synthetic messages and prepared drafts |
| `POST /api/requirements/extract`    | Consent-gated Gemini extraction            |
| `POST /api/requirements/similarity` | Local top-k matches and model revision     |
| `POST /api/requirements/compare` | Compare two drafts with Gemini and validate quotes |
| `POST /api/requirements/export`     | Reviewed MoSCoW CSV strings                |

For manual startup, run `.venv/bin/python -m uvicorn main:app --app-dir backend --host 127.0.0.1 --port 8000 --env-file .env`, then `npm run dev -- --host 127.0.0.1 --strictPort` from `frontend/`. The launcher checks that ports 8000 and 5173 are available and stops its own services on exit.

## Optional Gemini assistant

Set `GEMINI_API_KEY` in the local, ignored `.env` and restart the backend. The default
`GEMINI_MODEL` is [gemini-3.5-flash-lite](https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite).
Use a bare model ID that supports Gemini's generateContent and streamGenerateContent APIs.
The backend sends the key in the `x-goog-api-key` header. Keep it out of browser configuration.

With a key configured, the Analysis page automatically requests a summary and, where
applicable, conflict explanations. These requests send method and result data, including
requirement names, descriptions and scores, to Google. Chat sends the current top ten
results, conflict descriptions, up to five recent exchanges and the new question.
Use synthetic or authorized data only. Leave the key empty to keep analysis local.

The assistant cannot change the calculated ranking. A provider failure leaves the
original results available. Failed responses are excluded from the session cache.
Chat uses server-sent events. A failed reply includes `error: true` in its final text
event, followed by the usual `done` event.

### Verification

Run the following from the repository root with the virtual environment active.

```bash
python -m unittest discover -s backend/tests -v
python examples/fintech-quarter/run_demo.py
git diff --exit-code -- examples/fintech-quarter/results.json examples/fintech-quarter/ranking.md
(cd frontend && node --test && npm run build)
```

The Gemini HTTP and browser stream tests use simulated responses. The local encoder test runs when model files are present. The demo exercises the real
ranking code with AI disabled. Neither measures model quality.

For a separate live check, configure a key, restart and upload the synthetic
`moscow.csv` and `baseline-weights.csv` from `examples/fintech-quarter/` on the MoSCoW
Analysis page. Check the summary, then ask “Which option ranks first and what is its
score?” and “How far ahead of second place is it?” Compare both replies with the table.
The baseline leader is Verification status tracker (100.0), ahead of Document precheck
(97.5) by 2.5 points. Live requests may incur provider charges.
