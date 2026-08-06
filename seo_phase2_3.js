const fs = require('fs');
const path = require('path');

const dir = 'e:/PROJECTS/New folder';
const files = fs.readdirSync(dir).filter(f => f.endsWith('.html'));

let sitemapUrls = [];
const today = new Date().toISOString().split('T')[0];

for (const file of files) {
  const filePath = path.join(dir, file);
  let content = fs.readFileSync(filePath, 'utf8');

  const preconnectTags = `
  <!-- Resource Hints for Performance -->
  <link rel="preconnect" href="https://cdnjs.cloudflare.com" crossorigin />
  <link rel="dns-prefetch" href="https://cdnjs.cloudflare.com" />
  <link rel="preconnect" href="https://placehold.co" crossorigin />`;
  
  if (!content.includes('rel="preconnect" href="https://cdnjs.cloudflare.com"')) {
    content = content.replace(/<\/head>/i, `${preconnectTags}\n</head>`);
  }

  if (file === 'index.html' && !content.includes('as="image"')) {
    content = content.replace(/<\/head>/i, `  <link rel="preload" as="image" href="images/streetwear.webp" />\n</head>`);
  } else if (file === 'about.html' && !content.includes('as="image"')) {
    content = content.replace(/<\/head>/i, `  <link rel="preload" as="image" href="images/clothing-factory.webp" />\n</head>`);
  } else if (file === 'products.html' && !content.includes('as="image"')) {
    content = content.replace(/<\/head>/i, `  <link rel="preload" as="image" href="images/streetwear.webp" />\n</head>`);
  }

  const imgRegex = /<img([^>]+)>/gi;
  content = content.replace(imgRegex, (match, attrs) => {
    let newAttrs = attrs;
    if (!/alt="/i.test(newAttrs)) {
      newAttrs += ` alt="Bravane Industry Custom Clothing"`;
    }
    if (!/loading="/i.test(newAttrs) && !newAttrs.includes('streetwear.webp')) {
      newAttrs += ` loading="lazy"`;
    }
    if (!/decoding="/i.test(newAttrs)) {
      newAttrs += ` decoding="async"`;
    }
    return `<img${newAttrs}>`;
  });

  content = content.replace(/<button class="mobile-toggle">/g, '<button class="mobile-toggle" aria-label="Toggle Mobile Menu">');

  fs.writeFileSync(filePath, content, 'utf8');

  const priority = (file === 'index.html') ? '1.0' : (['about.html', 'contact.html', 'services.html', 'products.html'].includes(file) ? '0.8' : '0.6');
  const changefreq = (file === 'index.html' || file === 'blog.html') ? 'weekly' : 'monthly';
  
  sitemapUrls.push(`  <url>\n    <loc>https://bravaneindustry.com/${file}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n  </url>`);
}

const sitemapContent = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapUrls.join('\n')}\n</urlset>`;
fs.writeFileSync(path.join(dir, 'sitemap.xml'), sitemapContent, 'utf8');

const robotsContent = `User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /private/\n\n# AI Bots Optimization\nUser-agent: Google-Extended\nAllow: /\nUser-agent: GPTBot\nAllow: /\nUser-agent: anthropic-ai\nAllow: /\n\nSitemap: https://bravaneindustry.com/sitemap.xml\n`;
fs.writeFileSync(path.join(dir, 'robots.txt'), robotsContent, 'utf8');

console.log("Phase 2 & 3: CWV, Performance, Accessibility, and Sitemap executed successfully.");
