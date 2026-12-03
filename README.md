# Learn Your Diagnosis

Short, interactive lessons that help patients and families understand common emergency department diagnoses. Live at **https://learnyourdiagnosis.com**.

Each lesson shows a few key points per page, asks one question, explains the answer, and ends with a summary. Lessons point patients to their discharge papers for warning signs; they never give return precautions.

## How the site is organized

| File or folder | What it is | Who edits it |
| --- | --- | --- |
| `lessons/catalog.json` | The list of lessons, their specialty, and whether each is live | Site admin |
| `lessons/<id>.json` | One file per lesson: every word patients see | Lesson authors, after physician approval |
| `lessons/TEMPLATE.json` | A blank lesson to copy | Nobody (copy it) |
| `images/` | Lesson pictures (SVG files) | Lesson authors |
| `config.json` | Survey settings | Site admin |
| `index.html`, `assets/` | The app itself | Rarely; only for design or feature changes |
| `CNAME` | Connects the site to learnyourdiagnosis.com | **Never delete or edit** |
| `.nojekyll` | Tells GitHub to serve the files as they are | **Never delete** |

## Links

- Home: `https://learnyourdiagnosis.com`
- One lesson (for QR codes): `https://learnyourdiagnosis.com/#bronchiolitis`, `#uti`, `#common-cold`
- Preview a lesson that is not live yet: `https://learnyourdiagnosis.com/?preview=<lesson-id>`

## Common tasks

**Fix a typo in a lesson:** open the lesson file in `lessons/`, click the pencil icon, edit the words between the quotation marks, and commit. The site updates in a minute or two.

**Add a lesson:** see [CONTRIBUTING.md](CONTRIBUTING.md).

**Take a lesson off the site:** in `lessons/catalog.json`, change its `"status"` from `"live"` to `"draft"`.

**Turn on the survey:** in `config.json`, set `"enabled": true` and paste the survey's public link into `"url"`. The survey link works with REDCap, Qualtrics, or Google Forms. When a patient opens it, the link also carries the lesson id and quiz results, using the names under `"fields"`. Rename those to match the survey's hidden field names. Only turn the survey on once it matches the IRB-approved protocol.

## Rules for editing

- Every content change is reviewed and approved by a physician before it goes live.
- Lessons are educational only. No return precautions, no diagnosis-specific "when to come back" advice.
- No patient information is ever stored on this site.
- JSON files are picky about punctuation: every quotation mark and comma matters. If a lesson disappears after an edit, check it at jsonlint.com.
