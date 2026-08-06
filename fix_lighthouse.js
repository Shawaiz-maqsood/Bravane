const fs = require('fs');
const path = require('path');

const directoryPath = path.join(__dirname);
let files = fs.readdirSync(directoryPath).filter(f => f.endsWith('.html'));

files.forEach(file => {
    let content = fs.readFileSync(file, 'utf8');
    
    // Fix render blocking font-awesome
    const faLink = '<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css" />';
    const deferredFaLink = '<link rel="preload" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css" as="style" onload="this.onload=null;this.rel=\'stylesheet\'">\n  <noscript><link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css" /></noscript>';
    
    content = content.replace(faLink, deferredFaLink);
    
    // Also check for the version that might already be slightly modified
    if (!content.includes('onload="this.onload=null;this.rel=\'stylesheet\'"')) {
       // if it wasn't matched perfectly by the first replace, try regex
       content = content.replace(/<link rel="stylesheet" href="https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/font-awesome\/[^"]+" \/>/g, deferredFaLink);
    }
    
    // Fix empty logo links
    content = content.replace(/<a href="index\.html" class="logo">/g, '<a href="index.html" class="logo" aria-label="Bravane Homepage">');
    content = content.replace(/<a href="index\.html" class="logo mb-4" style="display: block;">/g, '<a href="index.html" class="logo mb-4" style="display: block;" aria-label="Bravane Homepage">');

    fs.writeFileSync(file, content);
});
console.log("Fixed render blocking and some accessibility issues.");
