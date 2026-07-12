import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { ROUTES, SITE_URL } from '../src/config/site.js'
import { BLOG_POSTS } from '../src/data/blogPosts.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const today = new Date().toISOString().slice(0, 10)

const allRoutes = [
  ...ROUTES,
  ...BLOG_POSTS.map((post) => ({ path: `/blog/${post.slug}`, changefreq: 'monthly', priority: 0.6 })),
]

const urls = allRoutes
  .map(
    ({ path, changefreq, priority }) => `  <url>
    <loc>${SITE_URL}${path}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${changefreq}</changefreq>
    <priority>${priority}</priority>
  </url>`
  )
  .join('\n')

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`

const outPath = resolve(__dirname, '../public/sitemap.xml')
writeFileSync(outPath, xml, 'utf-8')
console.log(`sitemap.xml généré (${allRoutes.length} URLs) -> ${outPath}`)
