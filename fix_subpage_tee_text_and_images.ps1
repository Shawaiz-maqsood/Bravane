# fix_subpage_tee_text_and_images.ps1
# Fixes leftover "tee/t-shirt" references and assigns unique, dedicated images across all product subpages

$htmlFiles = Get-ChildItem -Path "." -Filter "*.html"
$modifiedCount = 0

foreach ($file in $htmlFiles) {
    $fileName = $file.Name.ToLower()
    
    # Skip main hub pages
    if ($fileName -in @("index.html", "about.html", "contact.html", "services.html", "products.html", "blog.html", "404.html")) {
        continue
    }

    $content = Get-Content -Path $file.FullName -Raw -Encoding UTF8
    $original = $content

    # Extract H1 title to determine exact garment name
    $garmentName = "Apparel"
    if ($content -match '<h1[^>]*>.*?<span[^>]*>(.*?)</span>.*?</h1>' -or $content -match '<h1[^>]*>(.*?)</h1>') {
        $garmentName = $matches[1] -replace '<[^>]+>', ''
        $garmentName = $garmentName -replace 'Custom\s*', '' -replace 'Performance\s*', ''
        $garmentName = $garmentName.Trim()
    }
    if ([string]::IsNullOrWhiteSpace($garmentName)) {
        $garmentName = $file.BaseName -replace '-', ' '
    }

    # 1. Fix "The Perfect Tee for Your Brand" heading
    $content = $content -replace '<h2>The Perfect Tee for Your Brand</h2>', "<h2>The Perfect $garmentName for Your Brand</h2>"
    $content = $content -replace 'The Perfect Tee for Your Brand', "The Perfect $garmentName for Your Brand"

    # 2. Fix hero paragraph mentioning "custom t-shirts" on non-t-shirt pages
    if ($fileName -notmatch "t-shirt|tee") {
        $content = $content -replace 'Premium custom t-shirts custom-manufactured to your exact specifications', "Premium custom $garmentName custom-manufactured to your exact specifications"
        $content = $content -replace 'custom t-shirts', "custom $garmentName"
    }

    # 3. Assign unique hero and detail images per category
    if ($fileName -match "hoodie|pullover|sweatshirt") {
        $content = [regex]::Replace($content, 'background:\s*url\(["''][^"'']+["'']\)', 'background: url(''images/hoodie_collection.png'')')
    } elseif ($fileName -match "t-shirt|tee|shirt") {
        $content = [regex]::Replace($content, 'background:\s*url\(["''][^"'']+["'']\)', 'background: url(''images/tshirt_collection.png'')')
    } elseif ($fileName -match "cargo|pant|jogger|sweatpant") {
        $content = [regex]::Replace($content, 'background:\s*url\(["''][^"'']+["'']\)', 'background: url(''images/pants_collection.png'')')
    } elseif ($fileName -match "varsity|puffer|jacket|coat|bomber") {
        $content = [regex]::Replace($content, 'background:\s*url\(["''][^"'']+["'']\)', 'background: url(''images/jacket_collection.png'')')
    } elseif ($fileName -match "legging|bra|activewear|tight") {
        $content = [regex]::Replace($content, 'background:\s*url\(["'机制''][^"'']+["'']\)', 'background: url(''images/leggings_collection.png'')')
    } elseif ($fileName -match "workwear|safety|vest|parka") {
        $content = [regex]::Replace($content, 'background:\s*url\(["''][^"'']+["'']\)', 'background: url(''images/workwear_banner.png'')')
    } elseif ($fileName -match "jersey|uniform|sport|tracksuit") {
        $content = [regex]::Replace($content, 'background:\s*url\(["''][^"'']+["'']\)', 'background: url(''images/uniforms_banner.png'')')
    }

    if ($content -ne $original) {
        [System.IO.File]::WriteAllText($file.FullName, $content, [System.Text.Encoding]::UTF8)
        $modifiedCount++
    }
}

Write-Host "Fixed garment specs and unique image assignments across $modifiedCount subpages."
