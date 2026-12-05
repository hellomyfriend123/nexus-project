import { useId } from 'react';
import HomeProductPager from '../../home/components/HomeProductPager';
import { useSimilarProducts } from '../hooks/useSimilarProducts';

interface SimilarProductsProps {
  categoryId: string;
  currentProductId: string;
}

export default function SimilarProducts({ categoryId, currentProductId }: SimilarProductsProps) {
  const titleId = useId();
  const products = useSimilarProducts(categoryId, currentProductId);

  if (!products.length) return null;

  return (
    <section className="nx-similar-products nx-home" aria-labelledby={titleId}>
      <h2 id={titleId}>Sản phẩm tương tự</h2>
      <HomeProductPager products={products} label="Sản phẩm tương tự" />
    </section>
  );
}
