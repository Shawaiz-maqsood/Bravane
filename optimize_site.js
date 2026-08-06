const fs = require('fs');
const path = require('path');
const CleanCSS = require('clean-css');
const { minify } = require('terser');

const directoryPath = path.join(__dirname);

// 1. Minify CSS
if (fs.existsSync('bravane.css')) {
    const cssContent = fs.readFileSync('bravane.css', 'utf8');
    const minifiedCss = new CleanCSS({}).minify(cssContent).styles;
    fs.writeFileSync('bravane.min.css', minifiedCss);
    console.log('Minified CSS');
}

// 2. Minify JS (async wrapper needed for terser)
async function minifyJs() {
    if (fs.existsSync('script.js')) {
        const jsContent = fs.readFileSync('script.js', 'utf8');
        const minifiedJs = await minify(jsContent);
        if (minifiedJs.code) {
            fs.writeFileSync('script.min.js', minifiedJs.code);
            console.log('Minified JS');
        }
    }
}

// 3. Update HTML files & Generate Sitemap
async function processFiles() {
    await minifyJs();
    
    let files = fs.readdirSync(directoryPath);
    let htmlFiles = files.filter(f => f.endsWith('.html'));
    
    let sitemapUrls = [];
    
    for (let file of htmlFiles) {
        let content = fs.readFileSync(file, 'utf8');
        let titleMatch = content.match(/<title>(.*?)<\/title>/i);
        let title = titleMatch ? titleMatch[1] : 'Bravane Industry';
        
        let headerTextMatch = content.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
        let headerText = headerTextMatch ? headerTextMatch[1].replace(/<[^>]+>/g, '').trim() : title;
        
        // Fix canonical link
        content = content.replace(/<link rel="canonical" href="[^"]+" \/>/gi, `<link rel="canonical" href="https://bravaneindustry.com/${file}" />`);
        
        // If meta description contains "t-shirts" and the file is not t-shirts.html or index.html
        if (!['t-shirts.html', 'index.html', 'about.html', 'contact.html', 'streetwear.html'].includes(file)) {
            // Replace description and keywords
            const newDesc = `Bravane Industry manufactures premium ${headerText.toLowerCase()}. High-quality fabrics, custom sizing, and low MOQ for emerging clothing brands.`;
            content = content.replace(/<meta name="description"[\s\S]*?content="[^"]+" \/>/i, `<meta name="description"\n    content="${newDesc}" />`);
            
            const newKeywords = `custom ${headerText.toLowerCase()}, ${headerText.toLowerCase()} manufacturer, cut and sew ${headerText.toLowerCase()}, clothing manufacturers`;
            content = content.replace(/<meta name="keywords"[\s\S]*?content="[^"]+" \/>/i, `<meta name="keywords"\n    content="${newKeywords}" />`);
        }
        
        // Preload and link minified CSS
        if (!content.includes('bravane.min.css')) {
            content = content.replace(
                /<link rel="stylesheet" href="bravane\.css" \/>/g,
                `<link rel="preload" href="bravane.min.css" as="style" />\n  <link rel="stylesheet" href="bravane.min.css" />`
            );
        }
        
        // Link minified JS with defer
        if (!content.includes('script.min.js')) {
            content = content.replace(
                /<script src="script\.js"><\/script>/g,
                `<script src="script.min.js" defer></script>`
            );
        }
        
        // Add alt tags and lazy loading to images
        // Simple regex replace for images that don't have alt or loading
        const imgRegex = /<img([^>]+)>/g;
        content = content.replace(imgRegex, (match, p1) => {
            let attrs = p1;
            if (!/alt="/.test(attrs)) {
                attrs += ` alt="${title.replace(/"/g, '')}"`;
            }
            if (!/loading="/.test(attrs)) {
                attrs += ` loading="lazy"`;
            }
            return `<img${attrs}>`;
        });
        
        // Add aria-labels to buttons if missing
        content = content.replace(/<button class="mobile-toggle">/g, `<button class="mobile-toggle" aria-label="Toggle Menu">`);
        
        // Add aria-label to social links
        content = content.replace(/<a href="https:\/\/www\.instagram\.com[^>]*>/g, `$& aria-label="Instagram" `);
        content = content.replace(/<a href="https:\/\/www\.facebook\.com[^>]*>/g, `$& aria-label="Facebook" `);
        
        fs.writeFileSync(file, content);
        console.log(`Optimized ${file}`);
        
        // Add to sitemap
        sitemapUrls.push(`  <url>\n    <loc>https://bravaneindustry.com/${file}</loc>\n    <lastmod>${new Date().toISOString().split('T')[0]}</lastmod>\n  </url>`);
    }
    
    // Generate sitemap.xml
    const sitemapContent = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapUrls.join('\n')}\n</urlset>`;
    fs.writeFileSync('sitemap.xml', sitemapContent);
    console.log('Generated sitemap.xml');
    
    // Generate robots.txt
    const robotsContent = `User-agent: *\nAllow: /\nSitemap: https://bravaneindustry.com/sitemap.xml\n`;
    fs.writeFileSync('robots.txt', robotsContent);
    console.log('Generated robots.txt');
}

processFiles().catch(console.error);
