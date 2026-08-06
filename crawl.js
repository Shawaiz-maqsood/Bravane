const fs = require('fs');
const path = require('path');

const directoryPath = path.join(__dirname);
let files = fs.readdirSync(directoryPath);
let htmlFiles = files.filter(f => f.endsWith('.html'));

let errors = [];

htmlFiles.forEach(file => {
    let content = fs.readFileSync(file, 'utf8');
    
    // Check hrefs
    let hrefs = content.match(/href="([^"]+)"/g);
    if (hrefs) {
        hrefs.forEach(h => {
            let link = h.replace('href="', '').replace('"', '');
            if (!link.startsWith('http') && !link.startsWith('#') && link !== '' && !link.startsWith('mailto:') && !link.startsWith('tel:')) {
                // If it's a relative link, it must exist
                if (link.includes('?')) link = link.split('?')[0]; // remove query strings
                if (link.includes('#')) link = link.split('#')[0]; // remove hash
                if (!fs.existsSync(path.join(directoryPath, link))) {
                    errors.push(`Broken link in ${file}: ${link}`);
                }
            }
        });
    }
    
    // Check srcs
    let srcs = content.match(/src="([^"]+)"/g);
    if (srcs) {
        srcs.forEach(s => {
            let link = s.replace('src="', '').replace('"', '');
            if (!link.startsWith('http') && !link.startsWith('data:')) {
                if (!fs.existsSync(path.join(directoryPath, link))) {
                    errors.push(`Broken src in ${file}: ${link}`);
                }
            }
        });
    }
    
    // Check background images in style
    let bgUrls = content.match(/url\(['"]?([^'")]+)['"]?\)/g);
    if (bgUrls) {
        bgUrls.forEach(u => {
            let link = u.replace(/url\(['"]?/, '').replace(/['"]?\)/, '');
            if (!link.startsWith('http') && !link.startsWith('data:')) {
                if (!fs.existsSync(path.join(directoryPath, link))) {
                    errors.push(`Broken background in ${file}: ${link}`);
                }
            }
        });
    }
});

if (errors.length > 0) {
    console.error("Errors found:", errors.length);
    console.error(errors.slice(0, 30).join('\n'));
} else {
    console.log("No broken internal links found!");
}
