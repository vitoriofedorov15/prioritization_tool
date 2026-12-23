# From feedback to a MoSCoW ranking

## Import a priorities file

[fintech-priorities.json](fintech-priorities.json) contains 12 synthetic requests for the same
features as the fintech demo. AI Intake uses one criterion, Role value, with one M, S, C or W
per role. Its scores differ from the three-criterion CSV demo.

1. Select **Upload JSON** or **Load 12 fintech requests**. **Download JSON** saves the original template.
2. Choose **Review as written** for a local calculation or **Extract with Gemini** after giving consent.
   The extraction request includes only source IDs, roles and feedback text. Check the coverage of all 12 sources.
3. Review the drafts. Local imports can be approved together. Edited, merged or split items require new ratings.
4. Confirm the weights and calculate. With the original wording, all 12 approved and the file unchanged,
   the top three are Verification status tracker (100.0), Document precheck (94.6) and Manual review triage (91.1).

Use 1–30 unique source IDs. For a rated file, supply a title up to 120 characters, text up to 800 characters,
all three ratings per request and positive role weights totaling 1. For plain feedback, upload an array of
messages with only `source_id`, `stakeholder_role` and `text` (up to 2,000 characters).
The exported review JSON is a separate audit record. To restore extraction progress,
choose **Download extraction** while processing or **Download original extraction** in
Review. Use **Upload JSON** to reopen this file. Completed batches are reused, and
every draft starts pending. Review decisions must be made again.

This educational example uses fictional onboarding messages. It contains no customer data.
The sample button loads six prepared drafts. Gemini extraction is a separate, optional path.

## How duplicate review works

The [verification fixture](verification-duplicate-check.json) records a Gemini extraction from synthetic inputs.
One source repeats the status request, another asks for status and a push notification. Each claim has its own ID.
Upload the file to review the same extraction offline. Four status claims form one suggested group.
The notification and the instructions to show and hide fraud flags remain separate.

The app compares every pair of active descriptions. MiniLM supplies cosine similarity for up to ten
neighbors per draft. The wording score is the Dice coefficient of distinct normalized English terms,
with common synonyms and simple time conversions. The displayed match score uses the higher of the
cosine and the average of cosine and wording. When cosine is unavailable, the app uses wording alone.
An exact description match scores 1. Scores are similarity measures, not probabilities.

Suggestions require the selected threshold, shared terms and compatible constraints. English text
checks look for differences in negation, actions, actors, quantities and channels. Every pair in
a suggested group must qualify. These checks can miss paraphrases or subtle conflicts.
Inspect the source quotes and use the individual comparison for uncertain pairs. The slider changes
suggestions without editing the data. A merge keeps the chosen wording and all originals, resets
approval and clears ratings. Kept-separate items with identical titles get source labels in the ranking.

## Reproduce the browser walkthrough

From the repository root, activate the virtual environment and follow the
[installation steps](../../README.md#ai-requirements-intake). Start the app and open **AI Intake**.

1. Choose **Review sample**. The first six messages cover ID verification and passport photos.
2. In **Duplicate review**, choose P01 for the wording and merge it with O01 (cosine 0.646).
   Check both quotes, then approve. Approve R01 separately because it restricts what can be shown.
3. On O02 compare two close results. R02 also blocks blurry images (0.791). P02 explicitly
   allows them (0.740). Both bars cross the dashed threshold line. With a configured key, select
   P02 and choose **Compare with Gemini** to inspect the conflicting rules. This sends both
   draft descriptions to Google. Select R02 again, merge it into O02 and approve. For this example reject P02.
   A real analyst should resolve that disagreement with Product and Risk.
4. Choose **Rate approved items**. Confirm the example weights of 0.45, 0.35 and 0.20.
   Enter these illustrative ratings and select **Calculate MoSCoW**.

| Requirement | Product | Operations | Risk | Expected score |
| --- | --- | --- | --- | ---: |
| Show verification status | M | M | S | 100.0 |
| Hide fraud flags | C | S | M | 62.5 |
| Reject blurry photos | S | M | M | 91.1 |

The first weighted score is 0.45 × 3 + 0.35 × 3 + 0.20 × 2 = 2.8.
The other two are 1.75 and 2.55. The existing algorithm divides each value by 2.8,
multiplies by 100 and rounds to one decimal place. These example ratings were chosen
for a reproducible walkthrough. No model supplies them.

Choose **View in Dashboard**, then **Try 65%** with Risk selected. Product and Operations keep their relative
shares. Reject blurry photos moves to first (100.0), Hide fraud flags to second
(87.5) and Show verification status to third (83.8). The saved baseline and downloads
retain the original weights and scores.

Download both CSV files for the standard MoSCoW upload page. The JSON download includes
original messages, reviewed text, retained quotes, rejected rows and scores. The CSV name
prefix is the first retained draft ID. Use it to trace each ranked row to the review.
The review stays available across sections until you refresh or close the tab. JSON is a record for inspection,
with no import feature. The standard upload endpoint writes the ranking CSVs to temporary
storage. Use synthetic data for this local demo.

## What was measured

Run from the root with the local encoder installed.

```bash
python examples/ai-intake/evaluate.py
```

[Cases](cases.json) contain 30 synthetic English messages across ten topics. Each row has
source ID, role, feedback, reference title, reference description and optional type.
The first two rows per topic are labeled duplicates. The third is related but distinct
or contradictory. Pairs across topics are labeled unrelated. These are author-proposed
synthetic labels, pending independent human review. They simplify real disagreements.

The first five topics are development data. The other five are held out. Each split has
15 descriptions and 105 unordered pairs, with 5 duplicate, 10 related and 90 unrelated
pairs. The script compares fixed reference descriptions, independently of extraction.
For each method it selects the threshold maximizing development F1 over 0.00–1.00
in steps of 0.01, breaking ties toward the higher threshold. Results use all pairs.
These numbers evaluate retrieval alone. The following table does not measure the review suggestions.

| Method | Threshold | Test TP | FP | FN | Precision | Recall | F1 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Word TF-IDF | 0.29 | 1 | 2 | 4 | 0.333 | 0.200 | 0.250 |
| MiniLM | 0.55 | 2 | 5 | 3 | 0.286 | 0.400 | 0.333 |

[Full results and errors](results.json) include the encoder revision. TF-IDF uses
lowercase word counts, smoothed IDF fitted on each search corpus without labels
and L2 normalization. [MiniLM](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2)
uses the pinned ONNX export, attention-mask mean pooling, L2 normalization and cosine
similarity. Its inputs are truncated to 256 word pieces. Local run used Python 3.12.3,
NumPy 2.5.5, ONNX Runtime 1.32.0 and tokenizers 0.23.3 on CPU.

MiniLM retrieved one additional duplicate at the cost of three additional false positives.
All five false positives were related requirements. For example, five-minute and
ten-minute login-code lifetimes scored 0.821. The detector missed the equivalent
five-minute and 300-second limits (0.542). Scores indicate proximity, not a probability.
Five positive pairs are too few to generalize. Keep a person in charge of merging.

## Separate live extraction check

Only run the command below if you want to send the 30 synthetic messages to Gemini.
It requires a configured local key and makes six potentially billable requests.

```bash
python examples/ai-intake/evaluate_extraction.py --send-synthetic-to-gemini
```

The script counts provider failures, schema-valid responses, claims in valid responses,
exact source quotes and distinct covered sources. Compare the returned drafts with the
reference statements manually. A matching substring alone cannot verify meaning or
completeness. No live extraction metrics are reported here.

For a live end-to-end check, leave the six original messages in the editor, consent
and choose **Extract with Gemini**. Check each extracted statement against the quoted
source, inspect matches, review and rate. Compare the result against the same exported
CSVs run on the standard MoSCoW page. The standard Analysis page automatically requests Gemini insights when a key is configured. Check all quoted scores against the ranking. The live model may
split or paraphrase messages differently from the sample.

## Live browser smoke test

A live run on 2026-12-23 used `gemini-3.5-flash-lite` and three new synthetic messages.

| Source | Role | Feedback |
| --- | --- | --- |
| P11 | Product | Send an email when an application is approved. Allow applicants to download their approval letter as a PDF. |
| O11 | Operations | Notify applicants by email when their application is approved. |
| R11 | Risk | Approval emails must never include a full account number. |

The initial request failed with HTTP 400 because the constrained decoding schema
was too complex. Removing the array length bound from the provider schema fixed
the request. The backend still enforces the 60-item limit and checks each quote.

Gemini returned four source-linked drafts. MiniLM gave the two notification drafts
a cosine similarity of 0.887. During review they were merged, retaining both quotes.
The PDF download (0.583 against the first notification) stayed separate. The
restriction on account numbers was preserved. Using the example weights above
and illustrative ratings in Product, Operations, Risk order produced these scores.

| Approved item | Ratings | MoSCoW |
| --- | --- | ---: |
| Exclude Full Account Number in Emails | M, M, M | 100.0 |
| Email on Approval | M, M, S | 93.3 |
| Download Approval Letter PDF | S, C, C | 48.3 |

The live explanation reproduced all three scores. Before the English prompt update,
a separate chat responded in Russian and correctly reported a 6.7-point difference
between the top two items.

### English response and contradiction checks

In a subsequent browser run, the MoSCoW summary, both conflict labels, the expanded
explanation for Referral prompt and a streamed chat reply were in English. The chat
identified Verification status tracker as the baseline leader with 100.0 points.

On the prepared O02 and P02 pair, a live Gemini comparison returned `contradiction`.
It quoted “Block uploads of blurry passport photos.” and “Allow applicants to upload
blurry passport photos” from the drafts. It asked whether to block uploads or route
them to manual review. Neither draft changed. These checks cover individual examples.
The duplicate detection metrics above evaluate local retrieval only.
