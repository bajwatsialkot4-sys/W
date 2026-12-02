import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Heart, ShoppingBag, Star } from 'lucide-react';
import { Product } from '../types/marketplace';
import { useStore } from '../context/StoreContext';
import ProductImage from './ProductImage';

interface ProductCardProps {
  product: Product;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const { sellers, formatPrice, addToCart, toggleWishlist, isInWishlist, t } = useStore();
  const [added, setAdded] = useState(false);

  const wishlisted = isInWishlist(product.id);
  const sellerRecord = sellers.find((s) => s.id === product.sellerId);
  const isGold = Boolean(sellerRecord?.isGoldSeller || product.isGoldSeller);

  const hasSale =
    typeof product.salePrice === 'number' &&
    product.salePrice > 0 &&
    product.salePrice < product.price;
  const effectivePrice = hasSale ? (product.salePrice as number) : product.price;
  const hasWholesale = typeof product.wholesalePrice === 'number' && product.wholesalePrice > 0;

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (product.stock <= 0) return;
    addToCart(product, 1, product.sizes?.[0], product.colors?.[0]);
    setAdded(true);
    setTimeout(() => setAdded(false), 1600);
  };

  const handleToggleWishlist = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleWishlist(product.id);
  };

  return (
    <div className="group bg-white border border-gray-200 flex flex-col transition-colors hover:border-[#0D0F12]">
      <Link
        to={`/products/${product.id}`}
        className="relative aspect-[4/5] bg-[#F3F4F6] overflow-hidden block"
      >
        <ProductImage
          src={product.image}
          alt={product.name}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
        {(isGold || hasSale) && (
          <div className="absolute top-2.5 left-2.5 flex flex-col gap-1">
            {isGold && (
              <span className="bg-[#0D0F12] text-[#FBBF24] px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest">
                Gold Seller
              </span>
            )}
            {hasSale && (
              <span className="bg-[#1D4ED8] text-white px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest">
                Sale
              </span>
            )}
          </div>
        )}
        <button
          type="button"
          onClick={handleToggleWishlist}
          aria-label={wishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          className={`absolute top-2.5 right-2.5 w-10 h-10 flex items-center justify-center border transition-colors cursor-pointer ${
            wishlisted
              ? 'bg-[#0D0F12] text-rose-400 border-[#0D0F12]'
              : 'bg-white/90 text-[#0D0F12] border-gray-200 hover:bg-[#0D0F12] hover:text-white'
          }`}
        >
          <Heart size={15} className={wishlisted ? 'fill-rose-400' : ''} />
        </button>
        {product.stock <= 0 && (
          <div className="absolute inset-0 bg-white/75 flex items-center justify-center pointer-events-none">
            <span className="bg-[#0D0F12] text-white px-3 py-1 text-xs font-bold uppercase tracking-widest">
              {t.outOfStock}
            </span>
          </div>
        )}
      </Link>

      <div className="p-4 flex flex-col flex-grow">
        <div className="text-[11px] uppercase tracking-wider text-gray-500 font-medium mb-1 truncate">
          {product.category}
          {sellerRecord?.shopName || product.sellerName
            ? ` · ${sellerRecord?.shopName || product.sellerName}`
            : ''}
        </div>

        <Link
          to={`/products/${product.id}`}
          className="text-base font-bold text-[#0D0F12] leading-snug hover:text-[#1D4ED8] transition-colors line-clamp-2 mb-2"
        >
          {product.name}
        </Link>

        <div className="mt-auto pt-3 border-t border-gray-100 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-baseline gap-2">
              <span className="font-mono-num text-base font-bold text-[#0D0F12]">
                {formatPrice(effectivePrice)}
              </span>
              {hasSale && (
                <span className="font-mono-num text-xs text-gray-400 line-through">
                  {formatPrice(product.price)}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1 text-xs text-gray-600">
              <Star size={12} className="fill-[#B45309] text-[#B45309]" />
              <span className="font-mono-num font-medium">
                {(product.rating || 5).toFixed(1)}
              </span>
            </div>
          </div>

          {hasWholesale && (
            <div className="text-[11px] font-mono-num text-[#1D4ED8] font-semibold">
              Wholesale {formatPrice(product.wholesalePrice as number)}
              {product.minOrderQty && product.minOrderQty > 1
                ? ` · MOQ ${product.minOrderQty}+`
                : ''}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={handleQuickAdd}
          disabled={product.stock <= 0}
          className={`mt-3 w-full py-2.5 px-3 text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
            added
              ? 'bg-emerald-700 text-white'
              : 'bg-[#0D0F12] text-white hover:bg-[#1D4ED8]'
          }`}
        >
          {added ? <Check size={14} /> : <ShoppingBag size={14} />}
          <span>{added ? 'Added' : product.stock <= 0 ? t.outOfStock : t.addToCart}</span>
        </button>
      </div>
    </div>
  );
};

export default ProductCard;
