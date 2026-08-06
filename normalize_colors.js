const fs = require('fs');
const path = require('path');

const files = ['sportswear.html', 'gymwear.html', 'activewear.html', 'workwear.html'];

for (const file of files) {
  const filePath = path.join('e:/PROJECTS/New folder', file);
  if (!fs.existsSync(filePath)) continue;
  
  let content = fs.readFileSync(filePath, 'utf8');

  // 1. Fix hero radial gradient
  content = content.replace(
    /background:\s*radial-gradient\(circle at top,\s*#[0-9a-fA-F]+\s*0%,\s*#[0-9a-fA-F]+\s*100%\)/g,
    'background: radial-gradient(circle at top, #1a0505 0%, #050505 100%)'
  );

  // 2. Fix section-badge inline styles
  content = content.replace(
    /<span\s+class="section-badge"\s+style="[^"]*">/g,
    '<span class="section-badge">'
  );

  // 3. Fix <span> colors in h1
  content = content.replace(
    /<span\s+style="color:\s*#[0-9a-fA-F]+;">/g,
    '<span style="color: var(--primary);">'
  );

  // 4. Fix h3 border/color styles
  content = content.replace(
    /border-bottom:\s*1px solid var\(--border\);\s*color:\s*#[0-9a-fA-F]+;/g,
    'border-bottom: 1px solid var(--border); color: var(--primary);'
  );

  fs.writeFileSync(filePath, content, 'utf8');
}
console.log("Colors normalized.");
