import { notFound } from 'next/navigation';
import ProductSheet from '@/components/product/ProductSheet';
import { metaDescription, productJsonLd } from '@/lib/product-page';
import { getPublishedProduct } from '@/lib/public-products';

/**
 * Title, description and canonical address of the page, for search engines and social networks.
 */
export async function generateMetadata({ params }) {
  const { slug } = await params;
  const product = await getPublishedProduct(slug);
  if (!product) {
    return { title: 'Fiche introuvable' };
  }
  const title = `${product.name} – ${product.brand.name}`;
  const description = metaDescription(product);
  const path = `/croquettes/${product.slug}`;
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type: 'website', locale: 'fr_FR', title, description, url: path },
  };
}

/**
 * Product page (screen E3, US-05): `/croquettes/royal-canin-maxi-adult`. Rendered on the server for search
 * engines, with the structured data of the product; a draft or archived product answers 404.
 */
export default async function ProductPage({ params }) {
  const { slug } = await params;
  const product = await getPublishedProduct(slug);
  if (!product) {
    notFound();
  }
  const url = new URL(`/croquettes/${product.slug}`, process.env.SITE_URL ?? 'http://localhost:3000').href;
  // JSON text only: `<` is escaped so that no value can close the script element.
  const jsonLd = JSON.stringify(productJsonLd(product, url)).replace(/</g, '\\u003c');
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <ProductSheet product={product} />
    </>
  );
}
