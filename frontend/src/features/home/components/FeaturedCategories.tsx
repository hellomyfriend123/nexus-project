import { homeContent } from '../constants/homeContent';
import { categoryIcon } from '../constants/homeAssets';
import { Link } from 'react-router-dom';
import { useCategoryResource } from '../../category/hooks/useCategories';
import { LoadingRegion, Skeleton } from '../../../shared/components/Loading';

export default function FeaturedCategories() {
  const resource = useCategoryResource();
  const categories = resource.categories.filter(category => !category.parentId && category.status === 'ACTIVE').slice(0, 6);
  const fatalError = Boolean(resource.error && !categories.length);
  const state = fatalError ? 'error' : resource.loading ? 'initial-loading' : resource.refreshing ? 'refreshing' : categories.length ? 'ready' : 'empty';
  const skeleton = <nav className="nx-category-strip" aria-hidden="true">{Array.from({ length: 6 }, (_, index) => <div className="nx-home-category" key={index}><Skeleton shape="circle" width={64} height={64} /><Skeleton shape="line" width="70%" height={14} delay={index * .05} /></div>)}</nav>;
  return <section className="nx-home-categories" aria-labelledby="home-category-title">
    <div className="nx-section-heading"><div><h2 id="home-category-title">{homeContent.categories.title}</h2><p>{homeContent.categories.description}</p></div><Link to="/products?mode=buy-now" className="nx-section-link">{homeContent.categories.action} →</Link></div>
    <LoadingRegion label="Đang tải danh mục sản phẩm" state={state} skeleton={skeleton} retry={resource.error ? resource.retry : undefined}>
      {resource.loading && !categories.length ? null : fatalError ? <p className="nx-home-state" role="alert">{resource.error}</p> : <>{resource.error && <p className="nx-home-state nx-home-refresh-error" role="status">Đang hiển thị danh mục đã tải trước đó. Không thể cập nhật: {resource.error} <button type="button" onClick={resource.retry}>Thử lại</button></p>}{categories.length ? <nav className="nx-category-strip" aria-label="Danh mục sản phẩm">{categories.map(category => <Link key={category.id} to={`/categories/${category.id}?mode=buy-now`} className="nx-home-category"><span className="nx-home-category__icon"><i className={`bi bi-${categoryIcon(category.name)}`} aria-hidden="true" /></span><span>{category.name}</span></Link>)}</nav> : <p className="nx-home-state" role="status">Chưa có danh mục sản phẩm.</p>}</>}
    </LoadingRegion>
  </section>;
}
