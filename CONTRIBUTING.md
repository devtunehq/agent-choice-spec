# Contributing

The most useful contribution is a case the rules get wrong or cannot express.

## Propose a change

Open an issue with:

1. A concrete situation, using invented or shareable material.
2. The verdict you expect, and the one the rules give.
3. What the change would do to reports that already exist.

A change to a rule comes with a conformance case that fails without it. Add it to `tools/cases.mjs`, with the expected answer worked out by hand from the text. Then run `npm run cases` and `npm test`.

## Propose a shared fact

Use it first under your own domain. It can join the vocabulary once two independent tools emit it. A listed fact is never redefined.

## Please leave out

Private code, credentials, customer data, transcripts you may not share, and comparisons meant to promote a product.
