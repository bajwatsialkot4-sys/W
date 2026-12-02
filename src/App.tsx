import React, { Suspense, lazy } from 'react';
import { HashRouter, Route, Routes } from 'react-router-dom';
import ErrorBoundary from './components/ErrorBoundary';
import Layout from './components/Layout';
import { StoreProvider } from './context/StoreContext';

const Home = lazy(() => import('./pages/Home'));
const Products = lazy(() => import('./pages/Products'));
const Search = lazy(() => import('./pages/Search'));
const ProductDetail = lazy(() => import('./pages/ProductDetail'));
const Cart = lazy(() => import('./pages/Cart'));
const TrackOrder = lazy(() => import('./pages/TrackOrder'));
const Account = lazy(() => import('./pages/Account'));
const SellerRegister = lazy(() => import('./pages/SellerRegister'));
const SellerLogin = lazy(() => import('./pages/SellerLogin'));
const SellerPanel = lazy(() => import('./pages/SellerPanel'));
const SellerRanking = lazy(() => import('./pages/SellerRanking'));
const SellerStorefront = lazy(() => import('./pages/SellerStorefront'));
const Admin = lazy(() => import('./pages/Admin'));
const Blog = lazy(() => import('./pages/Blog'));
const BlogPost = lazy(() => import('./pages/BlogPost'));
const Wholesale = lazy(() => import('./pages/Wholesale'));
const CustomManufacturing = lazy(() => import('./pages/CustomManufacturing'));
const WholesaleOrders = lazy(() => import('./pages/WholesaleOrders'));
const PrivateLabelPage = lazy(() =>
  import('./pages/ManufacturingInfoPages').then((m) => ({ default: m.PrivateLabelPage }))
);
const HowProductionWorksPage = lazy(() =>
  import('./pages/ManufacturingInfoPages').then((m) => ({ default: m.HowProductionWorksPage }))
);
const RequestSamplePage = lazy(() =>
  import('./pages/ManufacturingInfoPages').then((m) => ({ default: m.RequestSamplePage }))
);
const QualityControlPage = lazy(() =>
  import('./pages/ManufacturingInfoPages').then((m) => ({ default: m.QualityControlPage }))
);
const ManufacturersDirectoryPage = lazy(() =>
  import('./pages/ManufacturingInfoPages').then((m) => ({
    default: m.ManufacturersDirectoryPage,
  }))
);
const BecomeSeller = lazy(() => import('./pages/BecomeSeller'));
const CampaignLanding = lazy(() => import('./pages/CampaignLanding'));
const AboutUs = lazy(() =>
  import('./pages/InfoPages').then((m) => ({ default: m.AboutUs }))
);
const ContactUs = lazy(() =>
  import('./pages/InfoPages').then((m) => ({ default: m.ContactUs }))
);
const FAQ = lazy(() =>
  import('./pages/InfoPages').then((m) => ({ default: m.FAQ }))
);
const ShippingPolicy = lazy(() =>
  import('./pages/InfoPages').then((m) => ({ default: m.ShippingPolicy }))
);
const RefundPolicy = lazy(() =>
  import('./pages/InfoPages').then((m) => ({ default: m.RefundPolicy }))
);
const Terms = lazy(() =>
  import('./pages/InfoPages').then((m) => ({ default: m.Terms }))
);
const PrivacyPolicy = lazy(() =>
  import('./pages/InfoPages').then((m) => ({ default: m.PrivacyPolicy }))
);

function PageLoader() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center text-xs font-bold uppercase tracking-widest text-gray-500">
      Loading W LORD MARKET...
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <HashRouter>
          <Layout>
            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/products" element={<Products />} />
                <Route path="/products/:id" element={<ProductDetail />} />
                <Route path="/search" element={<Search />} />
                <Route path="/cart" element={<Cart />} />
                <Route path="/track-order" element={<TrackOrder />} />
                <Route path="/account" element={<Account />} />
                <Route path="/register-seller" element={<SellerRegister />} />
                <Route path="/seller-login" element={<SellerLogin />} />
                <Route path="/seller-panel" element={<SellerPanel />} />
                <Route path="/seller-ranking" element={<SellerRanking />} />
                <Route path="/seller/:showName" element={<SellerStorefront />} />
                <Route path="/admin" element={<Admin />} />
                <Route path="/blog" element={<Blog />} />
                <Route path="/blog/:slug" element={<BlogPost />} />
                <Route path="/wholesale" element={<Wholesale />} />
                <Route path="/custom-manufacturing" element={<CustomManufacturing />} />
                <Route path="/wholesale-orders" element={<WholesaleOrders />} />
                <Route path="/private-label" element={<PrivateLabelPage />} />
                <Route path="/how-production-works" element={<HowProductionWorksPage />} />
                <Route path="/request-sample" element={<RequestSamplePage />} />
                <Route path="/quality-control" element={<QualityControlPage />} />
                <Route path="/manufacturers" element={<ManufacturersDirectoryPage />} />
                <Route path="/become-a-seller" element={<BecomeSeller />} />
                <Route path="/campaigns" element={<CampaignLanding />} />
                <Route path="/campaigns/:slug" element={<CampaignLanding />} />
                <Route path="/about-us" element={<AboutUs />} />
                <Route path="/contact-us" element={<ContactUs />} />
                <Route path="/faq" element={<FAQ />} />
                <Route path="/shipping-policy" element={<ShippingPolicy />} />
                <Route path="/refund-policy" element={<RefundPolicy />} />
                <Route path="/terms" element={<Terms />} />
                <Route path="/privacy-policy" element={<PrivacyPolicy />} />
                <Route path="/:showName" element={<SellerStorefront />} />
              </Routes>
            </Suspense>
          </Layout>
        </HashRouter>
      </StoreProvider>
    </ErrorBoundary>
  );
}
