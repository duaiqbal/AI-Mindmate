// In-page automated checks (task 4.2). `installObservers` runs before the app
// loads; `runChecks` runs once the page has settled. Failures fail the run;
// targets under 44px are warnings only (the design aims for 44, WCAG 2.2 needs 24).

export const CLS_LIMIT = 0.1;
export const MIN_TARGET = 24;
export const AIM_TARGET = 44;
export const MIN_TEXT_RATIO = 4.5;
export const MIN_LARGE_TEXT_RATIO = 3;

/** Start collecting layout shifts before any app code runs. */
export async function installObservers(page) {
  await page.addInitScript(() => {
    window.__cls = 0;
    try {
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          // Shifts right after user input are expected and do not count.
          if (!e.hadRecentInput) window.__cls += e.value;
        }
      }).observe({ type: "layout-shift", buffered: true });
    } catch {
      window.__cls = -1; // unsupported; reported as a failure below
    }
  });
}

/** Runs all page checks. Returns { failures: string[], warnings: string[], stats }. */
export async function runChecks(page, viewportWidth) {
  const found = await page.evaluate(
    ({ viewportWidth, minTarget, aimTarget, minText, minLarge }) => {
      const failures = [];
      const warnings = [];

      // ---- colour helpers (a canvas converts any CSS colour, including oklch, to sRGB bytes)
      const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
      ctx.canvas.width = ctx.canvas.height = 1;
      const toRgba = (css) => {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = "#000";
        ctx.fillStyle = css;
        ctx.fillRect(0, 0, 1, 1);
        const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
        // Premultiplied rounding at tiny alpha is harmless here; alpha 0 stays 0.
        return { r, g, b, a: a / 255 };
      };
      const over = (top, bottom) => {
        const a = top.a + bottom.a * (1 - top.a);
        if (a === 0) return { r: 0, g: 0, b: 0, a: 0 };
        const mix = (t, b2) => (t * top.a + b2 * bottom.a * (1 - top.a)) / a;
        return { r: mix(top.r, bottom.r), g: mix(top.g, bottom.g), b: mix(top.b, bottom.b), a };
      };
      const lum = ({ r, g, b }) => {
        const f = (v) => {
          const s = v / 255;
          return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        };
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
      };
      const ratio = (a, b) => {
        const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
        return (hi + 0.05) / (lo + 0.05);
      };
      const describe = (el) => {
        const id = el.id ? `#${el.id}` : "";
        const cls = typeof el.className === "string" && el.className ? `.${el.className.trim().split(/\s+/).slice(0, 2).join(".")}` : "";
        return `${el.tagName.toLowerCase()}${id}${cls}`;
      };

      /** Opaque background behind `el`: layers are composited from the nearest ancestor up. */
      const backgroundOf = (el) => {
        const layers = [];
        let hasImage = false;
        for (let n = el; n; n = n.parentElement) {
          const cs = getComputedStyle(n);
          if (cs.backgroundImage && cs.backgroundImage !== "none") hasImage = true;
          const c = toRgba(cs.backgroundColor);
          if (c.a > 0) layers.push(c);
          if (c.a >= 1) break;
        }
        // The page canvas is the final fallback (white unless the root paints one).
        let acc = { r: 255, g: 255, b: 255, a: 1 };
        for (let i = layers.length - 1; i >= 0; i--) acc = over(layers[i], acc);
        return { color: acc, hasImage };
      };
      const opacityOf = (el) => {
        let o = 1;
        for (let n = el; n; n = n.parentElement) o *= Number(getComputedStyle(n).opacity);
        return o;
      };

      const isHiddenFromUsers = (el) => {
        for (let n = el; n; n = n.parentElement) {
          const cs = getComputedStyle(n);
          if (cs.display === "none" || cs.visibility === "hidden") return true;
          if (n.getAttribute("aria-hidden") === "true") return true;
        }
        return false;
      };
      const isDisabled = (el) =>
        !!el.closest("[disabled], [aria-disabled=true], fieldset:disabled");

      // ---- 1. text contrast
      let textNodes = 0;
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const seen = new Set();
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (!node.nodeValue || !node.nodeValue.trim()) continue;
        const el = node.parentElement;
        if (!el) continue;
        if (["SCRIPT", "STYLE", "NOSCRIPT", "TITLE"].includes(el.tagName)) continue;
        if (isHiddenFromUsers(el) || isDisabled(el)) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        const rect = range.getBoundingClientRect();
        // Visually hidden (sr-only) text is clipped to about 1px.
        if (rect.width <= 1 || rect.height <= 1) continue;
        const cs = getComputedStyle(el);
        if (Number(cs.opacity) === 0) continue;
        textNodes++;
        const fg0 = toRgba(cs.color);
        const bg = backgroundOf(el);
        const o = opacityOf(el);
        const fg = over({ ...fg0, a: fg0.a * o }, bg.color);
        const size = parseFloat(cs.fontSize);
        const weight = Number(cs.fontWeight) || 400;
        const large = size >= 24 || (size >= 18.66 && weight >= 700);
        const need = large ? minLarge : minText;
        const r = ratio(fg, bg.color);
        if (r < need) {
          const key = `${describe(el)}|${r.toFixed(2)}`;
          if (seen.has(key)) continue;
          seen.add(key);
          failures.push(
            `contrast ${r.toFixed(2)}:1 < ${need}:1 ${describe(el)} "${node.nodeValue.trim().slice(0, 40)}"${bg.hasImage ? " (background image present)" : ""}`,
          );
        }
      }

      // ---- 2. target size
      const targetSel =
        "button, a[href], input:not([type=hidden]), select, textarea, summary, [role=button], [role=link], [role=radio], [role=tab], [role=switch], [role=checkbox]";
      const targets = [...document.querySelectorAll(targetSel)];
      let checkedTargets = 0;
      for (const el of targets) {
        if (isHiddenFromUsers(el)) continue;
        const rect = el.getBoundingClientRect();
        // Skip link and other sr-only helpers collapse to about 1px.
        if (rect.width <= 1 || rect.height <= 1) continue;
        // A visually hidden control inside a label (custom radios): the label is the target.
        if (el.matches("input") && getComputedStyle(el).opacity === "0") continue;
        // WCAG 2.5.8 inline exception: a link inside a sentence is exempt.
        if (el.matches("a[href]") && getComputedStyle(el).display === "inline") {
          const own = el.textContent ?? "";
          const around = (el.parentElement?.textContent ?? "").replace(own, "").trim();
          if (around.length > 0) continue;
        }
        checkedTargets++;
        const w = Math.round(rect.width * 10) / 10;
        const h = Math.round(rect.height * 10) / 10;
        const label = `${describe(el)} ${w}x${h} "${(el.getAttribute("aria-label") || el.textContent || el.id || "").trim().slice(0, 30)}"`;
        if (w < minTarget || h < minTarget) failures.push(`target below ${minTarget}px: ${label}`);
        else if (w < aimTarget || h < aimTarget) warnings.push(`target below ${aimTarget}px: ${label}`);
      }

      // ---- 3. horizontal overflow
      const scrollWidth = document.documentElement.scrollWidth;
      if (scrollWidth > viewportWidth) {
        failures.push(`horizontal overflow: scrollWidth ${scrollWidth} > viewport ${viewportWidth}`);
      }

      return { failures, warnings, stats: { textNodes, targets: checkedTargets, scrollWidth } };
    },
    {
      viewportWidth,
      minTarget: MIN_TARGET,
      aimTarget: AIM_TARGET,
      minText: MIN_TEXT_RATIO,
      minLarge: MIN_LARGE_TEXT_RATIO,
    },
  );

  // ---- 4. layout shift
  const cls = await page.evaluate(() => window.__cls ?? 0);
  found.stats.cls = Math.round(cls * 1000) / 1000;
  if (cls < 0) found.failures.push("layout-shift observer unsupported");
  else if (cls > CLS_LIMIT) found.failures.push(`layout shift ${cls.toFixed(3)} > ${CLS_LIMIT}`);

  return found;
}
