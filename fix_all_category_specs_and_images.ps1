# fix_all_category_specs_and_images.ps1
# Iterates across ALL HTML subpages in every category (Streetwear, Sportswear, Gymwear, Activewear, Workwear)
# Removes any leftover t-shirt specs/text and replaces them with 100% accurate, dedicated specs and images.

$htmlFiles = Get-ChildItem -Path "." -Filter "*.html"
$modifiedCount = 0

foreach ($file in $htmlFiles) {
    $fileName = $file.Name.ToLower()
    
    # Skip main pages
    if ($fileName -in @("index.html", "about.html", "contact.html", "services.html", "products.html", "blog.html", "404.html")) {
        continue
    }

    $content = Get-Content -Path $file.FullName -Raw -Encoding UTF8
    $original = $content

    # Determine Page Category & Garment Title
    $garment = $file.BaseName -replace '-', ' '
    $garmentTitle = (Get-Culture).TextInfo.ToTitleCase($garment)

    # 1. Fix leftover "Tee / T-shirt" Headings
    $content = $content -replace '<h2>The Perfect Tee for Your Brand</h2>', "<h2>The Perfect $garmentTitle for Your Brand</h2>"
    $content = $content -replace 'The Perfect Tee for Your Brand', "The Perfect $garmentTitle for Your Brand"
    $content = $content -replace 'Back to T-Shirts', "Back to Products"

    # 2. Category Specs Customization
    if ($fileName -match "hoodie|pullover|sweatshirt|crewneck") {
        $content = $content -replace 'Premium custom t-shirts custom-manufactured to your exact specifications[^<]*', "Premium custom $garmentTitle custom-manufactured to your exact specifications. Heavyweight 350-500 GSM fleece, double-lined hoods, precision stitching, custom branding, and low 25 MOQ."
        $content = $content -replace '100% Combed & Ring-Spun Cotton', '350-500 GSM Heavyweight Fleece & French Terry'
        $content = [regex]::Replace($content, 'src=["'']images/streetwear\.webp["'']', 'src="images/hoodie_collection.png"')
        $content = [regex]::Replace($content, 'background:\s*url\(["''][^"'']+["'']\)', 'background: url(''images/hoodie_collection.png'') center/cover;')
    }
    elseif ($fileName -match "pants|jogger|cargo|legging|short|trouser|skort|tight") {
        $content = $content -replace 'Premium custom t-shirts custom-manufactured to your exact specifications[^<]*', "Premium custom $garmentTitle custom-manufactured to your exact specifications. Heavyweight fleece, custom ribbed waistbands, reinforced utility pockets, custom branding, and low 25 MOQ."
        $content = $content -replace '100% Combed & Ring-Spun Cotton', 'Heavyweight Cotton Fleece & Durable Ripstop Canvas'
        $content = [regex]::Replace($content, 'src=["'']images/streetwear\.webp["'']', 'src="images/pants_collection.png"')
        $content = [regex]::Replace($content, 'background:\s*url\(["''][^"'']+["'']\)', 'background: url(''images/pants_collection.png'') center/cover;')
    }
    elseif ($fileName -match "jacket|coat|bomber|puffer|varsity|windbreaker|parka|hardshell|softshell") {
        $content = $content -replace 'Premium custom t-shirts custom-manufactured to your exact specifications[^<]*', "Premium custom $garmentTitle custom-manufactured to your exact specifications. Weather-resistant shells, insulated warm linings, custom chenille embroidery, and low 25 MOQ."
        $content = $content -replace '100% Combed & Ring-Spun Cotton', 'Weatherproof Nylon Shell & Insulated Thermal Lining'
        $content = [regex]::Replace($content, 'src=["'']images/streetwear\.webp["'']', 'src="images/jacket_collection.png"')
        $content = [regex]::Replace($content, 'background:\s*url\(["''][^"'']+["'']\)', 'background: url(''images/jacket_collection.png'') center/cover;')
    }
    elseif ($fileName -match "workwear|safety|vest|flame|hi-vis|tool|parka") {
        $content = $content -replace 'Premium custom t-shirts custom-manufactured to your exact specifications[^<]*', "Premium custom $garmentTitle custom-manufactured to your exact specifications. Industrial-grade canvas, 3M reflective safety strips, reinforced double stitching, and low 25 MOQ."
        $content = $content -replace '100% Combed & Ring-Spun Cotton', 'Heavy Duty Industrial Canvas & High-Vis Polyester'
        $content = [regex]::Replace($content, 'src=["'']images/streetwear\.webp["'']', 'src="images/workwear_banner.png"')
        $content = [regex]::Replace($content, 'background:\s*url\(["''][^"'']+["'']\)', 'background: url(''images/workwear_banner.png'') center/cover;')
    }
    elseif ($fileName -match "sport|jersey|uniform|athletic|bra|rash|socks|shoes|swim") {
        $content = $content -replace 'Premium custom t-shirts custom-manufactured to your exact specifications[^<]*', "Premium custom $garmentTitle custom-manufactured to your exact specifications. Moisture-wicking performance fabrics, 4-way stretch, full-bleed dye sublimation, and low 25 MOQ."
        $content = $content -replace '100% Combed & Ring-Spun Cotton', 'Moisture-Wicking Polyester & 4-Way Stretch Spandex'
        $content = [regex]::Replace($content, 'src=["'']images/streetwear\.webp["'']', 'src="images/uniforms_banner.png"')
        $content = [regex]::Replace($content, 'background:\s*url\(["''][^"'']+["'']\)', 'background: url(''images/uniforms_banner.png'') center/cover;')
    }
    elseif ($fileName -match "t-shirt|tee|shirt|top|polo|tank|stringer") {
        $content = $content -replace '100% Combed & Ring-Spun Cotton', '100% Combed Ring-Spun Cotton (180 - 240 GSM)'
        $content = [regex]::Replace($content, 'src=["'']images/streetwear\.webp["'']', 'src="images/tshirt_collection.png"')
        $content = [regex]::Replace($content, 'background:\s*url\(["''][^"'']+["'']\)', 'background: url(''images/tshirt_collection.png'') center/cover;')
    }

    if ($content -ne $original) {
        [System.IO.File]::WriteAllText($file.FullName, $content, [System.Text.Encoding]::UTF8)
        $modifiedCount++
    }
}

Write-Host "Successfully updated specs and unique category images across $modifiedCount subpages!"
