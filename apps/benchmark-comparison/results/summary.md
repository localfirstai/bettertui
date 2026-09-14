# OpenTUI vs BetterTUI — measured results

Runtime: bun 1.4.2 · darwin 25.6.0 · arm64 · Apple M4
- @opentui/core@0.5.11 — 13370 KiB on disk (@opentui/core@0.5.11)
- @bettertui/core@0.1.1 — 25541 KiB on disk (@bettertui/core@0.1.1 + @bettertui/shared@0.1.1 + @bettertui/core-darwin-arm64@0.1.1)

| App | import OT/BT | startup OT/BT | dirty frame OT/BT | ratio | update OT/BT | fps OT/BT | rss OT/BT |
|---|---|---|---|---|---|---|---|
| Hello World | 117/33.64 | 16.97/10.38 | 0.03/0.03 | 1.26x (OT) | 0.02/0.03 | 40472.2/25196.5 | 92/116 |
| Counter | 29.63/11.08 | 4.60/3.79 | 0.02/0.04 | 1.81x (OT) | 0.02/0.04 | 37354.4/23383.3 | 100/128 |
| Large List | 31.35/11.32 | 112/57.82 | 12.75/21.12 | 1.66x (OT) | 12.58/21.18 | 78.6/47.7 | 335/133 |
| Large Table | BUILD FAILED | ok | — | — | — | — | — |
| Large Tree | 29.15/11.36 | 135/55.96 | 96.83/32.67 | 0.34x (BT) | 10.23/32.56 | 10.4/30.8 | 284/91 |
| Dashboard | 30.54/11.05 | 9.05/5.69 | 0.22/0.27 | 1.21x (OT) | 0.05/0.25 | 5381.6/3314.4 | 106/135 |
| Markdown Viewer | 29.05/11.59 | 15.02/8.07 | 0.99/1.09 | 1.11x (OT) | 0.51/1.10 | 1044.6/911.3 | 109/104 |
| Animation | 28.94/10.90 | 4.61/4.48 | 0.04/0.04 | 1.10x (OT) | 0.04/0.05 | 24496.7/9903.3 | 100/147 |
| Terminal Scroll | 29.26/10.97 | 28.16/18.94 | 0.24/6.83 | 28.80x (OT) | 0.21/6.82 | 4954.3/148.7 | 157/116 |
| Stress Test | BUILD FAILED | ok | — | — | — | — | — |

## Failures
- OpenTUI could not build Large Table: Failed to create native renderable — the app needs ~20000 renderables
- OpenTUI could not build Stress Test: Failed to create native renderable — the app needs ~50000 renderables
