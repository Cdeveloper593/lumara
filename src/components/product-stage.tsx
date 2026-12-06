"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type MouseEvent as ReactMouseEvent } from "react";
import collection from "@/data/collection.json";
import { attachTimeline } from "@/lib/timeline";

const CanModel = dynamic(() => import("./can-model").catch((error: unknown) => {
  console.error("[LUMARA] Cannot load the 3D viewer. Keeping the PNG posters.", error);
  return { default: () => null };
}), { ssr: false });
const MODELS = new Set(["crimson", "yuzu", "emerald", "violet", "golden", "azure"]);
const { products } = collection;
const demoMessage = "Demo only";
const motionQuery = "(prefers-reduced-motion: reduce)";
const allowsMotion = () => !window.matchMedia(motionQuery).matches;
const serverAllowsMotion = () => false;
type Product = (typeof products)[number];

function subscribeToMotion(changed: () => void) {
  const preference = window.matchMedia(motionQuery);
  preference.addEventListener("change", changed);
  return () => preference.removeEventListener("change", changed);
}

function attachFlavourFocus(track: HTMLElement) {
  let frame = 0;
  function onLink(event: MouseEvent) {
    if (event.detail !== 0 || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const link = event.target instanceof Element && event.target.closest<HTMLAnchorElement>('a[href^="#"]');
    if (!link) return;
    const heading = document.getElementById(`name-${link.hash.slice(1)}`);
    if (!heading || !track.contains(heading)) return;
    const focus = () => {
      if (location.hash === link.hash) heading.focus({ preventScroll: true });
    };
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      if (heading.closest("[inert]")) frame = requestAnimationFrame(focus);
      else focus();
    });
  }
  document.addEventListener("click", onLink);
  return () => {
    cancelAnimationFrame(frame);
    document.removeEventListener("click", onLink);
  };
}

function reportMissing(image: HTMLImageElement) {
  if (image.dataset.failed) return;
  image.dataset.failed = "true";
  console.error(`[LUMARA] Cannot load ${image.getAttribute("src")}. Check the PNG in public/renders.`);
}

function checkImage(image: HTMLImageElement | null) {
  if (image?.complete && !image.naturalWidth) reportMissing(image);
}

function StageChrome() {
  return (
    <div className="chrome">
      <header className="masthead flex items-center justify-between">
        <a href={`#${products[0].slug}`} className="wordmark inline-flex items-center" aria-label="LUMARA, first flavour">
          <span className="sun-mark" aria-hidden="true" />LUMARA
        </a>
      </header>
      <div className="colophon flex items-end justify-between">
        <div className="press-strip ml-auto text-right">
          <p>© LUMARA — DEMO</p>
        </div>
      </div>
    </div>
  );
}

function ProductPanel({ product, index, modelsEnabled, onAdd }: {
  product: Product; index: number; modelsEnabled: boolean; onAdd: (event: ReactMouseEvent<HTMLButtonElement>) => void;
}) {
  const first = index === 0;
  const [firstWord, secondWord] = product.name.split(" ");
  const palette = { "--deep": product.deep, "--base": product.base, "--accent": product.accent } as CSSProperties;
  return (
    <article data-panel data-flavour={product.slug} className="product-panel" style={palette} aria-labelledby={`name-${product.slug}`}>
      <div className="word-slot" aria-hidden="true"><span data-word>{firstWord.toUpperCase()}</span></div>
      <div className="can-slot" role="img" aria-label={`A can of ${product.name} surrounded by ${product.props}.`}>
        <div data-can className="can-visual">
          <img data-poster ref={checkImage} src={`/renders/can-${product.slug}.png`} alt="" width={1000} height={1400}
            fetchPriority={first ? "high" : "low"} loading={first || modelsEnabled ? "eager" : "lazy"} decoding="async" draggable={false}
            onError={(event) => reportMissing(event.currentTarget)} onLoad={(event) => { delete event.currentTarget.dataset.failed; }} />
          {modelsEnabled && MODELS.has(product.slug) && <CanModel slug={product.slug} index={index} />}
        </div>
      </div>
      <div className="copy-slot copy-slot-left">
        <div data-copy data-side="left">
          <h2 className="flavour-title" id={`name-${product.slug}`} aria-label={product.name} tabIndex={-1}>
            <span data-line>{firstWord}</span>{" "}<em data-line>{secondWord}</em>
          </h2>
        </div>
      </div>
      <div className="copy-slot copy-slot-right">
        <div data-copy data-side="right">
          <p data-line className="description">{product.description}</p>
          <div data-line className="purchase flex items-center">
            <button type="button" className="case-button inline-flex items-center justify-between" aria-label={`Add to case: ${product.name}`} onClick={onAdd}>
              Add to case <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M8 2v12M2 8h12" stroke="currentColor" strokeWidth="1.3" /></svg>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

export default function ProductStage() {
  const track = useRef<HTMLElement>(null);
  const timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [toast, setToast] = useState({ open: false, instant: false, announcement: 0 });
  const modelsEnabled = useSyncExternalStore(subscribeToMotion, allowsMotion, serverAllowsMotion);

  useEffect(() => {
    if (!track.current) return;
    const detachTimeline = attachTimeline(track.current);
    const detachFocus = attachFlavourFocus(track.current);
    return () => { detachFocus(); detachTimeline(); };
  }, []);
  useEffect(() => () => clearTimeout(timeout.current), []);

  function showDemo(event: ReactMouseEvent<HTMLButtonElement>) {
    const instant = event.detail === 0;
    clearTimeout(timeout.current);
    setToast(previous => ({ open: true, instant, announcement: previous.announcement + 1 }));
    timeout.current = setTimeout(() => setToast(previous => ({ ...previous, open: false })), 2200);
  }

  return (
    <>
      <section ref={track} className="collection" aria-label="Botanical soda collection" style={{ "--count": products.length } as CSSProperties}>
        {products.map(({ slug }, index) => (
          <span key={slug} id={slug} data-marker aria-hidden="true" style={{ top: `${100 * index / products.length}%` }} />
        ))}
        <div className="stage" data-stage>
          <div className="colour-field" data-field aria-hidden="true">
            <div className="colour-layer" data-field-layer />
            <div className="colour-layer" data-field-layer />
          </div>
          <div className="edge-strip edge-strip-top" data-edge-strip aria-hidden="true" />
          <div className="edge-strip edge-strip-bottom" data-edge-strip aria-hidden="true" />
          <StageChrome />
          {products.map((product, index) => <ProductPanel key={product.slug} product={product} index={index} modelsEnabled={modelsEnabled} onAdd={showDemo} />)}
        </div>
      </section>
      <div aria-hidden="true" className="demo-toast" data-open={toast.open || undefined} data-instant={toast.instant || undefined}>{demoMessage}</div>
      <div role="status" aria-atomic="true" className="sr-only">
        {toast.open && <span key={toast.announcement}>{demoMessage}</span>}
      </div>
    </>
  );
}
