const destination = new URL(document.currentScript.dataset.route, location.origin);
destination.search = location.search;
destination.hash = location.hash;
if (destination.pathname === "/about/" && /^\/contact(?:\.html|\/)$/.test(location.pathname)) {
  if (location.hash === "#gap-report") destination.searchParams.set("interest", "gap-report");
  destination.hash = "#contact";
}
location.replace(destination.href);
