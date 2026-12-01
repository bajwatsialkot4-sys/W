import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { BLOG_POSTS } from '../data/catalog';
import ProductImage from '../components/ProductImage';
import SEO from '../components/SEO';

export const BlogPost: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const post = BLOG_POSTS.find((p) => p.slug === slug) || BLOG_POSTS[0];

  return (
    <div className="bg-white min-h-screen py-10 px-4">
      <SEO
        title={`${post.title} — W LORD MARKET`}
        description={post.excerpt}
        ogType="article"
        canonicalPath={`/blog/${post.slug}`}
        image={post.image}
        schemaJson={{
          '@context': 'https://schema.org',
          '@type': 'BlogPosting',
          headline: post.title,
          description: post.excerpt,
          author: {
            '@type': 'Organization',
            name: post.author,
          },
          datePublished: post.date,
        }}
      />
      <article className="max-w-3xl mx-auto space-y-6">
        <Link
          to="/blog"
          className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gray-600 hover:text-[#1D4ED8]"
        >
          <ChevronLeft size={14} />
          <span>Back to Journal</span>
        </Link>

        <div className="text-xs font-bold uppercase tracking-widest text-[#1D4ED8]">
          {post.category} · {post.date} · {post.readTime}
        </div>

        <h1 className="font-display text-4xl sm:text-5xl font-extrabold uppercase tracking-tight leading-none">
          {post.title}
        </h1>

        <p className="text-xs text-gray-500">By {post.author}</p>

        <div className="aspect-video border border-gray-200 overflow-hidden bg-gray-100">
          <ProductImage src={post.image} alt={post.title} className="w-full h-full object-cover" />
        </div>

        <div className="space-y-4 text-base text-gray-700 leading-relaxed pt-2">
          {post.content.map((para, idx) => (
            <p key={idx}>{para}</p>
          ))}
        </div>

        <div className="mt-8 bg-[#F8F9FA] border border-gray-200 p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="text-xs text-gray-700">
            <strong className="text-[#0D0F12] block text-sm">
              Ready to source directly from Sialkot?
            </strong>
            Request custom sportswear, hoodies, or wholesale quotes from W LORD MARKET.
          </div>
          <Link
            to="/wholesale"
            className="bg-[#0D0F12] hover:bg-[#1D4ED8] text-white px-5 py-2.5 text-xs font-bold uppercase tracking-widest"
          >
            Request Wholesale Quote →
          </Link>
        </div>
      </article>
    </div>
  );
};

export default BlogPost;
