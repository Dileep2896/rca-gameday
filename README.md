# RCA GameDay

Replay seeded production incidents with a known answer, and score an evidence-ranked root-cause engine for accuracy, confidence, and prompt tokens.

![Incident console](docs/console.png)

## Product context and why this exists

AI SRE agents in observability platforms investigate alerts using logs, traces, metrics, and deployment history. Their output can influence a fix PR, while their investigations consume LLM tokens. On-call engineers need a way to test both the diagnosis and the evidence cost before trusting that automation.

The service reporting the most errors can be a victim of a slower dependency. RCA GameDay gives engineers a reproducible bench for that symptom trap: generate an incident, rank suspects without access to its answer, pack useful evidence, then reveal and score the result. This is an independent demonstration with generic domain context, fictional infrastructure, and entirely synthetic data.

## Run locally

Requires Node.js 22.12+ and **pnpm 12.15.0**, pinned in `package.json`. The local pin overrides any parent-directory package-manager setting.

```sh
pnpm install
pnpm dev
```

Open the URL printed by Vite, normally `http://127.0.0.1:5173`.

```sh
pnpm test          # Vitest: unit, isolation, benchmark, and UI smoke tests
pnpm typecheck    # Strict TypeScript
pnpm lint         # ESLint
pnpm build        # TypeScript + Vite production build
pnpm preview      # Serve dist locally
pnpm bench        # Evaluate both frozen suites and regenerate results + README
pnpm bench --dev  # Development seeds 1–12; does not overwrite results
pnpm run profile  # Node engine timings on development seeds
```

No environment file or credentials are required. `.env.example` documents the mock default. All fonts are bundled locally; the app makes no external service requests. A static production host needs an SPA fallback to `index.html` for `/bench` and `/story`.

## Three views

- **`/` — Incident console.** Choose standard or shifted incidents by number and their telemetry-derived alert headline, inspect the timeline and interactive topology, expand ranked suspects and cited evidence, adjust the token budget, and inspect the mock narration. Reveal the answer only when ready; changing incidents hides it again. `/?seed=1001` opens a particular replay. The default is incident #1002.
- **`/bench` — GameDay.** Starts with the saved CLI results for both suites. **Run GameDay** genuinely regenerates and scores all 36 incidents in the browser, showing progress, per-incident hits and misses, confidence bands, gate decisions, and token counts. Every row links to its replay.
- **`/story` — Five-scene explainer.** Entrance and scroll animations, error propagation, an animated before/after diagram, and measured counters. `/story?autoplay=1` advances every 4.5 seconds. Pause and scene controls are provided. Reduced-motion preferences disable autoplay, movement, and counting animations.

Dark mode is the default; the light-mode toggle persists locally. The narrow-screen topology uses a vertical graph. The benchmark table scrolls within its panel.

![GameDay benchmark](docs/bench.png)
![Story explainer](docs/story.png)

## Synthetic system

The fictional shop has ten possible incident components, including `users`: `web`, `gateway`, `checkout`, `payments`, `inventory`, `cart`, `postgres`, `redis`, and `card-processor`. `gateway`, `users`, and `web` can now be roots as well as symptoms.

Traffic covers `/checkout`, `/cart`, `/product/:id`, and `/login`, with eight requests per route per minute. Every scenario has 30 minutes of baseline and 15 minutes of incident observation, with a seeded onset offset within the incident window. The seeded generator returns OTel-shaped spans, logs, one-minute metrics, and changes, plus a **separate answer key**.

Six fault families cover bad deployments, slow queries, N+1 calls, dependency timeouts, memory growth/restarts, and connection configuration changes. Latency and errors propagate through realistic parent/child traces. Dependency client spans remain owned by their calling service and attribute the peer through `peer.service`. Every window includes random local errors, varied benign templates, jittered latency, occasional latency spikes, and metric blips on arbitrary components. Each scenario has one to three confounders: a healthy deploy, sometimes combined with a mild concurrent slowdown, an older root deploy, downstream-failure backoff, an existing dependency error surge, or a benign new warning. Each failing span logs at most once. Fault intensities range from 0.25 to 1.0; fault messages and query statements vary by seed. Seeded instrumentation gaps can hide dependency spans without exposing an instrumentation label to the engine.

These are OTel-shaped fixtures, not a complete OTLP exporter or production telemetry integration.

## How the engine works

The modules under `src/engine/` are pure TypeScript: no DOM, file access, network calls, generator imports, or answer-key access.

1. Split half-open baseline and incident windows. Detect the first incident minute where request error rate or request p95 exceeds baseline mean + 3 standard deviations, using small noise floors. Fall back to the incident boundary if no onset can be detected.
2. Build trace forests, isolating IDs by trace. Attribute deepest error spans to their component, or the peer for client spans. Compute exclusive time by subtracting the **union** of clipped child intervals, so concurrent calls are not subtracted twice. Measure child fan-out per server request.
3. Normalize seven signals into `[0,1]`, then calculate their weighted sum:

| Signal            | Weight | Meaning                                                                     |
| ----------------- | -----: | --------------------------------------------------------------------------- |
| `errorOrigin`     |   0.18 | Share of deepest incident error spans                                       |
| `selfTimeRatio`   |   0.32 | `clamp(log2(incident p95 self time / baseline p95 self time) / 4)`          |
| `fanoutRatio`     |   0.30 | `clamp(log2(incident mean child count / baseline mean child count) / 4)`    |
| `newTemplates`    |   0.06 | New ERROR/WARN-template occurrences, capped at 60                           |
| `templateSurge`   |   0.01 | Smoothed, duration-adjusted existing-template rate ratio, log-scaled        |
| `metricShift`     |   0.09 | Maximum mean shift in baseline standard deviations; `clamp((z − 3) / 15)`   |
| `changeNearOnset` |   0.04 | Change in the preceding ten minutes, only if another signal is at least 0.2 |

The weights live in one exported `WEIGHTS` constant. A healthy deploy cannot win on change timing alone. Roles distinguish the leading suspect/local origins from propagated symptoms and bystanders. Fault-kind predictions use signal patterns and observable evidence text; they never read the injected kind.

**Confidence formula:** `0.65 × clamp(1 − secondScore / topScore) + 0.35 × min(agreeingFamilies / 3, 1)`, clamped to `[0,1]`. Zero score means zero confidence. Four families are considered: trace behavior (maximum of origin/self time/fan-out), log behavior (maximum of novelty/surge), metrics, and recent changes. A family agrees when its signal is at least 0.2. Related trace signals count as **one** family.

At confidence ≥ 0.7, the UI displays **Auto-fix PR allowed**; otherwise it displays **Route to human**. This is a simulated gate. It never opens a PR, changes infrastructure, or applies a fix. Confidence is a heuristic score, not a calibrated probability.

## Evidence packing and narrator boundary

`toTemplate()` masks numbers, hex IDs, UUIDs, IP addresses, durations, and quoted strings. The packer considers top-three signal summaries, up to three templates per suspect, metric deltas, nearby changes, and a slow/error trace's indented critical path. Stable IDs make the bundle and narration auditable.

The onset line is reserved first. Remaining candidates are selected greedily by usefulness per token; duplicate IDs are excluded. Every item's token charge includes its rendered ID, component, and newline. Summed item charges never exceed the budget. If a budget is too small for the onset line, the result is empty rather than exceeding it. Negative or non-finite budgets are rejected.

Three comparison arms use the same incident window and character-based estimator:

- **rawDump — dump everything:** every ERROR/WARN log and every error span.
- **templated:** per-component template + count + one example, plus one exemplar error span per component/status code, without a cap. This is the headline reference.
- **truncated:** the latest complete raw error lines that fit the same 1,200-token budget used by packed evidence. No partial line qualifies as evidence.

Packed evidence is reported alongside all three. Retention requires an actual span, metric, template, trace, or change item belonging to the true root. Ranking summaries do not qualify. For rawDump/truncated it requires a complete line from the root component (peer attribution applies to client spans). Retention is presence, not proof of causality. Token estimates are `ceil(characters / 4)`, not billing measurements.

`Narrator` in `src/engine/narrator.ts` is the integration interface. `MockNarrator` is deterministic and cites only packed evidence IDs. To add a real provider, implement the async-capable interface through a server-side adapter, await it in the UI, and pass only the packed bundle and ranking. Keep provider credentials server-side; never use a `VITE_` environment variable for a secret. No provider SDK or live-service stub is required by the app.

## How the bench avoids grading itself

The generator returns `{ telemetry, answer }`; the engine accepts only telemetry. The scorer owns label comparisons and the explicit console reveal. Leak tests check telemetry shapes, import boundaries, and invariance of predictions, scores, confidence, and detected onset when IDs are randomized and telemetry arrays are shuffled.

[The evaluation protocol](docs/evaluation-protocol.md) declared a development top-1 target of 65–90% before the revised suites were evaluated. Only seeds 1–12 informed generator work. An independent seeded instrumentation stream prevents unrelated generator edits from changing availability. The freeze file records development accuracy, the SHA-256 of `JSON.stringify(WEIGHTS)`, generator parameter hashes, and an implementation hash. `pnpm bench` refuses to run if the frozen implementation differs. No parameter or weight changes are allowed in response to suite results. Repeated benchmark runs are regeneration checks.

The standard evaluation uses seeds 1001–1036. A separate shifted suite (2001–2018) uses five requests per route/minute, higher error/spike/blip noise, and intensity 0.25–0.7. The topology remains the same: this checks parameter shift, not generalization to new architectures.

Five comparators report top-1/top-3: ERROR-log volume (`loudest`), error-origin count (`deepestError`), uncapped p95 exclusive-time ratio (`slowestSelfTime`), latest deploy/config before detected onset with loudest fallback (`recentChange`), and a fixed development-root-frequency ordering (`prior`). The headline compares against the highest standard-suite top-1 baseline, selected once across the suite, never per scenario. Ties are alphabetical. Seven single-signal ablations are reported separately.

The negative control averages 200 uniformly sampled index derangements of the answer key. Equal component labels may still match; the analytic expectation uses the observed prediction/label distributions while excluding each original index. A constant development-modal predictor retains exactly its label-frequency accuracy after shuffling. Tests require chance agreement and a large gap below real accuracy.

Kind accuracy compares the top suspect's guessed kind with the injected kind. Onset error is mean absolute minutes. Brier score treats top-1 correctness as the binary outcome. Calibration has three bands: `<0.4`, `[0.4,0.7)`, `≥0.7`. At confidence ≥0.7, gate precision is correct allowed / all allowed; recall is correct allowed / all correct diagnoses. Wrong auto-fixes are explicitly counted. Empty ratios are `null`, displayed as “—”. Confidence remains a heuristic, and this gate performs no real fixes.

Tests impose absolute floors: standard engine top-1 ≥0.5 and greater than the best comparator, every packed bundle within budget, and mean rawDump > templated > packed tokens. Regeneration must match the saved artifact exactly. A failed floor cannot authorize tuning on suite results.

## Generated results

`pnpm bench` writes `bench-results.json`, reads it back, and regenerates the tables below. The UI and story import that same artifact. Headline token reduction is `1 − meanPacked / meanTemplated`.

<!-- BENCH_RESULTS_START -->
Measured on synthetic seed data. Standard suite: 36 incidents. Shifted suite: 18.

| Predictor | Standard top-1 | Standard top-3 | Shifted top-1 | Shifted top-3 |
| --- | --- | --- | --- | --- |
| Engine | 94.4% | 94.4% | 94.4% | 94.4% |
| loudest | 8.3% | 33.3% | 0.0% | 16.7% |
| deepestError | 63.9% | 72.2% | 66.7% | 72.2% |
| slowestSelfTime | 88.9% | 94.4% | 77.8% | 88.9% |
| recentChange | 41.7% | 61.1% | 44.4% | 77.8% |
| prior | 22.2% | 41.7% | 11.1% | 33.3% |

Best standard comparator: slowestSelfTime. Headline reduction against templated: 63.4%.

| Token arm | Standard mean tokens | Root retained | Shifted mean tokens | Root retained |
| --- | --- | --- | --- | --- |
| rawDump (dump everything) | 64645 | 100.0% | 33633 | 94.4% |
| templated | 2002 | 100.0% | 1878 | 94.4% |
| truncated | 1171 | 72.2% | 1168 | 72.2% |
| packed | 733 | 94.4% | 708 | 94.4% |

| Measure | Standard | Shifted |
| --- | --- | --- |
| Kind accuracy | 91.7% | 88.9% |
| Mean onset error (minutes) | 0.50 | 0.56 |
| Brier score | 0.1110 | 0.0822 |
| Confidence on hits / misses | 75.1% / 49.3% | 75.7% / 31.6% |
| Gate precision / recall | 100.0% / 67.6% | 100.0% / 76.5% |
| Wrong auto-fixes / allowed | 0 / 23 | 0 / 13 |

| Confidence band | Incidents | Hit rate | Mean confidence |
| --- | --- | --- | --- |
| < 0.4 | 4 | 75.0% | 36.3% |
| 0.4–0.7 | 9 | 88.9% | 55.6% |
| ≥ 0.7 | 23 | 100.0% | 87.3% |

| Fault kind | Incidents | Engine top-1 |
| --- | --- | --- |
| bad_deploy | 6 | 100.0% |
| config_change | 6 | 100.0% |
| dependency_timeout | 6 | 83.3% |
| memory_leak | 6 | 100.0% |
| n_plus_one | 6 | 100.0% |
| slow_query | 6 | 83.3% |

| Instrumentation | Incidents | Engine top-1 |
| --- | --- | --- |
| instrumented | 30 | 100.0% |
| uninstrumented | 6 | 66.7% |

Single-signal ablation (same standard suite, deterministic alphabetical ties; no retuning):

| Signal alone | Top-1 | Top-3 |
| --- | --- | --- |
| errorOrigin | 63.9% | 72.2% |
| selfTimeRatio | 88.9% | 94.4% |
| fanoutRatio | 30.6% | 55.6% |
| newTemplates | 75.0% | 80.6% |
| templateSurge | 0.0% | 0.0% |
| metricShift | 50.0% | 72.2% |
| changeNearOnset | 50.0% | 69.4% |

Shuffled-label control: 200 random index derangements, mean 12.3%, analytic chance 12.3%. A fixed development-modal prediction (checkout) scores 22.2% both before and after shuffling.

Standard misses: #1026: inventory → truth postgres; #1034: payments → truth card-processor.

Shifted misses: #2008: inventory → truth postgres.

Frozen weights SHA-256: `0534cce6942baccb4de97ecd6b1e92ff59769e69795854ad22444148ba9839ee`. Generator parameters SHA-256: `c868b751896e0a2ce3a6c1941efcfff8d007b915df14ba7cfc319f6496ee42a1`.
<!-- BENCH_RESULTS_END -->

## Stack and layout

React 19, Vite 6, strict TypeScript, React Router 7, Tailwind CSS 4 through its Vite plugin, CSS-variable light/dark themes, `motion/react`, hand-built SVG charts, bundled local fonts, Vitest, Testing Library, ESLint, tsx, and pnpm. Playwright is used only for optional browser QA.

```text
src/engine/          Pure telemetry analysis, ranking, packing, mock narration
src/gameday/         Seeded generator, topology, suites, isolated scorer
src/ui/pages/        Console, benchmark, and story routes
src/ui/components/   SVG diagrams, evidence controls, confidence and calibration
scripts/bench.ts     Reproducible CLI benchmark
scripts/profile.ts   Development-seed engine timing check
scripts/browser-check.mjs  Responsive and interaction QA
tests/              Core, evaluation isolation, regression, and UI tests
bench-results.json   Saved held-out results used by the UI and story
```

For optional browser QA, start the dev server and run `pnpm test:browser`. The script uses an isolated profile under `.cache/`, checks all three routes at 320, 375, 414, 768, and 1440 px, then tests reveal/reset, topology selection, theme switching, the live benchmark, autoplay, and reduced motion. It collects runtime/console errors and screenshots. Set `CHROME_PATH` to a local Chrome executable on other systems and `APP_URL` if the server uses another port. It does not access an existing browser profile.

## Limits and next experiments

These scenarios contain one primary fault plus mild concurrent confounders, a single fictional topology, heuristic weights, and incomplete instrumentation. The generator's design still constrains which patterns can occur. Small per-kind and shifted samples have high uncertainty. Label isolation does not eliminate synthetic bias. The frozen standard run remains easier than the development target: all instrumented cases were correct, and the reported misses involve missing dependency spans. No changes were made after seeing that outcome. Root evidence presence and kind guesses do not establish causality; confidence does not establish safe autonomous remediation. Real incidents, unseen topologies, sampling artifacts, and externally labeled data remain future work.

Built with Codex, verified by Claude Code

All data is synthetic.
