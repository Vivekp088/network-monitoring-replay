# Network monitoring replay

[Interactive trace](https://vivekp088.github.io/#monitor) · [Python policy](monitor.py) · [Six regression tests](test_monitor.py)

In my Rutgers network monitoring project I worked with SNMP telemetry, Python and a Flask dashboard. This public reconstruction isolates one decision. When should a slow response become an incident?

The [synthetic trace](samples.csv) has four readings above 100 ms. Triggering on every reading creates four alerts. Waiting for three consecutive high samples opens one incident at minute 5. Two normal readings close it at minute 7. A gap resets the streak while an unresolved incident remains open.

| Input | Interpretation |
| --- | --- |
| device | Independent state per synthetic label |
| minute | Strictly increasing integer for each device |
| ms | Nonnegative latency, blank when missing |

Run `python monitor.py` to print the replay and `python -m unittest -v` for the checks. Python 3.11+ uses only the standard library. No network connection, live polling or configuration changes are involved.

**Trade-off** · At one sample per minute, this policy waits two minutes after the first high reading to open an incident. A complete outage needs a separate missing-data alert.
