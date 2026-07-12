import { useParams, Link } from 'react-router-dom'
import GlassCard from '../components/ui/GlassCard'
import { useSEO } from '../hooks/useSEO'
import { BLOG_POSTS } from '../data/blogPosts'
import { SITE_URL } from '../config/site'
import NotFound from './NotFound'

function formatDate(iso) {
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
}

export default function BlogPost() {
  const { slug } = useParams()
  const post = BLOG_POSTS.find((p) => p.slug === slug)

  useSEO({
    title: post?.title ?? 'Article introuvable',
    description: post?.excerpt ?? '',
    path: `/blog/${slug}`,
    image: post ? `${SITE_URL}${post.cover}` : undefined,
    jsonLd: post
      ? {
          '@context': 'https://schema.org',
          '@type': 'BlogPosting',
          headline: post.title,
          description: post.excerpt,
          datePublished: post.date,
          image: `${SITE_URL}${post.cover}`,
        }
      : undefined,
  })

  if (!post) return <NotFound />

  const shareUrl = `${SITE_URL}/blog/${post.slug}`

  return (
    <div className="page-container">
      <article className="blog-post">
        <Link to="/blog" className="blog-back-link">
          ← Retour au blog
        </Link>
        <img src={post.cover} alt={post.title} className="blog-post-cover" />
        <time dateTime={post.date} className="blog-date">
          {formatDate(post.date)}
        </time>
        <h1 className="text-3d">{post.title}</h1>
        {post.content.map((paragraph, i) => (
          <p key={i}>{paragraph}</p>
        ))}

        <div className="blog-share">
          <span>Partager :</span>
          <a
            href={`https://twitter.com/intent/tweet?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(post.title)}`}
            target="_blank"
            rel="noreferrer"
          >
            X / Twitter
          </a>
          <a
            href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`}
            target="_blank"
            rel="noreferrer"
          >
            Facebook
          </a>
          <a
            href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`}
            target="_blank"
            rel="noreferrer"
          >
            LinkedIn
          </a>
        </div>
      </article>

      <GlassCard className="page-block">
        <h2>D'autres articles</h2>
        <ul className="item-list">
          {BLOG_POSTS.filter((p) => p.slug !== slug)
            .slice(0, 3)
            .map((p) => (
              <li key={p.slug}>
                <Link to={`/blog/${p.slug}`}>{p.title}</Link>
              </li>
            ))}
        </ul>
      </GlassCard>
    </div>
  )
}
