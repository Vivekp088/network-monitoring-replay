# Contributing to Latency Watch

[Setup](README.md) · [Browser checks](web/test.cjs) · [Security](.github/SECURITY.md) · [Illustrated case study](docs/case-study/README.md)

## Distinguish a gap from recovery

Use a rule that requires consecutive breaches. Compare one spike, sustained high readings and a gap between high readings.

**Expected result** — A single spike stays below the incident threshold. A gap resets the streak. A sustained breach opens one incident and recovery closes it.

**Regression to try** — Record the timestamps of the first high sample, incident opening and recovery. Report gaps separately from measured healthy intervals.

## Reproduce the checks

Run from the repository root after following the setup in the README.

```sh
node --test web/test.cjs
```

On December 28, 2026, at [9a6e929](https://github.com/Vivekp088/network-monitoring-replay/tree/9a6e929da13f538a9165f812bf59e66e6595a2fc), Node 24.24.0 passed 5 checks with no skips in the browser model suite.

Use the offline trace. No live host names, addresses or traffic captures belong in a report.

## Submit a change

Include the smallest synthetic input that demonstrates the problem, the expected and actual outcomes, and a regression test. Record the runtime version and any skipped checks. For UI changes, include a keyboard walkthrough and check the narrow layout. Identify the tested commit separately from the public demo, which may be pinned to an earlier revision.
