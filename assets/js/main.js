(function () {
  "use strict";
  var root = document.documentElement;
  var dict = window.I18N || {};
  var RTL = { ku: true, ar: true };
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* ---------- Language ---------- */
  function pickLang() {
    var q = new URLSearchParams(location.search).get("lang");
    if (q && dict[q]) return q;
    try { var s = localStorage.getItem("lang"); if (s && dict[s]) return s; } catch (e) {}
    return "en";
  }
  function setLang(lang, animate) {
    var t = dict[lang] || dict.en;
    root.lang = lang === "ku" ? "ku" : lang;
    root.dir = RTL[lang] ? "rtl" : "ltr";
    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      var k = el.getAttribute("data-i18n");
      if (t[k] != null) el.textContent = t[k];
    });
    if (t["meta.title"]) document.title = t["meta.title"];
    document.querySelectorAll(".lang button").forEach(function (b) {
      var on = b.getAttribute("data-lang") === lang;
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    try { localStorage.setItem("lang", lang); } catch (e) {}
    if (animate && !reduced) {
      root.classList.remove("lang-fade"); void root.offsetWidth; root.classList.add("lang-fade");
    }
    window.dispatchEvent(new CustomEvent("langchange", { detail: { lang: lang, rtl: !!RTL[lang] } }));
  }
  document.querySelectorAll(".lang button").forEach(function (b) {
    b.addEventListener("click", function () { setLang(b.getAttribute("data-lang"), true); });
  });
  setLang(pickLang(), false);

  /* ---------- Contact email (optional) ---------- */
  var cfg = window.SITE_CONFIG || {};
  var emailBtn = document.getElementById("emailBtn");
  if (cfg.email && emailBtn) { emailBtn.href = "mailto:" + cfg.email; emailBtn.hidden = false; }

  /* ---------- Nav ---------- */
  var nav = document.querySelector(".nav");
  var menuBtn = document.querySelector(".menu-btn");
  var links = document.querySelector(".nav-links");
  menuBtn.addEventListener("click", function () {
    var open = links.classList.toggle("open");
    menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
  });
  links.querySelectorAll("a").forEach(function (a) {
    a.addEventListener("click", function () { links.classList.remove("open"); menuBtn.setAttribute("aria-expanded", "false"); });
  });
  function onScroll() { nav.classList.toggle("scrolled", window.scrollY > 30); }
  window.addEventListener("scroll", onScroll, { passive: true }); onScroll();

  // Active section highlight
  var sections = ["about", "services", "work", "experience", "contact"].map(function (id) { return document.getElementById(id); });
  if ("IntersectionObserver" in window) {
    var secObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          links.querySelectorAll("a").forEach(function (a) { a.classList.toggle("active", a.getAttribute("href") === "#" + e.target.id); });
        }
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    sections.forEach(function (s) { if (s) secObs.observe(s); });
  }

  /* ---------- Reveal on scroll ---------- */
  var reveals = document.querySelectorAll(".reveal");
  if (reduced || !("IntersectionObserver" in window)) {
    reveals.forEach(function (el) { el.classList.add("in"); });
  } else {
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("in"); obs.unobserve(e.target); }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    reveals.forEach(function (el, i) {
      el.style.transitionDelay = (el.closest(".hero") ? i * 90 : 0) + "ms";
      obs.observe(el);
    });
  }

  /* ---------- Counters ---------- */
  function fmt(n) { return n.toLocaleString("en-US"); }
  function runCounter(el) {
    var target = +el.getAttribute("data-count"), suffix = el.getAttribute("data-suffix") || "";
    if (reduced) { el.textContent = fmt(target) + suffix; return; }
    var start = null, dur = 1600;
    function step(ts) {
      if (!start) start = ts;
      var p = Math.min((ts - start) / dur, 1), eased = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(Math.round(target * eased)) + suffix;
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  var counters = document.querySelectorAll("[data-count]");
  if ("IntersectionObserver" in window) {
    var cObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { runCounter(e.target); cObs.unobserve(e.target); } });
    }, { threshold: 0.5 });
    counters.forEach(function (c) { cObs.observe(c); });
  } else { counters.forEach(runCounter); }

  /* ---------- 3D tilt + magnetic buttons + cursor glow ---------- */
  if (finePointer && !reduced) {
    document.querySelectorAll(".tilt").forEach(function (card) {
      var raf = 0;
      card.addEventListener("pointermove", function (e) {
        var r = card.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(function () {
          card.style.transform = "perspective(1000px) rotateX(" + (-y * 7).toFixed(2) + "deg) rotateY(" + (x * 9).toFixed(2) + "deg) translateZ(0)";
        });
      });
      card.addEventListener("pointerleave", function () {
        cancelAnimationFrame(raf);
        card.style.transition = "transform .6s cubic-bezier(.2,.8,.2,1), border-color .3s, box-shadow .3s";
        card.style.transform = "";
        setTimeout(function () { card.style.transition = ""; }, 600);
      });
    });
    document.querySelectorAll(".magnetic").forEach(function (b) {
      b.addEventListener("pointermove", function (e) {
        var r = b.getBoundingClientRect();
        b.style.transform = "translate(" + ((e.clientX - r.left - r.width / 2) * 0.18) + "px," + ((e.clientY - r.top - r.height / 2) * 0.28) + "px)";
      });
      b.addEventListener("pointerleave", function () { b.style.transform = ""; });
    });
    var glow = document.querySelector(".cursor-glow");
    window.addEventListener("pointermove", function (e) {
      glow.style.left = e.clientX + "px"; glow.style.top = e.clientY + "px";
    }, { passive: true });
  }
})();

/* If the 3D scene can't start (old browser, no WebGL), show the soft gradient background instead. */
setTimeout(function () { if (!window.__sceneOK) document.documentElement.classList.add("no-webgl"); }, 3500);
