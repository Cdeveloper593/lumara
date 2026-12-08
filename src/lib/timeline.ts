import collection from "@/data/collection.json";

const { products } = collection;
const CHROME_COLOUR = "#ffffff"; // white frame tint (user switched from neutral dark 2026-12-08): hosts that sample theme colour once at load keep white; per-flavour updates still publish on segment change for hosts that follow live
const last = products.length - 1;
const lineOffsets = [0, 0.025, 0.055, 0.095, 0.12, 0.14];
const clamp = (value: number) => Math.max(0, Math.min(1, value));
const range = (value: number, start: number, end: number) => clamp((value - start) / (end - start));
const smooth = (value: number) => value * value * (3 - 2 * value);
const easeOutBack = (value: number) => 1 + 2.70158 * (value - 1) ** 3 + 1.70158 * (value - 1) ** 2;
const translate = (dx: number, dy: number) => `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0)`;

function getLayer(panel: HTMLElement) {
  return {
    panel,
    shown: false,
    word: panel.querySelector<HTMLElement>("[data-word]")!,
    can: panel.querySelector<HTMLElement>("[data-can]")!,
    copyLeft: panel.querySelector<HTMLElement>('[data-copy][data-side="left"]')!,
    copyRight: panel.querySelector<HTMLElement>('[data-copy][data-side="right"]')!,
    lines: Array.from(panel.querySelectorAll<HTMLElement>("[data-line]")),
  };
}

function paintLayer(layer: ReturnType<typeof getLayer>, incoming: boolean, phase: number, width: number, height: number) {
  const blend = smooth(phase);
  const drift = incoming ? 1 - blend : -blend;
  const dx = drift * Math.min(40, width * 0.035);
  const dy = drift * Math.min(40, height * 0.045);
  layer.word.style.transform = translate(dx * 0.4, dy * 0.4);
  layer.word.style.opacity = String(0.075 * (incoming ? blend : 1 - blend));

  const settle = incoming ? 1 - blend : blend;
  const reach = Math.min(56, width * 0.05);
  layer.copyLeft.style.transform = translate(-settle * reach, dy * 1.15);
  layer.copyRight.style.transform = translate(settle * reach, dy * 1.15);

  const entry = range(phase, 0.22, 1);
  const travel = incoming ? 1 - easeOutBack(entry) : -blend;
  const slideX = travel * Math.min(86, width * 0.08);
  const slideY = travel * Math.min(incoming ? 200 : 92, height * (incoming ? 0.25 : 0.12));
  const scale = 1 - (incoming ? 0.045 * travel : 0.08 * blend);
  layer.can.style.transform = `${translate(dx + slideX, dy + slideY)} rotate(${(8 * travel).toFixed(3)}deg) scale(${scale.toFixed(4)})`;
  layer.can.style.opacity = String(incoming ? smooth(range(phase, 0.28, 0.78)) : 1 - smooth(range(phase, 0.09, 0.74)));

  layer.lines.forEach((line, index) => {
    const offset = lineOffsets[Math.min(index, lineOffsets.length - 1)];
    const visible = incoming
      ? smooth(range(phase, 0.39 + offset, 0.84 + offset))
      : 1 - smooth(range(phase, 0.015 + offset, 0.42 + offset));
    line.style.opacity = String(visible);
    line.style.transform = translate(0, (incoming ? 18 : -12) * (1 - visible));
  });
}

export function attachTimeline(track: HTMLElement) {
  const stage = track.querySelector<HTMLElement>("[data-stage]")!;
  const field = track.querySelector<HTMLElement>("[data-field]")!;
  const fieldLayers = Array.from(field.querySelectorAll<HTMLElement>("[data-field-layer]"));
  const fieldProducts = [-1, -1];
  const markers = Array.from(track.querySelectorAll<HTMLElement>("[data-marker]"));
  const layers = Array.from(track.querySelectorAll<HTMLElement>("[data-panel]"), getLayer);
  const edgeStrips = Array.from(track.querySelectorAll<HTMLElement>("[data-edge-strip]"));
  const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
  let baseField = -1;
  let active = -1;
  let chromeArmed = false; // first activation must NOT republish a flavour colour: hosts that sample chrome after hydration would override the white load tint with the landing flavour (diagnosed 2026-12-08)
  let lastFragmentSegment = -1;
  let previous = NaN;
  let request = 0;
  let needsMeasure = true;
  let top = 0;
  let distance = 1;
  let width = 0;
  let height = 0;
  let stops: number[] = [];

  function assignFieldProduct(layerIndex: number, productIndex: number) {
    if (fieldProducts[layerIndex] === productIndex) return;
    const { style } = fieldLayers[layerIndex];
    const { deep, base } = products[productIndex];
    style.setProperty("--deep", deep);
    style.setProperty("--base", base);
    fieldProducts[layerIndex] = productIndex;
  }

  function replaceThemeMeta(colour: string) {
    const next = document.createElement("meta");
    next.name = "theme-color";
    next.content = colour;
    const current = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (current) current.replaceWith(next);
    else document.head.appendChild(next);
  }

  function syncFragment(slug: string) {
    try {
      history.replaceState(null, "", `#${slug}`);
    } catch {
      // Sandboxed frames can reject replaceState; the tint probe is best-effort.
    }
  }

  function syncSegmentExtras(index: number) {
    document.title = `LUMARA — ${products[index].name}`;
    for (const strip of edgeStrips) strip.style.backgroundColor = products[index].deep;
  }

  function publishChrome() {
    let themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!themeMeta) {
      themeMeta = document.createElement("meta");
      themeMeta.name = "theme-color";
      document.head.appendChild(themeMeta);
    }
    themeMeta.content = CHROME_COLOUR;
    document.documentElement.style.backgroundColor = CHROME_COLOUR;
    document.body.style.backgroundColor = CHROME_COLOUR;
  }

  function measure() {
    top = track.getBoundingClientRect().top + window.scrollY;
    width = stage.clientWidth;
    height = stage.clientHeight;
    distance = Math.max(1, track.offsetHeight - height);
    stops = layers.map(({ panel }) => panel.offsetTop);
    markers.forEach((marker, index) => {
      marker.style.top = preference.matches ? `${stops[index]}px` : `${(index / products.length) * 100}%`;
    });
    needsMeasure = false;
    previous = NaN;
  }

  function paint() {
    request = 0;
    if (needsMeasure) measure();
    const offset = window.scrollY - top;
    let position = clamp(offset / distance) * last;
    if (preference.matches) {
      let chapter = last;
      while (chapter > 0 && stops[chapter] > offset) chapter--;
      position = chapter === last ? last : chapter + range(offset, stops[chapter], stops[chapter + 1]);
    }
    if (previous === position) return;
    previous = position;

    const selected = Math.round(position);
    if (selected !== active) {
      active = selected;
      if (chromeArmed) {
        replaceThemeMeta(products[active].deep);
        document.documentElement.style.backgroundColor = products[active].deep;
        document.body.style.backgroundColor = products[active].deep;
      } else {
        chromeArmed = true;
      }
      syncSegmentExtras(active);
      if (lastFragmentSegment !== -1 && lastFragmentSegment !== active) syncFragment(products[active].slug);
      lastFragmentSegment = active;
      layers.forEach(({ panel }, index) => {
        panel.toggleAttribute("data-active", index === active);
        panel.inert = !preference.matches && index !== active;
      });
    }
    if (preference.matches) return;

    const left = Math.floor(position);
    const right = Math.min(left + 1, last);
    const local = position - left;
    const phase = range(local, 0.14, 0.86);
    const base = fieldProducts[baseField] === left ? baseField : Math.max(0, fieldProducts.indexOf(left));
    const front = 1 - base;
    assignFieldProduct(base, left);
    assignFieldProduct(front, right);
    if (base !== baseField) {
      fieldLayers[base].style.opacity = "1";
      fieldLayers[base].style.zIndex = "0";
      fieldLayers[front].style.zIndex = "1";
      baseField = base;
    }
    fieldLayers[front].style.opacity = String(local);
    layers.forEach((layer, index) => {
      const outgoing = index === left && phase < 1;
      const incoming = index === right && phase > 0;
      const shown = outgoing || incoming;
      if (shown !== layer.shown) {
        layer.panel.toggleAttribute("data-visible", shown);
        layer.shown = shown;
      }
      if (shown) paintLayer(layer, incoming, phase, width, height);
    });
  }

  function schedule() {
    if (!request) request = window.requestAnimationFrame(paint);
  }

  function resize() {
    needsMeasure = true;
    schedule();
  }

  function resetLayers() {
    fieldLayers.forEach((layer, index) => {
      for (const property of ["opacity", "z-index", "--deep", "--base"]) layer.style.removeProperty(property);
      fieldProducts[index] = -1;
    });
    baseField = -1;
    layers.forEach((layer) => {
      const { panel, word, can, copyLeft, copyRight, lines } = layer;
      panel.inert = false;
      panel.removeAttribute("data-visible");
      layer.shown = false;
      panel.removeAttribute("data-active");
      for (const element of [word, can, copyLeft, copyRight, ...lines]) {
        element.style.removeProperty("transform");
        element.style.removeProperty("opacity");
      }
    });
  }

  function setMode() {
    window.cancelAnimationFrame(request);
    resetLayers();
    track.dataset.mode = preference.matches ? "list" : "scrub";
    active = -1;
    needsMeasure = true;
    paint();
  }

  publishChrome();
  syncSegmentExtras(0);
  if (!window.location.hash) syncFragment(products[0].slug);
  setMode();
  const observer = new ResizeObserver(resize);
  observer.observe(track);
  observer.observe(stage);
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", resize);
  window.addEventListener("pageshow", resize);
  preference.addEventListener("change", setMode);

  return () => {
    window.cancelAnimationFrame(request);
    observer.disconnect();
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("resize", resize);
    window.removeEventListener("pageshow", resize);
    preference.removeEventListener("change", setMode);
    resetLayers();
    delete track.dataset.mode;
  };
}
