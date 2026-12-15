const model = {
  id: "monitor",
  start: () => ({ rows: [], devices: new Map(), incidents: [], threshold: 100 }),
  options: (s) => s.incidents.filter((i) => !i.owner).map((i) => i.id),
  actions: {
    sample: {
      title: "Log sample",
      fields: {
        device: "Device:id",
        minute: "Elapsed minute:int",
        ms: "Latency in ms:num?",
        observed: "Status:pick:up|down|unknown",
      },
      apply(s, d) {
        check((d.ms !== "") === (d.observed === "up"), "Only up readings need a latency.");
        let m = s.devices.get(d.device);
        if (!m) {
          m = { minute: -1, high: 0, low: 0, gaps: 0, current: null };
          s.devices.set(d.device, m);
        }
        check(d.minute > m.minute, "Minutes must increase per device.");
        if (m.minute !== d.minute - 1) {
          if (m.minute >= 0) m.gaps += d.minute - m.minute - 1;
          m.high = m.low = 0;
        }
        m.minute = d.minute;
        let slow = d.observed === "up" && d.ms > s.threshold;
        m.high = slow ? m.high + 1 : 0;
        m.low = d.observed === "up" && !slow ? m.low + 1 : 0;
        s.rows.push({ ...d, threshold: s.threshold, slow: slow ? "yes" : "no" });
        if (m.high === 3 && !m.current) {
          m.current = {
            id: "I" + (s.incidents.length + 1),
            device: d.device,
            opened: d.minute,
            closed: "",
            owner: "",
            note: "",
          };
          s.incidents.push(m.current);
          return "Opened " + m.current.id;
        }
        if (m.current && m.low === 2) {
          m.current.closed = d.minute;
          m.current = null;
          return "Latency recovered";
        }
      },
    },
    policy: {
      title: "Change threshold",
      fields: { ms: "High above (ms):num" },
      apply(s, d) {
        check(d.ms > 0, "Use a positive threshold");
        s.threshold = d.ms;
        for (const m of s.devices.values()) m.high = m.low = 0;
        return "New streaks start with the next reading.";
      },
    },
    ack: {
      title: "Acknowledge",
      fields: { id: "Incident:ref", owner: "Analyst", note: "Investigation note" },
      apply(s, d) {
        let i = lookup(s.incidents, d.id);
        check(!i.owner, "Already acknowledged");
        Object.assign(i, d);
      },
    },
  },
  report(s) {
    const fleet = group(s.rows, "device").map(([device, rows]) => {
      const times = rows
          .filter((x) => x.ms !== "")
          .map((x) => x.ms)
          .sort((a, b) => a - b),
        m = s.devices.get(device);
      return {
        device,
        last: rows.at(-1).observed,
        readings: rows.length,
        missing: m.gaps,
        up: pct(times.length, rows.length),
        p95_ms: times[Math.ceil(times.length * 0.95) - 1] ?? null,
        incident: m.current?.id || "—",
      };
    });
    return {
      stats: {
        Devices: fleet.length,
        "Open incidents": fleet.filter((x) => x.incident !== "—").length,
        "Missing minutes": total(fleet, "missing"),
        "Threshold (ms)": s.threshold,
      },
      tables: {
        Fleet: fleet,
        Incidents: s.incidents,
        Exceptions: s.rows.filter((x) => x.observed !== "up"),
        Readings: s.rows,
      },
      chart: fleet.map((x) => [x.device + " p95", x.p95_ms ?? 0]),
    };
  },
  guide:
    "Import ordered one-minute samples per device. Three consecutive high readings open an incident. Two normal readings close it. Missing minutes and exceptions break both streaks. Up % uses recorded minutes. P95 uses successful readings only.",
  importAction: "sample",
  adapt: (r) => ({ ...r, observed: r.observed || "up" }),
  template: { device: "edge", minute: 0, ms: 38, observed: "up" },
  example: () =>
    [38, 148, 42, 119, 132, 143, 98, 74].map((ms, minute) => [
      "sample",
      { device: "edge", minute, ms, observed: "up" },
    ]),
};
