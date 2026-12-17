(() => {
  const page =
    location.pathname === "/app"
      ? "dashboard"
      : location.pathname.startsWith("/connect/")
        ? "connect"
        : "home";
  const send = (name) => {
    try {
      navigator.sendBeacon("/signals", name);
    } catch {}
  };
  window.postperchSignal = send;
  const fault = (line) =>
    send(
      "browser_" +
        page +
        ":" +
        (Number.isInteger(line) && line > 0 && line < 10000 ? line : 0),
    );
  addEventListener("error", (e) =>
    fault(e.filename === location.href ? e.lineno : 0),
  );
  addEventListener("unhandledrejection", () => fault(0));
  if (page === "dashboard") send("dashboard_viewed");
  else if (page === "home") send("landing_viewed");
  addEventListener("click", (e) => {
    const target = e.target.closest?.("a,button");
    if (target?.id === "google") send("google_signin_started");
    if (target?.getAttribute("href") === "/?start=month")
      send("monthly_plan_selected");
    if (target?.getAttribute("href") === "/?start=year")
      send("annual_plan_selected");
  });
})();
