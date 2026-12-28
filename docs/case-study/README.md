# Latency Watch

[Open the demo](https://vivekp088.github.io/apps/monitor/) · [Source revision](https://github.com/Vivekp088/network-monitoring-replay/tree/98fa8d8efe18d075a428bc3fe57aae26081ef3c3) · [Verification file](https://github.com/Vivekp088/network-monitoring-replay/blob/98fa8d8efe18d075a428bc3fe57aae26081ef3c3/web/test.cjs)

## When does a short latency spike become a sustained incident?

A consecutive-sample policy trades faster alerting for fewer transient warnings. The trace keeps the decision tied to each observation.

![Latency Watch application, captured on 28 December 2026](screen.jpg)

## How it works

```mermaid
flowchart LR
  N0["Telemetry replay"] --> N1["Apply threshold"] --> N2["Track consecutive breaches"] --> N3["Recovery state"]
```

## Reproduce the observation

Replay a short spike and a sustained breach with the same limit. Compare the first violating sample with the incident opening time.

Inspect the breach counter and recovery transition. An isolated high value should not open an incident when the policy requires multiple samples.

## Scope and limitations

Replay data demonstrates policy behavior. It cannot establish actual network availability.

The screenshot records the public demo on 28 December 2026. The linked checks cover the source revision. The hosted demo may change independently.

## Build evidence

- [Policy tests](https://github.com/Vivekp088/network-monitoring-replay/actions/runs/51628473939) · success
- [Browser model](https://github.com/Vivekp088/network-monitoring-replay/actions/runs/51628473953) · success
- [CodeQL](https://github.com/Vivekp088/network-monitoring-replay/actions/runs/51628473950) · success
