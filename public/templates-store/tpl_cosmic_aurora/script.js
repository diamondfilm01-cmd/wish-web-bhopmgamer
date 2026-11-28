(function () {
  "use strict";

  function initStarfield() {
    var container = document.getElementById("starfield");
    if (!container || container.children.length > 0) return;
    var count = 60;
    var frag = document.createDocumentFragment();
    for (var i = 0; i < count; i++) {
      var star = document.createElement("span");
      star.className = "cosmic-star";
      var size = (Math.random() * 2.5 + 1).toFixed(1);
      star.style.cssText =
        "position:absolute;border-radius:50%;background:#fff;pointer-events:none;" +
        "width:" + size + "px;height:" + size + "px;" +
        "left:" + (Math.random() * 100).toFixed(2) + "%;" +
        "top:" + (Math.random() * 100).toFixed(2) + "%;" +
        "opacity:" + (Math.random() * 0.7 + 0.25).toFixed(2) + ";";
      frag.appendChild(star);
    }
    container.appendChild(frag);
  }

  function initCountdown() {
    var sec = document.getElementById("sec_countdown");
    var dateInput = document.getElementById("event-date-val");
    if (!sec || !dateInput) return;
    var raw = String(dateInput.value || "").trim();
    if (!raw || raw.indexOf("{{") !== -1) return;
    var targetMs = Date.parse(raw.length === 10 ? raw + "T00:00:00" : raw);
    if (isNaN(targetMs) || targetMs <= Date.now()) return;

    sec.classList.remove("hidden");
    var dEl = document.getElementById("days");
    var hEl = document.getElementById("hours");
    var mEl = document.getElementById("minutes");
    var sEl = document.getElementById("seconds");

    function tick() {
      var diff = Math.max(0, targetMs - Date.now());
      var days = Math.floor(diff / 86400000);
      var hours = Math.floor((diff % 86400000) / 3600000);
      var mins = Math.floor((diff % 3600000) / 60000);
      var secs = Math.floor((diff % 60000) / 1000);
      if (dEl) dEl.textContent = String(days).padStart(2, "0");
      if (hEl) hEl.textContent = String(hours).padStart(2, "0");
      if (mEl) mEl.textContent = String(mins).padStart(2, "0");
      if (sEl) sEl.textContent = String(secs).padStart(2, "0");
    }
    tick();
    setInterval(tick, 1000);
  }

  function initFinale() {
    var btn = document.getElementById("finale-trigger");
    var box = document.getElementById("confetti-container");
    if (!btn || !box) return;
    btn.addEventListener("click", function () {
      box.innerHTML = "";
      var colors = ["#f472b6", "#a855f7", "#38bdf8", "#fbbf24", "#34d399"];
      var frag = document.createDocumentFragment();
      for (var i = 0; i < 36; i++) {
        var dot = document.createElement("span");
        dot.style.cssText =
          "display:inline-block;width:8px;height:8px;margin:3px;border-radius:9999px;" +
          "background:" + colors[i % colors.length] + ";";
        frag.appendChild(dot);
      }
      box.appendChild(frag);
      btn.textContent = "Surprise Revealed ✨";
    });
  }

  function boot() {
    initStarfield();
    initCountdown();
    initFinale();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
