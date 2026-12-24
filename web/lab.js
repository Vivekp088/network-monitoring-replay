"use strict";
const traces = {
  delay: [38, 148, 42, 119, 132, 143, 98, 74],
  outage: [37, 40, "down", "down", "unknown", 58, 51, 40],
  gap: [44, 118, 140, "unknown", 128, 158, 95, 68],
};
function simulate(rows, limit, required) {
  const log = [];
  let high = 0,
    low = 0,
    slow = false,
    down = false,
    pages = 0,
    missed = 0,
    prev = null;
  const event = (r, text, warn = false) => log.push({ minute: r.minute, text, warn });
  for (const r of rows) {
    if (prev !== null && r.minute !== prev + 1) {
      high = low = 0;
      missed += r.minute - prev - 1;
      event(r, "Gap before this sample", true);
    }
    prev = r.minute;
    if (r.observed !== "up") {
      high = low = 0;
      if (r.observed === "unknown") {
        missed++;
        event(r, "Observation unknown", true);
      } else if (!down) {
        event(r, "Link down · availability opened", true);
        down = true;
      }
      continue;
    }
    if (down) {
      event(r, "Availability restored");
      down = false;
    }
    high = r.ms > limit ? high + 1 : 0;
    low = high ? 0 : low + 1;
    if (!slow && high >= required) {
      slow = true;
      pages++;
      event(r, "Latency incident opened", true);
    }
    if (slow && low >= 2) {
      slow = false;
      event(r, "Latency recovered");
    }
  }
  return { log, pages, missed, down, slow, high };
}
let timer,
  series = [],
  historyRows = [],
  lastRows,
  snapshot, brief;
function stopPlay() {
  clearInterval(timer);
  timer = null;
  $("#play").textContent = "Play trace";
}
function startTrace() {
  stopPlay();
  const kind = $("#trace").value,
    device = $("#device").value;
  series =
    kind === "journal"
      ? historyRows.filter((x) => x.device === device)
      : traces[kind].map((value, minute) => ({
          minute,
          ms: typeof value === "number" ? value : "",
          observed: typeof value === "number" ? "up" : value,
        }));
  $("#cursor").max = series.length;
  $("#cursor").value = 1;
  $("#marked").textContent = "";
  paint();
}
function paint() {
  const n = +$("#cursor").value,
    limit = +$("#limit").value,
    required = +$("#streak").value,
    rows = series.slice(0, n),
    last = rows.at(-1);
  const finished = n >= series.length;
  $("#step").disabled = $("#play").disabled = finished;
  $("#playback").textContent = finished ? "End of trace · Restart to replay" : timer ? "Playing" : "Paused";
  $("#packet").disabled = $("#brief").disabled = !last;
  snapshot = brief = null;
  if (!last) {
    $("#sample").textContent = $("#condition").textContent = "No readings";
    for (const key of ["counter","events","recommend","plot","position"]) $("#" + key).replaceChildren();
    return;
  }
  const report = simulate(rows, limit, required),
    base = simulate(rows, 100, 3);
  $("#threshold").textContent = limit + " ms";
  $("#position").textContent = n + " / " + series.length;
  $("#sample").textContent =
    "Minute " +
    last.minute +
    " · " +
    (last.observed === "up" ? last.ms + " ms" : last.observed) +
    " · " +
    report.high +
    " consecutive high";
  $("#condition").textContent = last.observed === "unknown"
    ? "Observation missing" + (report.down ? " · availability incident open" : report.slow ? " · latency incident open" : "")
    : report.down
    ? "Availability incident"
    : report.slow
      ? "Latency incident"
      : report.high
        ? "Watching latency"
        : report.log.some(e => e.text === "Availability restored")
          ? "Availability restored"
          : "No open incident";
  $("#counter").textContent =
    report.pages +
    " latency opens · " +
    base.pages +
    " at default settings · " +
    report.missed +
    " missing or unknown minutes";
  $("#events").replaceChildren(
    ...report.log.slice(-8).map((e) => {
      const li = element("li", "T+" + e.minute + "   " + e.text);
      if (e.warn) li.className = "warn";
      return li;
    }),
  );
  $("#recommend").textContent = report.down
    ? "Verify power and link state against a second observation."
    : report.missed
      ? "Check the collector before treating gaps as downtime."
      : report.slow
        ? "Compare queue depth and recent changes. Wait for two normal readings."
        : report.pages
          ? "Review the open and recovery times before handing off."
          : "Step through the readings and check whether isolated spikes persist.";
  snapshot = {
    schema: "latency-brief/1", source: "latency-watch", mode: "replay",
    trace: $("#trace").value, device: $("#device").value,
    minute: last.minute, observed: last.observed, ms: last.observed === "up" ? last.ms : null,
    limit, required, high: report.high, down: report.down, slow: report.slow,
    restored: report.log.some(e => e.text === "Availability restored"),
  };
  brief = [
    $("#trace").selectedOptions[0].text,
    $("#device").value,
    "High above " + limit + " ms for " + required + " observations",
    $("#sample").textContent,
    $("#condition").textContent,
    $("#counter").textContent,
    ...report.log.map((e) => "T+" + e.minute + " " + e.text),
    $("#recommend").textContent,
  ].join("\n");
  const svg = $("#plot");
  svg.replaceChildren();
  const draw = (kind, props, text) => {
    const item = document.createElementNS("http://www.w3.org/2000/svg", kind);
    for (const [k, v] of Object.entries(props)) item.setAttribute(k, v);
    if (text) item.textContent = text;
    svg.append(item);
  };
  const visible = rows.slice(-120),
    max = Math.max(limit, ...visible.map((r) => Number(r.ms))) * 1.18;
  const y = (val) => 182 - (val * 159) / max;
  for (let i = 0; i <= 4; i++)
    draw("line", { x1: 20, y1: 22 + i * 40, x2: 660, y2: 22 + i * 40, stroke: "#264358" });
  draw("line", {
    x1: 20,
    y1: y(limit),
    x2: 660,
    y2: y(limit),
    stroke: "#ffbf72",
    "stroke-dasharray": "6 5",
  });
  draw(
    "text",
    { x: 20, y: 18 },
    "Last " + visible.length + " readings   /   dashed threshold " + limit + " ms",
  );
  let prev;
  visible.forEach((r, i) => {
    const x = 30 + (i * 610) / Math.max(visible.length - 1, 1),
      v = y(Number(r.ms));
    if (r.observed === "up") {
      if (prev && r.minute === prev.minute + 1)
        draw("line", {
          x1: prev.x,
          y1: prev.y,
          x2: x,
          y2: v,
          stroke: "#59d9cd",
          "stroke-width": 3,
        });
      draw("circle", {
        cx: x,
        cy: v,
        r: visible.length > 60 ? 2 : 5,
        fill: r.ms > limit ? "#ffb565" : "#61eee1",
      });
      prev = { x, y: v, minute: r.minute };
    } else {
      draw("text", { x: x - 5, y: 171 }, r.observed === "down" ? "×" : "?");
      prev = null;
    }
    if (!i || i === visible.length - 1)
      draw(
        "text",
        { x: i ? 655 : 20, y: 209, "text-anchor": i ? "end" : "start" },
        "T+" + r.minute,
      );
  });
  svg.setAttribute("aria-label", $("#sample").textContent + " · " + $("#counter").textContent);
}
function labUpdate(s) {
  if (lastRows === s.rows) return;
  lastRows = s.rows;
  historyRows = s.rows;
  const select = $("#trace");
  if (!select.querySelector("[value=journal]"))
    select.add(new Option("Journal readings", "journal"));
  select.querySelector("[value=journal]").disabled = !s.rows.length;
  if (!s.rows.length && select.value === "journal") select.value = "delay";
  if (s.rows.length) select.value = "journal";
  select.onchange = () => {
    const d = $("#device");
    d.disabled = select.value !== "journal";
    d.replaceChildren(
      ...(d.disabled ? ["Lab edge"] : [...s.devices.keys()]).map((k) => new Option(k, k)),
    );
    startTrace();
  };
  select.onchange();
}
$("#device").onchange = startTrace;
for (const k of ["limit", "streak"]) $("#" + k).oninput = paint;
$("#cursor").oninput = () => {
  stopPlay();
  paint();
};
$("#restart").onclick = startTrace;
function step() {
  const c = $("#cursor");
  c.value = Math.min(+c.value + 1, series.length);
  paint();
  if (+c.value === series.length) stopPlay();
}
$("#step").onclick = () => {
  stopPlay();
  step();
};
$("#play").onclick = () => {
  if (timer) {
    stopPlay();
    paint();
    return;
  }
  if (+$("#cursor").value >= series.length) return;
  timer = setInterval(step, +$("#speed").value);
  $("#play").textContent = "Pause";
  paint();
};
$("#brief").onclick = () => {
  if (brief) saveFile("shift.txt", brief + "\nSource · Latency Watch · Replay · " +
    snapshot.trace + " · " + new Date().toISOString());
};
$("#packet").onclick = () => {
  if (snapshot) saveFile("latency-brief.json", JSON.stringify({
    ...snapshot, exportedAt: new Date().toISOString(),
  }));
};
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { stopPlay(); paint(); }
});
labUpdate(current.state);
