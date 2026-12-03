# Changelog

All notable changes to this project are written down here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [semantic versioning](https://semver.org/).

## [Unreleased]

### Added

- Dates of birth are detected when a birth keyword comes right before them ("född 16 november 1990", "date of birth: 1990-11-16", "DOB 11/16/1990"). Only the date is hidden.

### Changed

- Names in all caps signatures (`MÄRTA HOLMGREN`) are now found: the model reads short lines written entirely in capitals in title case. Hard set F1 went from 90.7 to 92.1, person recall from 66.7 to 73.3.

## [0.2.0] - 2026-12-04

### Added

- Swedish interface, with an SV and EN switch. Swedish is picked automatically when the browser is set to Swedish.
- Light and dark themes. The page follows the system setting until you choose one, and remembers the choice.

### Changed

- New look built around redaction: ink on paper, a real redaction bar in the headline and a before and after example of what the AI sees.
- Name detection moved from the top bar into step 2, next to the highlights it affects. When it is ready it shrinks to one line, with the technical details in a tooltip.

## [0.1.0] - 2026-12-03

First public release.

### Added

- Redact personal data in Swedish and English text, entirely in the browser.
- Rule detectors for personnummer, samordningsnummer, organisationsnummer, phone numbers, email, IBAN, card numbers, postcodes, addresses, IP addresses and personal URLs, with Luhn and mod 97 checks.
- Name, organisation and place detection with a multilingual BERT model through transformers.js, on WebGPU with a WASM fallback, in a Web Worker.
- Stable placeholders such as `[PERSON_1]`, the same for every spelling of the same value.
- Review view: click a highlight to keep it, select missed text to hide it, or type a value in.
- Restore: paste the AI's answer and get it back with the real values, tolerant of small changes the AI makes to placeholders.
- Evaluation with a generated set of 176 texts and a hand written hard set of 30 texts, with per type scores and a comparison of four models.
- A Content Security Policy that only allows connections to the site itself and to Hugging Face.

[0.2.0]: https://github.com/kshyatisekhar-panda/local-redactor/releases/tag/v0.2.0
[0.1.0]: https://github.com/kshyatisekhar-panda/local-redactor/releases/tag/v0.1.0
