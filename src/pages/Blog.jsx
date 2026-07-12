import { Link } from 'react-router-dom'
import { useSEO } from '../hooks/useSEO'
import GlassCard from '../components/ui/GlassCard'
import { BLOG_POSTS } from '../data/blogPosts'
import { SITE_NAME } from '../config/site'

function formatDate(iso) {
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
}

export default function Blog() {
  useSEO({
    title: 'Blog',
    description: "Actualités, conseils et articles sur LUNA et l'intelligence artificielle vocale d'ASSISTFLOW AI.",
    path: '/blog',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'Blog',
      name: `Blog | ${SITE_NAME}`,
      blogPost: BLOG_POSTS.map((post) => ({
        '@type': 'BlogPosting',
        headline: post.title,
        datePublished: post.date,
        description: post.excerpt,
      })),
    },
  })

  return (
    <div className="page-container">
      <section className="page-hero">
        <h1 className="text-3d">Blog</h1>
        <p className="page-hero-subtitle">Articles et actualités autour de LUNA</p>
      </section>

      <div className="blog-grid">
        {BLOG_POSTS.map((post) => (
          <Link key={post.slug} to={`/blog/${post.slug}`} className="blog-card-link">
            <GlassCard className="blog-card">
              <img src={post.cover} alt={post.title} className="blog-cover" />
              <div className="blog-card-body">
                <time dateTime={post.date} className="blog-date">
                  {formatDate(post.date)}
                </time>
                <h3>{post.title}</h3>
                <p>{post.excerpt}</p>
              </div>
            </GlassCard>
          </Link>
        ))}
      </div>
    </div>
  )
}
