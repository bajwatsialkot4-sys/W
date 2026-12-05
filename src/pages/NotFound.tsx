import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Home, PackageSearch, ShieldCheck } from 'lucide-react';
import SEO from '../components/SEO';

export const NotFound: React.FC = () => {
  return (
    <div className="bg-[#F8F9FA] min-h-[75vh] py-16 px-4 flex items-center justify-center">
      <SEO
        title="Page Not Found (404) — W LORD MARKET"
        description="The requested page could not be found on W LORD MARKET."
        canonicalPath="/404"
        noindex
      />
      <div className="max-w-xl w-full bg-white border border-gray-200 p-8 sm:p-10 text-center space-y-5">
        <div className="font-mono-num text-xs font-bold uppercase tracking-widest text-[#1D4ED8]">
          Error 404 · Page Not Found
        </div>
        <h1 className="font-display text-4xl sm:text-5xl font-extrabold uppercase tracking-tight text-[#0D0F12]">
          We Couldn&apos;t Find That Page
        </h1>
        <p className="text-sm text-gray-600 leading-relaxed">
          The product, storefront, or URL you entered may have moved or been archived. Explore our active Sialkot apparel catalog or Trust Center below.
        </p>

        <div className="grid sm:grid-cols-3 gap-3 pt-2 text-xs font-bold uppercase tracking-wider">
          <Link
            to="/"
            className="min-h-[44px] flex items-center justify-center gap-2 bg-[#0D0F12] text-white px-4 py-3 hover:bg-[#1D4ED8]"
          >
            <Home size={14} /> Home
          </Link>
          <Link
            to="/products"
            className="min-h-[44px] flex items-center justify-center gap-2 bg-[#1D4ED8] text-white px-4 py-3 hover:bg-blue-700"
          >
            <PackageSearch size={14} /> Catalog
          </Link>
          <Link
            to="/trust-center"
            className="min-h-[44px] flex items-center justify-center gap-2 border border-gray-300 text-[#0D0F12] px-4 py-3 hover:border-[#0D0F12]"
          >
            <ShieldCheck size={14} /> Trust Center
          </Link>
        </div>

        <div className="pt-4 border-t border-gray-100 text-xs text-gray-500 flex flex-wrap justify-center gap-4">
          <Link to="/custom-manufacturing" className="inline-flex items-center gap-1 hover:text-[#1D4ED8]">
            <span>Custom Manufacturing</span>
            <ArrowRight size={12} />
          </Link>
          <Link to="/track-order" className="inline-flex items-center gap-1 hover:text-[#1D4ED8]">
            <span>Track Order</span>
            <ArrowRight size={12} />
          </Link>
        </div>
      </div>
    </div>
  );
};

export default NotFound;
