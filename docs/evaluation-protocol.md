# Evaluation protocol, declared before the revised suite run

Target: 65–90% engine top-1 on development seeds 1–12. Generator and engine changes may use only these development outcomes. Keep every seed, including weak incidents and missing dependency instrumentation. No tuning on seeds 1001–1036 or 2001–2018.

After the development target is met, freeze the generator parameters and weights, record their SHA-256 hashes, and evaluate both suites once. Subsequent reruns are deterministic regeneration checks only. Test failures on evaluation floors must be reported, never used for tuning.

Standard suite: 36 seeds, 8 requests per route/minute, intensity 0.25–1.0. Shift suite: 18 seeds, 5 requests per route/minute, higher background noise, intensity 0.25–0.7. Report each separately. No seed exclusions.

Compare five baselines, seven single-signal ablations, kind/onset accuracy, Brier score, three confidence bands, and gate outcomes. Token reduction uses uncapped template deduplication as its reference. Retention requires a root-component evidence item; summaries never qualify. All token estimates use ceil(characters/4).
