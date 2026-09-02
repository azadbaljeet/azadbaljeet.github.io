// Mobile nav toggle
const navToggle = document.getElementById("navToggle");
const navMobile = document.getElementById("navMobile");

if (navToggle && navMobile) {
  navToggle.addEventListener("click", () => {
    const isOpen = navMobile.classList.toggle("open");
    navToggle.setAttribute("aria-expanded", String(isOpen));
    navToggle.classList.toggle("active", isOpen);
  });

  navMobile.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      navMobile.classList.remove("open");
      navToggle.setAttribute("aria-expanded", "false");
      navToggle.classList.remove("active");
    });
  });
}

// Header shadow on scroll
const header = document.getElementById("siteHeader");
window.addEventListener("scroll", () => {
  if (header) {
    header.style.boxShadow = window.scrollY > 8 ? "0 4px 16px rgba(20,24,28,0.06)" : "none";
  }
});

// Respect users who'd rather not see motion
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

if (!prefersReducedMotion) {
  // Left-to-right, line-by-line text reveal (a "wipe" per visual line, lines cascading in turn).
  // Elements with nested tags (links, bold, accent spans) get one wipe for the whole block so we
  // never tear apart their markup; plain-text elements get split into their actual wrapped lines.
  const wipeSelector = [
    ".section-eyebrow",
    ".section-title",
    ".section-note",
    ".about-text > p",
    ".fact-value",
    ".timeline-content h3",
    ".timeline-org",
    ".timeline-list li",
    ".project-card h3",
    ".project-card > p",
    ".contact-item a",
  ].join(", ");

  const wipeObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("in-view");
          wipeObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.35 }
  );

  // Each "line" is an unclipped outer <span class="wipe"> (this is what we observe — it must
  // keep normal, unclipped geometry or the browser reports it as having zero intersection and
  // it can never be detected scrolling into view) wrapping a clipped inner <span class="wipe-inner">
  // (this is what actually animates open).
  function makeWipeUnit(html, delayMs) {
    const outer = document.createElement("span");
    outer.className = "wipe";
    const inner = document.createElement("span");
    inner.className = "wipe-inner";
    inner.style.transitionDelay = `${delayMs}ms`;
    inner.innerHTML = html;
    outer.appendChild(inner);
    return outer;
  }

  document.querySelectorAll(wipeSelector).forEach((el) => {
    const hasElementChildren = Array.from(el.childNodes).some((n) => n.nodeType === 1);
    const wordCount = el.textContent.trim().split(/\s+/).filter(Boolean).length;

    if (hasElementChildren || wordCount < 2) {
      // Whole-element wipe — keeps any nested <a>/<strong> intact.
      const unit = makeWipeUnit(el.innerHTML, 0);
      el.innerHTML = "";
      el.appendChild(unit);
      wipeObserver.observe(unit);
      return;
    }

    // Line-by-line wipe: temporarily wrap each word to measure where real line breaks fall.
    const words = el.textContent.trim().split(/\s+/);
    const wordSpans = words.map((w) => {
      const s = document.createElement("span");
      s.textContent = w;
      s.style.display = "inline-block";
      return s;
    });
    el.textContent = "";
    wordSpans.forEach((s, i) => {
      el.appendChild(s);
      if (i < wordSpans.length - 1) el.appendChild(document.createTextNode(" "));
    });

    const lines = [];
    let currentTop = null;
    wordSpans.forEach((s) => {
      const top = s.offsetTop;
      if (currentTop === null || Math.abs(top - currentTop) < 2) {
        if (!lines.length || currentTop === null) lines.push([]);
        lines[lines.length - 1].push(s.textContent);
      } else {
        lines.push([s.textContent]);
      }
      currentTop = top;
    });

    el.textContent = "";
    lines.forEach((lineWords, idx) => {
      const unit = makeWipeUnit(lineWords.join(" "), idx * 110);
      unit.classList.add("wipe-line");
      el.appendChild(unit);
      if (idx < lines.length - 1) el.appendChild(document.createElement("br"));
      wipeObserver.observe(unit);
    });
  });

  // Cards / list items cascade in one after another instead of popping in as one block
  const staggerGroups = document.querySelectorAll(
    ".about-facts, .about-text, .timeline, .skills-grid, .skill-categories, .projects-grid, .contact-grid"
  );
  const staggerItems = [];
  staggerGroups.forEach((group) => {
    Array.from(group.children).forEach((item, i) => {
      item.classList.add("reveal-item");
      item.style.transitionDelay = `${Math.min(i * 90, 450)}ms`;
      staggerItems.push(item);
    });
  });

  const itemObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("in-view");
          itemObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.15 }
  );
  staggerItems.forEach((el) => itemObserver.observe(el));
}

// Animate skill bars once visible
const skillFills = document.querySelectorAll(".skill-fill");
if (prefersReducedMotion) {
  skillFills.forEach((el) => el.classList.add("filled"));
} else {
  const skillObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("filled");
          skillObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.4 }
  );
  skillFills.forEach((el) => skillObserver.observe(el));
}

// Footer year
const yearEl = document.getElementById("year");
if (yearEl) yearEl.textContent = new Date().getFullYear();

// Animated "spider net" — a thin, moving line network across the whole hero section.
(function initHeroNet() {
  const canvas = document.getElementById("heroNet");
  const heroEl = document.querySelector(".hero");
  if (!canvas || !canvas.getContext || !heroEl) return;
  const ctx = canvas.getContext("2d");

  // Read from .hero specifically (not :root) — the hero scopes --accent to its own gold tone.
  const accent = getComputedStyle(heroEl).getPropertyValue("--accent").trim() || "#93731d";
  const LINK_DISTANCE = 110;
  const SPEED = 0.4;
  const AREA_PER_POINT = 11000; // lower = denser net
  const MIN_POINTS = 40;
  const MAX_POINTS = 160;

  let width = 0;
  let height = 0;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let points = [];
  let rafId = null;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    width = rect.width;
    height = rect.height;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function makePoints() {
    const count = Math.max(MIN_POINTS, Math.min(MAX_POINTS, Math.round((width * height) / AREA_PER_POINT)));
    points = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * SPEED,
      vy: (Math.random() - 0.5) * SPEED,
    }));
  }

  function step() {
    ctx.clearRect(0, 0, width, height);

    points.forEach((p) => {
      p.x += p.vx;
      p.y += p.vy;
      if (p.x < 0 || p.x > width) p.vx *= -1;
      if (p.y < 0 || p.y > height) p.vy *= -1;
      p.x = Math.max(0, Math.min(width, p.x));
      p.y = Math.max(0, Math.min(height, p.y));
    });

    for (let i = 0; i < points.length; i++) {
      for (let j = i + 1; j < points.length; j++) {
        const a = points[i];
        const b = points[j];
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < LINK_DISTANCE) {
          ctx.strokeStyle = accent;
          ctx.globalAlpha = (1 - dist / LINK_DISTANCE) * 0.5;
          ctx.lineWidth = 0.6;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
    }

    ctx.globalAlpha = 0.55;
    ctx.fillStyle = accent;
    points.forEach((p) => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 1.4, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    rafId = requestAnimationFrame(step);
  }

  resize();
  makePoints();

  if (prefersReducedMotion) {
    // Draw a single static frame — no continuous motion for users who asked for less of it.
    step();
    cancelAnimationFrame(rafId);
  } else {
    step();
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        cancelAnimationFrame(rafId);
      } else {
        step();
      }
    });
  }

  let resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      resize();
      makePoints();
    }, 200);
  });
})();
