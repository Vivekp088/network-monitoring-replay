(() => {
  traces.office = Array.from({ length: 120 }, (_, i) =>
    i === 42
      ? "unknown"
      : i === 74
        ? "down"
        : Math.round(52 + 18 * Math.sin(i) + (i % 30 > 22 ? 120 : 0)),
  );
  $("#trace").add(new Option("Branch office · two hours", "office"), 3);
  $("#speed").onchange = () => {
    if (timer) {
      clearInterval(timer);
      timer = setInterval(step, +$("#speed").value);
    }
  };
  $("#mark").onclick = () =>
    ($("#marked").textContent =
      "Page marked at T+" +
      series[+$("#cursor").value - 1].minute +
      " · " +
      $("#condition").textContent);
  for (const id of ["trace", "device"])
    $("#" + id).addEventListener(
      "change",
      () => ($("#marked").textContent = ""),
    );
  new MutationObserver(() => {
    const r = series[+$("#cursor").value - 1];
    $("#reading").textContent = r.observed === "up" ? r.ms + " ms" : r.observed;
  }).observe($("#sample"), { childList: true });
  paint();
})();
