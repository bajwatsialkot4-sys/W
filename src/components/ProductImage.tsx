import React, { useState, useEffect } from 'react';
import { Package } from 'lucide-react';
import {
  buildCloudinarySrcSet,
  buildResponsiveCloudinaryUrl,
  recordBrokenProductImage,
} from '../services/seoPerformanceUtils';

interface ProductImageProps {
  src?: string;
  alt: string;
  className?: string;
  loading?: 'lazy' | 'eager';
  sizes?: string;
}

export const ProductImage: React.FC<ProductImageProps> = ({
  src,
  alt,
  className = 'w-full h-full object-cover',
  loading = 'lazy',
  sizes = '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw',
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div className="w-full h-full bg-[#F3F4F6] flex flex-col items-center justify-center text-gray-400 p-4 text-center">
        <Package size={28} strokeWidth={1.5} className="mb-2 text-gray-400" />
        <span className="text-[11px] font-medium uppercase tracking-wider text-gray-500 line-clamp-2">
          {alt}
        </span>
      </div>
    );
  }

  const optimizedSrc = buildResponsiveCloudinaryUrl(src, 800);
  const srcSet = buildCloudinarySrcSet(src);

  return (
    <img
      src={optimizedSrc}
      srcSet={srcSet}
      sizes={srcSet ? sizes : undefined}
      alt={alt}
      loading={loading}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => {
        recordBrokenProductImage(src);
        setFailed(true);
      }}
      className={className}
    />
  );
};

export default ProductImage;
