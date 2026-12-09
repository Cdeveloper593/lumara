import ProductStage from "@/components/product-stage";
import collection from "@/data/collection.json";

/**
 * The mobile page, served separately from the desktop page: phone user
 * agents hitting / are rewritten here by middleware. Phones get the
 * stacked list layout with flavour-to-flavour snap scrolling instead of
 * the desktop scroll-scrubbed stage.
 */
export default function MobileHome() {
  return (
    <>
      <a className="skip-link" href="#flavour-index">Skip to flavour index</a>
      <main>
        <h1 className="sr-only">LUMARA — Sparkling Botanical Soda</h1>
        <ProductStage serving="mobile" />
      </main>
      <footer className="footer grid gap-7 md:grid-cols-[1fr_auto] md:items-center md:gap-12" id="flavour-index" tabIndex={-1}>
        <div>
          <p className="footer-brand flex items-center"><span className="sun-mark" aria-hidden="true" /> LUMARA</p>
          <p className="tagline">Botanical sparkle, <em>bottled light.</em></p>
          <p className="demo-credit">Demo site — invented brand, demo data</p>
        </div>
        <nav aria-label="Flavour index">
          <h2 className="index-label">Flavour index</h2>
          <ol className="footer-index grid grid-cols-2 gap-x-5 sm:gap-x-9">
            {collection.products.map((product, index) => (
              <li key={product.slug}><a href={`#${product.slug}`}>
                <span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>{product.name}
              </a></li>
            ))}
          </ol>
        </nav>
      </footer>
    </>
  );
}
