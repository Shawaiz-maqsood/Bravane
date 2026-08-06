const fs = require('fs');
const path = require('path');

const dir = 'e:/PROJECTS/New folder';

const orgSchema = `
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "ManufacturingBusiness",
    "name": "Bravane Industry",
    "url": "https://bravaneindustry.com/",
    "logo": "https://bravaneindustry.com/logo.png",
    "image": "https://bravaneindustry.com/images/streetwear.webp",
    "description": "Premium custom clothing manufacturer and cut and sew factory offering private label, OEM, and ODM apparel manufacturing services with a low 25 MOQ for global fashion brands.",
    "telephone": "+923440648272",
    "email": "bravaneindustry@gmail.com",
    "address": {
      "@type": "PostalAddress",
      "streetAddress": "Cantt Sulehrian",
      "addressLocality": "Sialkot",
      "addressRegion": "Punjab",
      "postalCode": "51310",
      "addressCountry": "PK"
    },
    "priceRange": "$$",
    "areaServed": ["US", "GB", "EU", "DE", "AU", "CA"],
    "sameAs": [
      "https://www.instagram.com/bravaneindustry",
      "https://www.facebook.com/bravaneindustry"
    ]
  }
  </script>`;

// Contact Page Schema
if (fs.existsSync(path.join(dir, 'contact.html'))) {
  let contactContent = fs.readFileSync(path.join(dir, 'contact.html'), 'utf8');
  if (!contactContent.includes('"ContactPage"')) {
    const contactSchema = `
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "ContactPage",
    "url": "https://bravaneindustry.com/contact.html",
    "mainEntity": {
      "@type": "ManufacturingBusiness",
      "name": "Bravane Industry"
    }
  }
  </script>`;
    contactContent = contactContent.replace(/<\/head>/i, `${orgSchema}\n${contactSchema}\n</head>`);
    fs.writeFileSync(path.join(dir, 'contact.html'), contactContent, 'utf8');
  }
}

// About Page Schema
if (fs.existsSync(path.join(dir, 'about.html'))) {
  let aboutContent = fs.readFileSync(path.join(dir, 'about.html'), 'utf8');
  if (!aboutContent.includes('"AboutPage"')) {
    const aboutSchema = `
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    "url": "https://bravaneindustry.com/about.html",
    "mainEntity": {
      "@type": "ManufacturingBusiness",
      "name": "Bravane Industry"
    }
  }
  </script>`;
    aboutContent = aboutContent.replace(/<\/head>/i, `${orgSchema}\n${aboutSchema}\n</head>`);
    fs.writeFileSync(path.join(dir, 'about.html'), aboutContent, 'utf8');
  }
}

console.log("Phase 1b: Organization, ContactPage, and AboutPage schema injected.");
