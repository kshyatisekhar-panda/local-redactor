| Type | Gold | rules only P | R | F1 | rules + mbert-hrl P | R | F1 |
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
| Names only (PERSON, ORG, LOCATION) | 544 | n/a | 0.0 | n/a | 95.9 | 94.5 | 95.2 |
| Swedish texts | 460 | 100.0 | 41.7 | 58.9 | 96.7 | 96.5 | 96.6 |
| English texts | 440 | 100.0 | 37.3 | 54.3 | 98.4 | 96.8 | 97.6 |
| **All (micro)** | 900 | **100.0** | **39.6** | **56.7** | **97.5** | **96.7** | **97.1** |

Character level, ignoring labels: how much personal text ended up hidden, and how much hidden text was personal.

| Setup | Personal characters hidden | Hidden characters that were personal | ms per text |
|---|---:|---:|---:|
| rules only | 51.6 | 100.0 | 0.3 |
| rules + mbert-hrl | 99.1 | 99.9 | 71.1 |
