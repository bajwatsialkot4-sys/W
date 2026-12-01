import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar } from 'lucide-react';
import { BLOG_POSTS } from '../data/catalog';
import ProductImage from '../components/ProductImage';
import SEO from '../components/SEO';

export const Blog: React.FC = () => {
  return (
    <div className="bg-[#F8F9FA] min-h-screen py-12 px-4">
      <SEO
        title="Sialkot Manufacturing & Apparel Export Journal — W LORD MARKET"
        description="Read guides on custom sportswear manufacturing, wholesale hoodies, leather jacket grading, sublimation football kits, and global export logistics from Sialkot, Pakistan."
        keywords="Custom Sportswear Manufacturer, Clothing Manufacturer Pakistan, Wholesale Hoodies, Leather Jackets, Custom Football Jerseys"
        canonicalPath="/blog"
      />
      <div className="max-w-7xl mx-auto space-y-10">
        <div className="bg-[#0D0F12] text-white p-8 md:p-12">
          <div className="text-xs font-bold uppercase tracking-widest text-[#60A5FA] mb-2">
            Sialkot Craftsmanship &amp; Export Insights
          </div>
          <h1 className="font-display text-4xl sm:text-5xl font-extrabold uppercase tracking-tight">
            W LORD MARKET Journal
          </h1>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {BLOG_POSTS.map((post) => (
            <Link
              key={post.id}
              to={`/blog/${post.slug}`}
              className="group bg-white border border-gray-200 hover:border-[#0D0F12] flex flex-col transition-colors"
            >
              <div className="aspect-video bg-gray-100 overflow-hidden">
                <ProductImage
                  src={post.image}
                  alt={post.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
              </div>
              <div className="p-6 flex flex-col flex-grow">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-3">
                  <span className="text-[#1D4ED8]">{post.category}</span>
                  <span className="flex items-center gap-1">
                    <Calendar size={12} /> {post.date}
                  </span>
                </div>
                <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight leading-snug mb-3 group-hover:text-[#1D4ED8]">
                  {post.title}
                </h2>
                <p className="text-xs text-gray-600 leading-relaxed mb-5">
                  {post.excerpt}
                </p>
                <div className="mt-auto pt-4 border-t border-gray-100 flex items-center justify-between text-xs font-bold uppercase tracking-wider">
                  <span>{post.readTime}</span>
                  <ArrowRight size={14} className="text-[#1D4ED8]" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Blog;
