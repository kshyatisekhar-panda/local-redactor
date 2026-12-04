| Type | Gold | rules only P | R | F1 | rules + mbert-hrl P | R | F1 |
|---|---:|---:|---:|---:|---:|---:|---:|
| PERSON | 30 | n/a | 0.0 | n/a | 100.0 | 73.3 | 84.6 |
| ORG | 10 | n/a | 0.0 | n/a | 100.0 | 90.0 | 94.7 |
| LOCATION | 5 | n/a | 0.0 | n/a | 71.4 | 100.0 | 83.3 |
| ADDRESS | 6 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 |
| EMAIL | 5 | 100.0 | 80.0 | 88.9 | 100.0 | 80.0 | 88.9 |
| PHONE | 8 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 |
| PERSONNUMMER | 1 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 |
| SAMORDNINGSNUMMER | 2 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 |
| ORGNR | 2 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 |
| IBAN | 3 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 |
| CARD | 2 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 |
| IP | 3 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 |
| URL | 3 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 |
| Names only (PERSON, ORG, LOCATION) | 45 | n/a | 0.0 | n/a | 94.7 | 80.0 | 86.7 |
| Swedish texts | 40 | 100.0 | 45.0 | 62.1 | 97.2 | 87.5 | 92.1 |
| English texts | 40 | 100.0 | 40.0 | 57.1 | 97.2 | 87.5 | 92.1 |
| **All (micro)** | 80 | **100.0** | **42.5** | **59.6** | **97.2** | **87.5** | **92.1** |

Character level, ignoring labels: how much personal text ended up hidden, and how much hidden text was personal.

| Setup | Personal characters hidden | Hidden characters that were personal | ms per text |
|---|---:|---:|---:|
| rules only | 58.3 | 100.0 | 1.0 |
| rules + mbert-hrl | 92.3 | 100.0 | 227.2 |
