# Security policy

Local Redactor handles personal data, so security problems matter even though everything runs in the browser.

## Report a problem privately

Please **do not open a public issue**. Use GitHub's private reporting instead:
[Report a vulnerability](https://github.com/kshyatisekhar-panda/local-redactor/security/advisories/new).

Include what you found, how to reproduce it, and what an attacker could do with it. You will get an answer within a week.

## What counts

- Any way the page could send the user's text, or the placeholder mapping, anywhere off the device.
- A way around the Content Security Policy in `index.html`.
- Personal data that survives in storage (localStorage, IndexedDB, caches) after the tab is closed. Only three preferences are meant to be stored: name detection on or off, language and theme.
- Script injection through pasted text or the review view.

A detection miss (a name or number that was not hidden) is not a security problem. Please report it with the **Missed or wrong detection** issue template, using made up data only.

## Supported versions

Only the latest release and the live site at https://local-redactor.vercel.app get fixes.
