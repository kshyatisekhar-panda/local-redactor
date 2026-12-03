# Local Redactor

[![CI](https://github.com/kshyatisekhar-panda/local-redactor/actions/workflows/ci.yml/badge.svg)](https://github.com/kshyatisekhar-panda/local-redactor/actions/workflows/ci.yml)
![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)
![Runs in the browser](https://img.shields.io/badge/runs-in%20the%20browser-4f46e5.svg)
[![Live demo](https://img.shields.io/badge/live-local--redactor.vercel.app-111111.svg)](https://local-redactor.vercel.app)

Hide personal data in Swedish and English text before you paste it into ChatGPT or Claude, then put the real values back into the answer. It all runs in your browser tab. There is no server.

**[Try it live: local-redactor.vercel.app](https://local-redactor.vercel.app)**

```
Hej Karin! ... konsulten Johan Lindqvist, personnummer 19901116-2964, telefon 070-174 06 43
Hej [PERSON_1]! ... konsulten [PERSON_2], personnummer [PERSONNUMMER_1], telefon [PHONE_1]
```

![Local Redactor: Swedish text with a personnummer, address, phone number, IBAN and email highlighted for redaction](docs/screenshot.png)

*The Swedish example with the rule detectors on. Names are found too once name detection is turned on. The interface is in English and Swedish, in light and dark.*

## Why

Plenty of people at work already paste emails, support tickets and meeting notes into AI chats. Under GDPR, sending a colleague's personnummer or a customer's phone number to a third party service needs a legal basis, and usually nobody has thought about it. The safest personal data to share is the data you never send.

This tool makes the safe path the easy one:

1. Paste the text. Personal data is found and replaced with placeholders such as `[PERSON_1]`, `[EMAIL_1]` or `[PERSONNUMMER_1]`. The same value always gets the same placeholder, so the AI can still follow who is who.
2. Review the highlights. Click one to keep it visible, or select text that was missed to hide it too.
3. Copy the redacted text into the AI chat.
4. Paste the answer back. The placeholders are swapped for the real values, from a mapping that only lives in the tab's memory.

## What leaves your device

Your text: nothing. There is no backend, no analytics, no cookies, and your text is never written to storage. The only things remembered between visits are three preferences: whether you turned name detection on, your language and your light or dark theme.

The name model: once. The first time you turn on name detection, the browser downloads the model weights from the Hugging Face CDN (about 182 MB on WASM, 358 MB on WebGPU) and keeps them in its cache. The model downloads once, your text never does.

You do not have to take this on trust. The page sets a Content Security Policy that only allows network connections to its own origin and to Hugging Face, so even a bug in this code could not send text anywhere else. The ONNX runtime files are served from the site itself, not from a public CDN. You can also open the network tab in your browser's developer tools and watch.

## How it works

Two kinds of detection run side by side, and their results are merged.

**Rules** for structured data, in [`src/core/rules`](src/core/rules):

| Type | How it is checked |
|---|---|
| Personnummer and samordningsnummer | All common formats (`YYMMDD-NNNN`, `YYYYMMDDNNNN`, `+` for people over 100). The date must exist (with leap years when the century is known), the Luhn check digit must match, and day 61 to 91 means samordningsnummer. A bare ten digit number that also reads as a Swedish phone number counts as a phone number unless a keyword like "personnummer" comes right before it. |
| Organisationsnummer | Third digit 2 or higher, Luhn check. Without a hyphen it needs a keyword such as "org.nr". |
| Date of birth | Only right after a birth keyword ("född", "födelsedatum", "born", "date of birth", "DOB"), so meeting dates and deadlines stay visible. ISO, European and US numeric dates, and written dates in Swedish and English ("16 november 1990", "November 16, 1990"). Only the date is hidden; the keyword stays. |
| Phone numbers | Swedish national and `+46` formats, British, American and other international numbers. Dates, amounts, versions and plain long numbers are rejected. |
| Email | Unicode aware, so `åsa.öberg@example.org` works. |
| IBAN | Country length table and the ISO 13616 mod 97 check. |
| Card numbers | Issuer prefix, length and Luhn. |
| IP addresses | IPv4 with octet checks, IPv6 including `::`. |
| Addresses | Swedish street names (`...gatan 12B, lgh 1201, 111 51 Stockholm`, `Box 123`) and British style ones (`Flat 3, 47 Mill Road, Cambridge CB1 2AB`). |
| Postcodes | `123 45` followed by a city, or after a keyword. |
| URLs | Only when they point at a person: profile links (LinkedIn, GitHub and so on) or links with parameters like `email=` or `token=`. Public pages are left alone. |

**A named entity model** for people, organisations and places, running with [transformers.js](https://github.com/huggingface/transformers.js) (`@huggingface/transformers` 4.3.2) in a Web Worker so the page never freezes. It uses WebGPU when the browser has it and falls back to WASM. The badge at the top says which backend is in use.

The decoding is written here rather than taken from the transformers.js pipeline, because the pipeline does not return character offsets for this model. Tokens are aligned to the text by searching forward, words take the label of their first sub token, and long texts are cut into sentence aligned chunks. The browser worker and the Node evaluation call the same code ([`src/core/ner-runner.ts`](src/core/ner-runner.ts)), so the numbers below describe what ships.

When spans overlap, your own choices win over rules, and rules win over the model. Every repeat of a name the model found is also hidden, because the model can miss the second mention.

### Choosing the model

I looked for ONNX token classification models on Hugging Face that cover Swedish, loaded each of them in transformers.js and ran them through the same evaluation:

| Key | Repository | Notes |
|---|---|---|
| `mbert-hrl` | [Xenova/bert-base-multilingual-cased-ner-hrl](https://huggingface.co/Xenova/bert-base-multilingual-cased-ner-hrl) | Multilingual BERT fine tuned on ten high resource languages. Swedish is not one of them. q8 weights 182 MB, fp16 358 MB. |
| `kb-swedish` | [psvensk/bert-base-swedish-cased-ner-onnx](https://huggingface.co/psvensk/bert-base-swedish-cased-ner-onnx) | ONNX export of KBLab's Swedish BERT NER from the National Library of Sweden. q8 weights 128 MB. |
| `scandi-ner` | [Dazarang/nbailab-base-ner-scandi-onnx](https://huggingface.co/Dazarang/nbailab-base-ner-scandi-onnx) | fp16 export of ScandiNER. Not in the transformers.js layout; it loads with `subfolder: ''` and the tokenizer from the original repository. 358 MB. |
| `nordic-pii` | [dagthomas/nordic-ner](https://huggingface.co/dagthomas/nordic-ner) | Nordic PII DistilBERT. Only people, no organisations or places, no model card. |

On the synthetic set (described below), with the rules on in every case:

| Model | Names F1 (PERSON, ORG, LOCATION) | Swedish texts F1 | English texts F1 | Overall F1 | ms per text (Node, CPU) |
|---|---:|---:|---:|---:|---:|
| `mbert-hrl` | 95.2 | 96.6 | 97.6 | **97.1** | 71 |
| `scandi-ner` | 94.1 | 96.0 | 96.9 | 96.4 | 145 |
| `kb-swedish` | 86.2 | **97.5** | 85.5 | 91.9 | 77 |
| `nordic-pii` | 58.7 | 80.3 | 74.6 | 77.6 | 55 |

On the hand written hard set, overall F1 was 90.7 for `mbert-hrl`, 87.2 for `scandi-ner`, 80.8 for `kb-swedish` and 70.1 for `nordic-pii`.

The Swedish KB model is the best on Swedish text, as expected, but it falls apart on English. ScandiNER is close to multilingual BERT but twice as large and twice as slow, and its ONNX export is a small one person repository. Multilingual BERT was not trained on Swedish, yet Swedish is close enough to German and Dutch that it transfers well, and it is the best or near the best on everything. That is the default. Full tables are in [`eval/results/compare.md`](eval/results/compare.md) and [`eval/results/hard-compare.md`](eval/results/hard-compare.md).

## Evaluation

### The data

**Synthetic set**, [`eval/data/dataset.json`](eval/data/dataset.json): 176 short texts, 88 Swedish and 88 English, with 900 labelled spans. They come from 44 hand written templates (emails, support tickets, meeting notes, HR notes, invoices, referrals, incident reports, chat messages and more), each filled four times by a seeded generator ([`eval/generate.ts`](eval/generate.ts)). Every value is fake:

* People are random combinations of common first names and surnames, about one in five from the other language.
* Personnummer are taken from [Skatteverket's published test personnummer](https://skatteverket.entryscape.net/rowstore/dataset/b4de7df7-63c0-4e7e-bb59-1f156a591763) (open data). Samordningsnummer are derived from them by adding 60 to the day and recomputing the check digit.
* Phone numbers come from the ranges PTS (Sweden) and Ofcom (UK) reserve for fiction, and the American 555 01xx range.
* Email domains are `example.com`, `example.org` and `example.net`, reserved by RFC 2606.
* IP addresses are from the documentation ranges in RFC 5737 and RFC 3849.
* Card numbers are the public test numbers from payment providers. British and German IBANs are the standard documentation examples; Swedish IBANs and organisationsnummer are generated with valid checksums.
* Organisation names are invented. City names are real.

Texts also contain things that look like personal data but are not: dates, times, amounts, order and ticket numbers, version numbers and public URLs.

**Hard set**, [`eval/data/hard.json`](eval/data/hard.json): 30 messy texts I wrote by hand after the rules were finished, and did not use to tune anything. Lowercase names, names that are also ordinary words (Rose, Mark, Bill, Hope), all caps signatures, obfuscated email, numbers that look like a personnummer but are not, a text with no personal data at all.

### The numbers

Strict matching: a detection only counts when it has exactly the right start, end and type. The character level table ignores labels and asks the question that matters for privacy: how much of the personal text ended up hidden?

Run it yourself with `npm run eval`. Results below are from that command, copied from [`eval/results/summary.md`](eval/results/summary.md) and [`eval/results/hard-summary.md`](eval/results/hard-summary.md).

**Synthetic set**, 176 texts, 900 spans:

| Type | Gold | Rules only P | R | F1 | Rules + model P | R | F1 |
|---|---:|---:|---:|---:|---:|---:|---:|
| PERSON | 328 | n/a | 0.0 | n/a | 99.4 | 97.3 | 98.3 |
| ORG | 120 | n/a | 0.0 | n/a | 91.7 | 83.3 | 87.3 |
| LOCATION | 96 | n/a | 0.0 | n/a | 89.6 | 99.0 | 94.1 |
| ADDRESS | 68 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 |
| POSTCODE | 12 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 |
| EMAIL | 76 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 |
| PHONE | 76 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 |
| PERSONNUMMER | 20 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 |
| SAMORDNINGSNUMMER | 12 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 |
| ORGNR | 12 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 |
| IBAN | 28 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 |
| CARD | 12 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 |
| IP | 24 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 |
| URL | 16 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 |
| Swedish texts | 460 | 100.0 | 41.7 | 58.9 | 96.7 | 96.5 | 96.6 |
| English texts | 440 | 100.0 | 37.3 | 54.3 | 98.4 | 96.8 | 97.6 |
| **All** | 900 | **100.0** | **39.6** | **56.7** | **97.5** | **96.7** | **97.1** |

| Setup | Personal characters hidden | Hidden characters that were personal |
|---|---:|---:|
| Rules only | 51.6 | 100.0 |
| Rules + model | 99.1 | 99.9 |

**Hard set**, 30 texts, 80 spans:

| Type | Gold | Rules only P | R | F1 | Rules + model P | R | F1 |
|---|---:|---:|---:|---:|---:|---:|---:|
| PERSON | 30 | n/a | 0.0 | n/a | 100.0 | 66.7 | 80.0 |
| ORG | 10 | n/a | 0.0 | n/a | 100.0 | 90.0 | 94.7 |
| LOCATION | 5 | n/a | 0.0 | n/a | 71.4 | 100.0 | 83.3 |
| EMAIL | 5 | 100.0 | 80.0 | 88.9 | 100.0 | 80.0 | 88.9 |
| Other rule types (ADDRESS, PHONE, ids, IBAN, CARD, IP, URL) | 30 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 |
| **All** | 80 | **100.0** | **42.5** | **59.6** | **97.1** | **85.0** | **90.7** |

| Setup | Personal characters hidden | Hidden characters that were personal |
|---|---:|---:|
| Rules only | 58.3 | 100.0 |
| Rules + model | 90.2 | 100.0 |

The browser uses the q8 weights on WASM, which is what the tables above measure. On WebGPU it uses the fp16 weights; `npm run eval -- --dtype fp16` gives 97.3 overall on the synthetic set and 90.7 on the hard set.

### How to read this honestly

* **The rule scores are flattering.** I wrote the rules and the synthetic templates, so 100 on every structured type mostly shows that the rules handle the formats I thought of. Real text will contain formats I did not think of. The hard set is a fairer test and still has few examples per type: one personnummer, two card numbers. Treat it as a smoke test, not a benchmark.
* **Names are the weak spot.** On the hard set the model missed a third of the people: everything written in lowercase (`anna-karin ek-lund`, `bill`, `hope`), both all caps signatures (`MÄRTA HOLMGREN`, `KWAME MENSAH`), a username (`oskar.nyberg`) and "Priya" in a short sentence. The model is cased and leans heavily on capital letters.
* **Organisations are second weakest.** Invented Swedish company names without "AB", such as "Solvik Tandvård", are often tagged as places, and "Region Stockholm" became a place. They are still hidden, which is why the character level numbers are higher than the strict ones, but they get the wrong placeholder type.
* **Ambiguous names.** "Sofia" and "Georgia" are tagged as places.
* **Obfuscated email** like "erik punkt sandberg at example punkt com" is not found.
* The synthetic set is generated from 44 templates, so the model sees each sentence structure four times. That inflates its scores compared with free text.

## Run it

Built and tested with Node 22.

```sh
npm ci
npm run dev        # http://localhost:5173
npm test           # unit tests for rules, vault, decoding (Vitest)
npm run eval       # rules only and rules + model on the synthetic set
npm run eval -- --set hard      # the hand written hard set
npm run eval -- --compare       # all four candidate models
npm run eval:data  # regenerate eval/data/dataset.json (seeded, same output every time)
npm run build      # type check and build to dist/
```

The first `npm run eval` downloads the model into `.cache/models`. The build is a static site. To get multithreaded WASM, the host must send `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`; the dev and preview servers already do. Without them it still works on one thread.

## Limitations

* Detection is good, not perfect. Read the highlights before you share anything. The tool reduces risk, it does not remove it.
* Names in lowercase or all caps are often missed (see above). So are usernames and nicknames.
* Ages, job titles, health details and other indirect identifiers are not detected, and a date of birth is only found when a birth keyword comes right before it. A redacted text can still identify someone through context.
* Only Swedish and English were tested. Other languages may work partly, because the model is multilingual, but nothing was measured.
* Swedish genitive forms are handled only when the tokenizer splits off the final s. Otherwise "Astrids" and "Astrid" get different placeholders, though both are hidden.
* A typo in a personnummer makes the checksum fail, and then it is not detected. That is the price of the checksum keeping false positives down.
* The mapping lives in memory. Reloading the tab loses it, and with it the ability to restore an answer.
* The model download is large for a phone on mobile data.

## What I would do next

* Run the model a second time on a copy of the text with all caps words in title case, to catch signatures.
* Fine tune a small model on Swedish and English PII data (SUC 3.0 plus synthetic data like this set) and quantise it, instead of picking the best existing one.
* Offer to generalise dates of birth ("1990") instead of hiding them completely.
* A larger evaluation set written by other people, ideally from real but consented and anonymised text.

## Project layout

```
src/core/rules/      rule detectors and checksums
src/core/ner.ts      token alignment and entity decoding
src/core/pipeline.ts merging rules, model and user choices
src/core/vault.ts    placeholders, redact and restore
src/worker/          the Web Worker that runs the model
src/main.ts          the page
eval/                dataset generator, hard set and evaluation script
tests/               Vitest unit tests
```

## License

[MIT](LICENSE)
