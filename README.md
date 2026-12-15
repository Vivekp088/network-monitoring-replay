# Network monitoring & automation

[Launch Latency Watch](https://vivekp088.github.io/apps/monitor/) · [All applications](https://vivekp088.github.io/apps/)

Replay a timing trace, tune the incident threshold and document the response.

### Browser workflow

Open the link above or download this repository and open `web/index.html` in a modern browser. No installation or account is required. Start with a blank workspace, import the CSV template with your own non-sensitive records, or open practice data to explore the workflow.

Import ordered one-minute samples per device. Three consecutive high readings open an incident. Two normal readings close it. Missing minutes and exceptions break both streaks. Up % uses recorded minutes. P95 uses successful readings only.

Use the table headers to sort, filter the results and export the current selection as CSV. Save a JSON workspace to preserve the full event history. Restoring a workspace replaces the current records after validation. A rejected import leaves the existing records unchanged.

The browser workspace operates independently of the native tools below. Data stays in the local browser profile, without encryption or multi-user controls. File URL persistence varies by browser. Use a single tab and keep backups. The workspace accepts up to 10,000 operations.

Run `node --test web/test.cjs` with Node 22 to verify the browser model and import rules.

---


[Interactive trace](https://vivekp088.github.io/#monitor) · [Python policy](monitor.py) · [Six regression tests](test_monitor.py)

In my Rutgers network monitoring project I worked with SNMP telemetry, Python and a Flask dashboard. This public reconstruction isolates one decision. When should a slow response become an incident?

The [synthetic trace](samples.csv) has four readings above 100 ms. Triggering on every reading creates four alerts. Waiting for three consecutive high samples opens one incident at minute 5. Two normal readings close it at minute 7. A gap resets the streak while an unresolved incident remains open.

| Input | Interpretation |
| --- | --- |
| device | Independent state per synthetic label |
| minute | Strictly increasing integer for each device |
| ms | Nonnegative latency, blank when missing |

After installing dependencies, run `python monitor.py` to print the replay and `python -m unittest -v` for the checks. Python 3.11+ runs the replay using only the standard library. No network connection, live polling or configuration changes are involved.

**Trade-off** · At one sample per minute, this policy waits two minutes after the first high reading to open an incident. A complete outage needs a separate missing-data alert.

## Fleet application

Use a virtual environment with Python 3.11+ and an empty database.

```sh
python -m pip install -r requirements.txt
python fleet.py
python dashboard.py
```

Open [the dashboard](http://127.0.0.1:5050/) or [the JSON endpoint](http://127.0.0.1:5050/api/status). The seed contains 512 readings from 64 simulated devices. Five transitions leave one availability issue open at edge-04. The unknown reading for edge-03 stays visible separately.

For your own offline SNMP poller export, use `python fleet.py --csv readings.csv` with the header `device,minute,expected,observed,ms`. Use pseudonymous device labels, integer minutes, up/down expected states and up/down/unknown observations. Leave latency blank for down or missing observations. Duplicate device-minute pairs reject the entire import. Later batches can arrive out of order. The journal is rebuilt in time order on each import, so this implementation targets small fleets.

The app reads exported data. It does not discover devices, hold SNMP credentials or change equipment. A refresh shows the latest imported observations. The original replay remains available as a small policy example.
