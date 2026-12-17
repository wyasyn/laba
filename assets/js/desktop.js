// Laba for desktop page: name the visitor's system on the download buttons and open its
// tab, and switch the platform tabs (arrow keys move between them, as in a tab list).
(function () {
  var platform = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || "";
  var ua = navigator.userAgent;
  var os = /win/i.test(platform) || /Windows/.test(ua) ? "windows"
    : /mac/i.test(platform) || /Mac OS X/.test(ua) ? "mac"
    : /linux/i.test(platform) || /Linux/.test(ua) ? (/Android/.test(ua) ? null : "linux")
    : null;
  var names = { windows: "Windows", mac: "macOS", linux: "Linux" };

  if (os) {
    document.querySelectorAll("[data-download-label]").forEach(function (el) {
      el.textContent = "Download for " + names[os];
    });
  }

  var tabs = Array.prototype.slice.call(document.querySelectorAll(".d-tabs [role='tab']"));
  function select(tab, focus) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute("aria-selected", on ? "true" : "false");
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
    });
    if (focus) tab.focus();
  }
  tabs.forEach(function (tab, i) {
    tab.addEventListener("click", function () { select(tab, false); });
    tab.addEventListener("keydown", function (e) {
      var next = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : null;
      if (next === null) return;
      e.preventDefault();
      select(tabs[(next + tabs.length) % tabs.length], true);
    });
  });
  var mine = tabs.filter(function (t) { return t.dataset.os === os; })[0];
  if (mine) select(mine, false);
})();
