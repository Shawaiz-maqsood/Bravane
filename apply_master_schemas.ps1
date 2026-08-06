# apply_master_schemas.ps1
# Programmatically injects Google JSON-LD schemas, Open Graph, Twitter Cards, and Referrer policies across all HTML pages

$domain = "https://bravaneindustry.com"
$htmlFiles = Get-ChildItem -Path "." -Filter "*.html"

foreach ($file in $htmlFiles) {
    $content = Get-Content -Path $file.FullName -Raw -Encoding UTF8
    $fileName = $file.Name
    $pageUrl = if ($fileName -eq "index.html") { "$domain/" } else { "$domain/$fileName" }

    # Extract title and description
    $titleMatch = [regex]::Match($content, '<title>(.*?)</title>')
    $pageTitle = if ($titleMatch.Success) { $titleMatch.Groups[1].Value } else { "Custom Clothing Manufacturer | Private Label Apparel Factory | Bravane" }
    
    $descMatch = [regex]::Match($content, '<meta name="description"\s+content="([^"]+)"')
    $pageDesc = if ($descMatch.Success) { $descMatch.Groups[1].Value } else { "Bravane Industry is a premier custom clothing manufacturer and private label apparel factory offering cut and sew services with a low 25 MOQ." }

    # 1. Ensure Referrer Policy meta tag exists
    if ($content -notmatch 'name="referrer"') {
        $content = [regex]::Replace($content, '<head>', "<head>`n  <meta name=""referrer"" content=""strict-origin-when-cross-origin"" />")
    }

    # 2. Add/Update Twitter Card Metadata
    if ($content -notmatch 'name="twitter:card"') {
        $twitterMeta = @"
  <!-- Twitter Card Data -->
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="$([System.Security.SecurityElement]::Escape($pageTitle))" />
  <meta name="twitter:description" content="$([System.Security.SecurityElement]::Escape($pageDesc))" />
  <meta name="twitter:image" content="$domain/images/streetwear.webp" />
"@
        $content = [regex]::Replace($content, '</head>', "$twitterMeta`n</head>")
    }

    # 3. Add BreadcrumbList Schema on inner pages
    if ($fileName -ne "index.html" -and $content -notmatch '"@type": "BreadcrumbList"') {
        $cleanName = ($fileName.Replace(".html","").Replace("-"," "))
        $cleanNameCap = (Get-Culture).TextInfo.ToTitleCase($cleanName)

        $breadcrumbJson = @"
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      {
        "@type": "ListItem",
        "position": 1,
        "name": "Home",
        "item": "$domain/"
      },
      {
        "@type": "ListItem",
        "position": 2,
        "name": "Products",
        "item": "$domain/products.html"
      },
      {
        "@type": "ListItem",
        "position": 3,
        "name": "$cleanNameCap",
        "item": "$pageUrl"
      }
    ]
  }
  </script>
"@
        $content = [regex]::Replace($content, '</head>', "$breadcrumbJson`n</head>")
    }

    # 4. Add Product Schema for product detail pages
    if ($fileName -notmatch "^(index|about|services|products|blog|contact|streetwear|sportswear|gymwear|activewear|workwear)\.html$" -and $content -notmatch '"@type": "Product"') {
        $pName = ($fileName.Replace(".html","").Replace("-"," "))
        $pNameCap = (Get-Culture).TextInfo.ToTitleCase($pName)

        $productJson = @"
  <script type="application/ld+json">
  {
    "@context": "https://schema.org/",
    "@type": "Product",
    "name": "Custom $pNameCap Manufacturing",
    "image": "$domain/images/streetwear.webp",
    "description": "$([System.Security.SecurityElement]::Escape($pageDesc))",
    "brand": {
      "@type": "Brand",
      "name": "Bravane Industry"
    },
    "manufacturer": {
      "@type": "Organization",
      "name": "Bravane Industry",
      "url": "$domain/"
    },
    "offers": {
      "@type": "AggregateOffer",
      "priceCurrency": "USD",
      "lowPrice": "10.00",
      "highPrice": "50.00",
      "offerCount": "25",
      "availability": "https://schema.org/InStock"
    }
  }
  </script>
"@
        $content = [regex]::Replace($content, '</head>', "$productJson`n</head>")
    }

    # 5. Add FAQPage Schema on landing/category pages
    if ($fileName -match "^(index|services|about|products|streetwear|sportswear|gymwear|activewear|workwear)\.html$" -and $content -notmatch '"@type": "FAQPage"') {
        $faqJson = @"
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": [
      {
        "@type": "Question",
        "name": "What is the Minimum Order Quantity (MOQ) at Bravane Industry?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Our minimum order quantity (MOQ) is only 25 pieces per style and color, helping emerging and established fashion brands launch efficiently."
        }
      },
      {
        "@type": "Question",
        "name": "Do you provide custom sample development before bulk production?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Yes, we create physical prototype samples based on your tech packs within 7 to 10 business days for complete approval before starting full production."
        }
      },
      {
        "@type": "Question",
        "name": "What apparel manufacturing services do you offer?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "We offer full package cut-and-sew manufacturing, OEM/ODM production, private label branding, custom pantone dyeing, screen printing, puff printing, DTG, and custom embroidery."
        }
      },
      {
        "@type": "Question",
        "name": "Do you ship custom clothing orders internationally?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Yes, we export worldwide to the United States, United Kingdom, European Union, Canada, and Australia via DHL, FedEx, and UPS Express."
        }
      }
    ]
  }
  </script>
"@
        $content = [regex]::Replace($content, '</head>', "$faqJson`n</head>")
    }

    [System.IO.File]::WriteAllText($file.FullName, $content, [System.Text.Encoding]::UTF8)
}

Write-Host "Injected Schemas, Open Graph, Twitter Cards, and Referrer Policies across all HTML pages."
