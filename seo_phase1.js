const fs = require('fs');
const path = require('path');

const dir = 'e:/PROJECTS/New folder';
const files = fs.readdirSync(dir).filter(f => f.endsWith('.html'));

const nonProductPages = ['index.html', 'about.html', 'contact.html', 'services.html', 'blog.html'];

for (const file of files) {
  const filePath = path.join(dir, file);
  let content = fs.readFileSync(filePath, 'utf8');

  // Extract Title and Description
  const titleMatch = content.match(/<title>(.*?)<\/title>/is);
  const descMatch = content.match(/<meta\s+name="description"\s+content="([^"]+)"\s*\/?>/is);
  
  const title = titleMatch ? titleMatch[1].trim() : 'Bravane Industry';
  const desc = descMatch ? descMatch[1].trim() : 'Custom apparel manufacturing.';
  
  const pageUrl = `https://bravaneindustry.com/${file === 'index.html' ? '' : file}`;
  
  // 1. Inject OG and Twitter Tags
  const ogTags = `
  <!-- Social Meta Tags -->
  <meta property="og:type" content="${file === 'index.html' ? 'website' : 'article'}" />
  <meta property="og:url" content="${pageUrl}" />
  <meta property="og:title" content="${title}" />
  <meta property="og:description" content="${desc}" />
  <meta property="og:image" content="https://bravaneindustry.com/images/streetwear.webp" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${title}" />
  <meta name="twitter:description" content="${desc}" />
  <meta name="twitter:image" content="https://bravaneindustry.com/images/streetwear.webp" />`;

  if (!content.includes('property="og:title"')) {
    content = content.replace(/<\/head>/i, `${ogTags}\n</head>`);
  }

  // 2. Inject Breadcrumbs and Schema for Product Pages
  if (!nonProductPages.includes(file)) {
    // Generate Breadcrumb Title from filename
    const pageName = file.replace('.html', '').replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
    
    // JSON-LD Breadcrumb Schema
    const breadcrumbSchema = `
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      {
        "@type": "ListItem",
        "position": 1,
        "name": "Home",
        "item": "https://bravaneindustry.com/"
      },
      {
        "@type": "ListItem",
        "position": 2,
        "name": "Products",
        "item": "https://bravaneindustry.com/products.html"
      },
      {
        "@type": "ListItem",
        "position": 3,
        "name": "${pageName}",
        "item": "${pageUrl}"
      }
    ]
  }
  </script>`;
    
    if (!content.includes('"@type": "BreadcrumbList"')) {
      content = content.replace(/<\/head>/i, `${breadcrumbSchema}\n</head>`);
    }

    // HTML Breadcrumbs
    const htmlBreadcrumbs = `
    <!-- Breadcrumbs Navigation -->
    <nav aria-label="breadcrumb" class="container mt-4" style="padding-top: var(--header-height);">
      <ol style="list-style: none; display: flex; flex-wrap: wrap; gap: 8px; font-size: 0.9rem; color: var(--text-muted); padding-left: 0; margin-bottom: 0;">
        <li><a href="index.html" style="color: var(--text-muted); text-decoration: none;">Home</a></li>
        <li><i class="fas fa-chevron-right" style="font-size: 0.7rem; margin: 0 4px;"></i></li>
        <li><a href="products.html" style="color: var(--text-muted); text-decoration: none;">Products</a></li>
        <li><i class="fas fa-chevron-right" style="font-size: 0.7rem; margin: 0 4px;"></i></li>
        <li aria-current="page" style="color: var(--primary);">${pageName}</li>
      </ol>
    </nav>
    `;
    
    if (!content.includes('aria-label="breadcrumb"')) {
      content = content.replace(/(<main>)/i, `$1\n${htmlBreadcrumbs}`);
    }
  }

  // 3. Force Canonical URLs to be correct and absolute
  if (content.includes('rel="canonical"')) {
    content = content.replace(/<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/gi, `<link rel="canonical" href="${pageUrl}" />`);
  } else {
    content = content.replace(/<\/head>/i, `  <link rel="canonical" href="${pageUrl}" />\n</head>`);
  }

  fs.writeFileSync(filePath, content, 'utf8');
}
console.log("Phase 1: Technical SEO and Breadcrumbs executed successfully on all HTML files.");
