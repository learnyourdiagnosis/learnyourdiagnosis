# Adding a lesson to Learn Your Diagnosis

Anyone can propose a lesson, from any specialty. Nothing appears on the site until a physician reviewer approves it.

## 1. Write the lesson

1. Copy `TEMPLATE.json` and name the copy after the condition, in lowercase with dashes, for example `ectopic-pregnancy.json`. That name (without `.json`) is the lesson's id.
2. Fill in every field. You can write the lesson by hand or ask an AI assistant to fill in the template, but a clinician must check every word.
3. Keep each page to three or four short key points and one question with three answer choices. Exactly one choice has `"correct": true`. Every choice needs feedback explaining why it is right or wrong.
4. End with the "Your next steps" page from the template, which directs patients to their discharge papers.

**Content rules**

- Write at about a 6th-grade reading level, in plain, respectful language.
- Education only: what the condition is, what to expect, home care, medicines, and follow-up.
- Do **not** include return precautions or "go to the ER if…" advice. Point to the discharge papers instead.
- No brand logos, no patient stories based on real patients, and no copied text from other sources.

## 2. Add pictures (optional)

Add SVG images to the repository and reference them in the lesson by file name, for example `"image": "your-picture.svg"`. Every image needs an `imageAlt` description. Use `"imageStyle": "wide"` for banner-style pictures such as timelines. You can reuse existing images, like `discharge-papers.svg`.

## 3. Submit it for review

1. On GitHub, upload your lesson file (and any images) using **Add file → Upload files**.
2. Choose **Create a new branch for this commit and start a pull request**, then **Propose changes**.
3. In the pull request description, include your name, your specialty, and who should review it.

## 4. Physician review

The reviewer checks:

- [ ] Every statement is medically accurate and current
- [ ] Each question has exactly one correct answer, and every choice has feedback
- [ ] No return precautions or care instructions beyond general education
- [ ] Reading level and tone are appropriate for patients
- [ ] `approval.approvedBy` and `approval.approvedDate` are filled in

To try the lesson before it goes live, a site admin can merge it and add it to `catalog.json` with `"status": "draft"`. It can then be previewed at `https://learnyourdiagnosis.com/?preview=<lesson-id>`, and it is not listed on the home page.

## 5. Go live

When approved, a site admin changes the lesson's `"status"` in `catalog.json` to `"live"` and sets the right `"specialty"` (for example `"Pediatrics"`, `"OB/GYN"`, `"General"`). Lessons appear on the home page grouped by specialty.
