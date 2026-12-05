"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import collection from "@/data/collection.json";
import { attachTimeline } from "@/lib/timeline";

const CanModel = dynamic(() => import("./can-model"), { ssr: false });
const MODELS = new Set(["crimson", "yuzu", "emerald"]);
const { products, pricePerCan, fluidOunces } = collection;
const total = String(products.length).padStart(2, "0");
type Product = (typeof products)[number];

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
        <p className="counter flex items-baseline">
          <span className="sr-only">Flavour </span><span data-index>01</span>
          <span className="counter-slash" aria-hidden="true">/</span><span className="sr-only"> of </span><span>{total}</span>
        </p>
      </header>
      <nav className="dot-rail flex flex-col" aria-label="Choose a flavour">
        {products.map((product, index) => (
          <a key={product.slug} data-dot href={`#${product.slug}`} aria-label={product.name} aria-current={index === 0 ? "step" : undefined}>
            <span className="dot-label" aria-hidden="true">{product.name}</span>
            <span className="dot-ring" aria-hidden="true"><span /></span>
          </a>
        ))}
      </nav>
      <div className="colophon flex items-end justify-between">
        <a data-hint className="scroll-hint" href={`#${products[1].slug}`}>
          <svg viewBox="0 0 16 24" fill="none" aria-hidden="true"><path d="M8 2v19m-5.5-6 5.5 6 5.5-6" stroke="currentColor" strokeWidth="1.2" /></svg>
          <span>Scroll<span className="hidden sm:inline"> to explore</span></span>
        </a>
        <div className="press-strip ml-auto text-right">
          <p>© LUMARA — DEMO</p>
          <div className="press-names flex items-baseline justify-end">
            <b>FIZZ WEEKLY</b><span>·</span><b>SODA JOURNAL</b><span>·</span><b>THE DAILY POUR</b>
          </div>
        </div>
      </div>
    </div>
  );
}

function ProductPanel({ product, index, onAdd }: { product: Product; index: number; onAdd: () => void }) {
  const first = index === 0;
  const [firstWord, secondWord] = product.name.split(" ");
  const palette = { "--deep": product.deep, "--base": product.base, "--accent": product.accent } as CSSProperties;
  return (
    <article data-panel className="product-panel" style={palette} aria-labelledby={`name-${product.slug}`}>
      <div className="word-slot" aria-hidden="true"><span data-word>{firstWord.toUpperCase()}</span></div>
      <div className="can-slot" role="img" aria-label={`A can of ${product.name} surrounded by ${product.props}.`}>
        <div data-can className="can-visual">
          <img data-poster ref={checkImage} src={`/renders/can-${product.slug}.png`} alt="" width={1000} height={1400}
            fetchPriority={first ? "high" : "low"} decoding="async" draggable={false}
            onError={(event) => reportMissing(event.currentTarget)} onLoad={(event) => { delete event.currentTarget.dataset.failed; }} />
          {MODELS.has(product.slug) && <CanModel slug={product.slug} index={index} />}
        </div>
      </div>
      <div className="copy-slot copy-slot-left">
        <div data-copy data-side="left">
          <p data-line className="eyebrow">LUMARA — SPARKLING BOTANICAL SODA</p>
          <h2 className="flavour-title" id={`name-${product.slug}`} aria-label={product.name}>
            <span data-line>{firstWord}</span>{" "}<em data-line>{secondWord}</em>
          </h2>
        </div>
      </div>
      <div className="copy-slot copy-slot-right">
        <div data-copy data-side="right">
          <p data-line className="description">{product.description}</p>
          <ul data-line className="notes flex flex-wrap gap-1.5 md:gap-2" aria-label="Tasting notes">
            {product.notes.map((note) => <li key={note}>{note}</li>)}
          </ul>
          <div data-line className="purchase flex items-center">
            <div className="price">
              <p>${pricePerCan.toFixed(2)} <small>/ can</small></p>
              <span>{fluidOunces} fl oz</span>
            </div>
            <button type="button" className="case-button inline-flex items-center justify-between" onClick={onAdd}>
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
  const [toast, setToast] = useState(false);

  useEffect(() => {
    if (track.current) return attachTimeline(track.current);
  }, []);
  useEffect(() => () => clearTimeout(timeout.current), []);

  function showDemo() {
    clearTimeout(timeout.current);
    setToast(true);
    timeout.current = setTimeout(() => setToast(false), 2200);
  }

  return (
    <>
      <section ref={track} className="collection" aria-label="Botanical soda collection" style={{ "--count": products.length } as CSSProperties}>
        {products.map(({ slug }, index) => (
          <span key={slug} id={slug} data-marker aria-hidden="true" style={{ top: `${100 * index / products.length}%` }} />
        ))}
        <div className="stage" data-stage>
          <div className="colour-field" data-field aria-hidden="true" />
          <StageChrome />
          {products.map((product, index) => <ProductPanel key={product.slug} product={product} index={index} onAdd={showDemo} />)}
        </div>
      </section>
      <div role="status" aria-live="polite" aria-atomic="true" className="demo-toast" data-open={toast || undefined}>
        {toast ? "Demo only" : ""}
      </div>
    </>
  );
}
