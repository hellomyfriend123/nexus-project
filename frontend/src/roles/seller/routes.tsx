import { lazy } from 'react';
import type { RouteObject } from 'react-router-dom';
import SellerLayout from './layouts/SellerLayout';
import LazyRoutePage from '../../app/routes/LazyRoutePage';
import { sellerAccountMenu } from '../../features/seller-hub/constants/accountMenu';
import AccountLayoutRoute from '../../features/account/layouts/AccountLayoutRoute';
const SellerHubPage = lazy(() => import('../../features/seller-hub/pages/SellerHubPage'));
const SellerInventoryPage = lazy(() => import('../../features/seller-inventory/pages/SellerInventoryPage'));
const CreateListingPage = lazy(() => import('../../features/seller-listing/pages/CreateListingPage'));
const OrderSuccessPage = lazy(() => import('../../features/seller-order-success/pages/OrderSuccessPage'));
const ProfilePage = lazy(() => import('../../features/account/pages/ProfilePage'));
const AddressPage = lazy(() => import('../../features/account/pages/AddressPage'));
const PasswordPage = lazy(() => import('../../features/account/pages/PasswordPage'));
const CreateAuctionPage = lazy(() => import('../../features/seller-auction/pages/CreateAuctionPage'));
const SellerAuctionResultPage = lazy(() => import('../../features/seller-auction-result/pages/SellerAuctionResultPage'));

// UI-only route: authorization is outside this integration task.
const sellerRoutes: RouteObject[] = [
  {
    element: <SellerLayout />,
    children: [
      {
        element: <AccountLayoutRoute items={sellerAccountMenu} label="Tài khoản người bán" />,
        children: [
      { path: '/seller/auctions/new', element: <LazyRoutePage skeletonLayout="form" label="Đang mở phiên đấu giá"><CreateAuctionPage /></LazyRoutePage> },
      { path: '/seller/auctions/:auctionId/result', element: <LazyRoutePage skeletonLayout="summary" label="Đang mở kết quả đấu giá"><SellerAuctionResultPage /></LazyRoutePage> },
      { path: '/seller-hub', element: <LazyRoutePage skeletonLayout="dashboard" label="Đang mở khu vực người bán"><SellerHubPage /></LazyRoutePage> },
      { path: '/seller/products', element: <LazyRoutePage skeletonLayout="table" label="Đang mở sản phẩm và tồn kho"><SellerInventoryPage /></LazyRoutePage> },
      { path: '/seller/products/new', element: <LazyRoutePage skeletonLayout="form" label="Đang mở biểu mẫu sản phẩm"><CreateListingPage /></LazyRoutePage> },
      { path: '/seller/orders/success', element: <LazyRoutePage skeletonLayout="summary" label="Đang mở đơn hàng"><OrderSuccessPage /></LazyRoutePage> },
          { path: '/seller/profile', element: <LazyRoutePage skeletonLayout="form" label="Đang mở hồ sơ"><ProfilePage role="SELLER" /></LazyRoutePage> },
          { path: '/seller/address', element: <LazyRoutePage skeletonLayout="form" label="Đang mở địa chỉ"><AddressPage role="SELLER" /></LazyRoutePage> },
          { path: '/seller/password', element: <LazyRoutePage skeletonLayout="form" label="Đang mở mật khẩu"><PasswordPage /></LazyRoutePage> },
        ],
      },
    ],
  },
];
export default sellerRoutes;
