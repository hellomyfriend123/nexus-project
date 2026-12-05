import { lazy } from 'react';
import type { RouteObject } from 'react-router-dom';
import BuyerLayout from './layouts/BuyerLayout';
import { ProductDetailRouteFallback } from '../../features/product/components/ProductDetailSkeleton';
import HomePage from '../../features/home/pages/HomePage';
import LazyRoutePage from '../../app/routes/LazyRoutePage';
import { buyerAccountMenu } from '../../features/buyer-hub/constants/accountMenu';
import AccountLayoutRoute from '../../features/account/layouts/AccountLayoutRoute';

const CategoryPage = lazy(() => import('../../features/category/pages/CategoryPage'));
const ProductPage = lazy(() => import('../../features/product/pages/ProductPage'));
const ProductDetailPage = lazy(() => import('../../features/product/pages/ProductDetailPage'));
const CartPage = lazy(() => import('../../features/cart/pages/CartPage'));
const BuyerHubPage = lazy(() => import('../../features/buyer-hub/pages/BuyerHubPage'));
const ProfilePage = lazy(() => import('../../features/account/pages/ProfilePage'));
const AddressPage = lazy(() => import('../../features/account/pages/AddressPage'));
const PasswordPage = lazy(() => import('../../features/account/pages/PasswordPage'));
const BuyerAuctionsPage = lazy(() => import('../../features/account/pages/BuyerAuctionsPage'));
const BuyerAuctionResultPage = lazy(() => import('../../features/auction-results/pages/BuyerAuctionResultPage'));

const buyerRoutes: RouteObject[] = [
  {
    element: <BuyerLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'categories', element: <LazyRoutePage skeletonLayout="catalog" label="Đang mở danh mục"><CategoryPage /></LazyRoutePage> },
      { path: 'categories/:categoryId', element: <LazyRoutePage skeletonLayout="catalog" label="Đang mở danh mục"><CategoryPage /></LazyRoutePage> },
      { path: 'products', element: <LazyRoutePage skeletonLayout="catalog" label="Đang mở sản phẩm"><ProductPage /></LazyRoutePage> },
      { path: 'products/:productId', element: <LazyRoutePage fallback={<ProductDetailRouteFallback />}><ProductDetailPage /></LazyRoutePage> },
      { path: 'cart', element: <LazyRoutePage label="Đang mở giỏ hàng"><CartPage /></LazyRoutePage> },
      { path: 'auctions/:auctionId/winner', element: <LazyRoutePage skeletonLayout="summary" label="Đang mở kết quả đấu giá"><BuyerAuctionResultPage outcome="winner" /></LazyRoutePage> },
      { path: 'auctions/:auctionId/loser', element: <LazyRoutePage skeletonLayout="summary" label="Đang mở kết quả đấu giá"><BuyerAuctionResultPage outcome="loser" /></LazyRoutePage> },
      {
        element: <AccountLayoutRoute items={buyerAccountMenu} label="Tài khoản người mua" />,
        children: [
          { path: 'buyer-hub', element: <LazyRoutePage label="Đang mở tài khoản"><BuyerHubPage /></LazyRoutePage> },
          { path: 'buyer/profile', element: <LazyRoutePage skeletonLayout="form" label="Đang mở hồ sơ"><ProfilePage role="BUYER" /></LazyRoutePage> },
          { path: 'buyer/address', element: <LazyRoutePage skeletonLayout="form" label="Đang mở địa chỉ"><AddressPage role="BUYER" /></LazyRoutePage> },
          { path: 'buyer/password', element: <LazyRoutePage skeletonLayout="form" label="Đang mở mật khẩu"><PasswordPage /></LazyRoutePage> },
          { path: 'buyer/auctions', element: <LazyRoutePage label="Đang mở lịch sử đấu giá"><BuyerAuctionsPage /></LazyRoutePage> },
        ],
      },
    ],
  },
];
export default buyerRoutes;
