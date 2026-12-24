# Deskset

**Fifteen small tools for office work. They run in your browser, so your files stay on your computer.**

Matching a bank statement or merging two PDFs often means uploading company files to a website you know nothing about. Deskset does those jobs on your own machine, with no account.

[**Open Deskset**](https://abhigyanchaturvedi02.github.io/deskset/)

![The front page, asking what you need to get done](docs/home.png)

## The tools

| Money | |
| --- | --- |
| [Match two lists](https://abhigyanchaturvedi02.github.io/deskset/reconcile/) | Compares a bank statement with a ledger and shows only what doesn't match |
| [Make an expense claim](https://abhigyanchaturvedi02.github.io/deskset/claims/) | Adds it up and catches what finance would send back |
| [See if cash will run out](https://abhigyanchaturvedi02.github.io/deskset/cash/) | A 13-week forecast, and what happens if clients pay late |
| [Work out take-home pay](https://abhigyanchaturvedi02.github.io/deskset/pay/) | An Indian CTC offer as monthly pay, under both tax regimes for 2026-27 |

| Writing | |
| --- | --- |
| [Turn meeting notes into actions](https://abhigyanchaturvedi02.github.io/deskset/minutes/) | Finds who does what by when |
| [Compare two versions](https://abhigyanchaturvedi02.github.io/deskset/redline/) | Shows every edit, with changed figures and duties first |
| [Make writing plainer](https://abhigyanchaturvedi02.github.io/deskset/plain/) | Spots long sentences and jargon, and swaps them |
| [Hide personal details](https://abhigyanchaturvedi02.github.io/deskset/mask/) | Masks text before it goes to an AI, then puts the details back |
| [Write up my week](https://abhigyanchaturvedi02.github.io/deskset/worklog/) | Quick notes become a weekly report and a year of wins |

| Planning and files | |
| --- | --- |
| [Find a meeting time](https://abhigyanchaturvedi02.github.io/deskset/overlap/) | The kindest hour across time zones |
| [Make leave go further](https://abhigyanchaturvedi02.github.io/deskset/leave/) | Places leave around holidays for longer breaks |
| [Choose between options](https://abhigyanchaturvedi02.github.io/deskset/decide/) | Scores them, and says what would change the answer |
| [Plan a project](https://abhigyanchaturvedi02.github.io/deskset/plan/) | A finish date, and the tasks that can't slip |
| [Merge or split PDFs](https://abhigyanchaturvedi02.github.io/deskset/pdf/) | Joins files, picks pages and turns them |
| [Clean up a spreadsheet](https://abhigyanchaturvedi02.github.io/deskset/tidy/) | Fixes dates, amounts, spaces and repeats |

![A bank statement matched with a ledger, showing three entries that don't match](docs/reconcile.png)

## Details worth a look

- **Matching knows when to stop.** One bank payment can cover two or three invoices, but Deskset only pairs them if there's exactly one way to do it. If there are two, it leaves them for you.
- **Aadhaar and card numbers are checked, not guessed.** Both have built-in check digits, so an order number of the same length is left alone.
- **Leave planning compares every combination** by working backwards through the year, instead of grabbing the first long weekend.
- **Weights that would flip a decision are exact.** A test applies each one and confirms that the winner changes, and that one step less doesn't change it.
- **Phone numbers survive cleaning.** Columns of codes and phone numbers aren't treated as amounts, so leading zeros stay.
- **Exports are safe to open.** Text that would run as a spreadsheet formula is made harmless.

## Architecture

```
src/
  logic/         one file per tool, with no page code (33 tests)
  tools/         the pages: money, writing, planning, files
  tools.ts       the list everything else is built from
  ui.tsx         shared boxes, buttons and saving
vite.config.ts   writes a real page for every tool, with its own title
```

React, TypeScript (strict) and Vite. `pdf-lib` handles PDFs and loads only when you open that tool.

Most tools remember your work in this browser. The ones that handle private text (notes, contracts, lists and masking) deliberately don't.

## Run it

```bash
npm install
npm run dev
npm run check    # lint, tests, types and build
```

## Limits

- Pay figures cover salaried people under 60 for April 2026 to March 2027, and leave out the surcharge above ₹50 lakh. They're an estimate, not tax advice.
- Masking can't spot names by itself, and no tool catches everything. Read the text before you share it.
- Excel files need saving as CSV first, or paste the cells.
- Password-locked PDFs can't be opened.

## Licence

MIT
