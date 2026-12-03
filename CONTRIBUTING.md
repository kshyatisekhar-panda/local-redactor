# Contributing

Thanks for helping. Local Redactor is small on purpose, so the bar is simple: changes keep the text on the user's device, and claims about detection quality are measured, not guessed.

## Report a miss

The most useful contribution is a missed or wrong detection. Use the **Missed or wrong detection** issue template, and **never paste real personal data**: swap real values for made up ones with the same shape.

## Develop

```
npm ci
npm run dev        # http://localhost:5173
npm test           # unit tests
npm run typecheck
npm run build
```

## Change detection

- Rules live in `src/core/rules/`. Add a unit test in `tests/` for every new pattern, including a case that must **not** match.
- Run `npm run eval` before and after, and put both numbers in the pull request. A change that raises recall but drops precision a lot needs a reason.
- All test data must be fake: Skatteverket test personnummer, fiction phone ranges, `example.com` emails.

## Ground rules

- No network calls with user text, ever. The Content Security Policy in `index.html` only allows the site itself and Hugging Face.
- No new runtime dependencies without a good reason. Pin exact versions.
- Keep the interface text in both English and Swedish (`src/i18n.ts`).
