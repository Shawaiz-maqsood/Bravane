const fs = require('fs');
const path = require('path');

const categories = [
    'streetwear.html',
    'sportswear.html',
    'gymwear.html',
    'activewear.html',
    'workwear.html'
];

function generateSlug(name) {
    return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

// Basic template based on t-shirts.html
const template = fs.readFileSync('t-shirts.html', 'utf8');

categories.forEach(catFile => {
    const content = fs.readFileSync(catFile, 'utf8');
    const categoryName = catFile.replace('.html', '');
    const capitalizedCategory = categoryName.charAt(0).toUpperCase() + categoryName.slice(1);
    
    // Regex to match the product cards. Note: some are already <a> tags.
    // We match both <div class="card..."> and <a href="..." class="card...">
    const cardRegex = /<(div|a)[^>]*class="card[^>]*>[\s\S]*?<i class="([^"]+)"[^>]*><\/i>[\s\S]*?<h4[^>]*>([^<]+)<\/h4>[\s\S]*?<\/\1>/g;
    
    let newContent = content;
    let match;
    
    while ((match = cardRegex.exec(content)) !== null) {
        const fullMatch = match[0];
        const iconClass = match[2];
        const productName = match[3];
        
        // Skip Tee Shirts, Hoodies, Sweatpants in Streetwear as they are already done.
        if (catFile === 'streetwear.html' && ['Tee Shirts', 'Hoodies', 'Sweatpants'].includes(productName)) {
            continue;
        }
        
        const slug = generateSlug(productName);
        const targetHtml = `${slug}.html`;
        
        console.log(`Processing ${productName} in ${categoryName}`);
        
        // 1. Generate the product page
        // We will customize the template
        let pageContent = template;
        
        pageContent = pageContent.replace(/<title>.*?<\/title>/, `<title>Custom ${productName} Manufacturer | ${capitalizedCategory} | Bravane</title>`);
        pageContent = pageContent.replace(/<h1[^>]*>[\s\S]*?<\/h1>/, `<h1 style="font-size: clamp(3rem, 6vw, 4.5rem);">Custom <span style="color: var(--primary);">${productName}</span></h1>`);
        pageContent = pageContent.replace(/T-Shirt Fits & Styles/g, `${productName} Fits & Styles`);
        pageContent = pageContent.replace(/streetwear\.html/g, catFile);
        pageContent = pageContent.replace(/&larr; Back to Streetwear/g, `&larr; Back to ${capitalizedCategory}`);
        
        // Replace images with generic placeholder for the category
        pageContent = pageContent.replace(/tshirt_oversized\.png/g, `${categoryName}.webp`);
        pageContent = pageContent.replace(/tshirt_boxy\.png/g, `${categoryName}.webp`);
        pageContent = pageContent.replace(/tshirt_classic\.png/g, `${categoryName}.webp`);
        
        // Also replace the main hero details image
        pageContent = pageContent.replace(/streetwear\.webp/g, `${categoryName}.webp`);
        
        // Optional: Replace specific names in the Composition Table & styles section
        pageContent = pageContent.replace(/Heavyweight Classic/g, `Classic ${productName}`);
        pageContent = pageContent.replace(/Oversized Fit/g, `Relaxed ${productName}`);
        pageContent = pageContent.replace(/Boxy Fit/g, `Performance ${productName}`);
        pageContent = pageContent.replace(/Classic Fit/g, `Standard ${productName}`);
        
        fs.writeFileSync(targetHtml, pageContent);
        
        // 2. Modify the category page to link to the new page
        // Replace the matched card with an <a> tag
        const newCard = `<a href="${targetHtml}" class="card reveal glass" style="padding: var(--sp-4); text-align: center; border: 1px solid var(--border); display: block; text-decoration: none; color: inherit; transition: transform 0.3s ease; cursor: pointer;">
          <i class="${iconClass}" style="font-size: 2rem;"></i>
          <h4 style="margin: 0;">${productName}</h4>
        </a>`;
        
        newContent = newContent.replace(fullMatch, newCard);
    }
    
    // Write back the updated category file
    fs.writeFileSync(catFile, newContent);
});

console.log("Done generating pages and updating links.");
