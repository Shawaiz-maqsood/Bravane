# replace_all_placeholders_deep.ps1
# Thoroughly replaces all placehold.co images and preconnect hints across all 110 HTML files

$htmlFiles = Get-ChildItem -Path "." -Filter "*.html"
$totalReplaced = 0
$filesUpdated = 0

foreach ($file in $htmlFiles) {
    $content = Get-Content -Path $file.FullName -Raw -Encoding UTF8
    $original = $content
    $fileName = $file.Name.ToLower()

    # Determine default product image for this page category
    $pageDefault = 'images/streetwear.webp'

    if ($fileName -match "hoodie|sweatshirt|pullover|crewneck") {
        $pageDefault = 'streetwear/hoodie.jpg'
    } elseif ($fileName -match "t-shirt|tee|shirt|top|polo|tank|stringer") {
        $pageDefault = 'streetwear/tee.jpg'
    } elseif ($fileName -match "pants|jogger|cargo|legging|short|trouser|skort|tight") {
        $pageDefault = 'streetwear/cargopant.png'
    } elseif ($fileName -match "jacket|coat|bomber|puffer|varsity|windbreaker|parka|hardshell|softshell") {
        $pageDefault = 'streetwear/varsity.jpg'
    } elseif ($fileName -match "workwear|safety|vest|flame|hi-vis") {
        $pageDefault = 'images/workwear_banner.png'
    } elseif ($fileName -match "sport|jersey|uniform|athletic|bra|rash|socks|shoes") {
        $pageDefault = 'images/uniforms_banner.png'
    } elseif ($fileName -match "bag|duffel|tote|backpack") {
        $pageDefault = 'sportswear/duffle.webp'
    } elseif ($fileName -match "sock|beanie|mask|hat|cap|accessory|wrist") {
        $pageDefault = 'sportswear/sock.jpg'
    }

    # 1. Replace src="https://placehold.co/..."
    $content = [regex]::Replace($content, 'src=["'']https?://placehold\.co/[^"'']+["'']', "src=`"$pageDefault`"")

    # 2. Remove <link rel="preconnect" href="https://placehold.co" crossorigin /> if present
    $content = [regex]::Replace($content, '<link\s+rel=["'']preconnect["'']\s+href=["'']https?://placehold\.co["''][^>]*>\s*', '')

    if ($content -ne $original) {
        [System.IO.File]::WriteAllText($file.FullName, $content, [System.Text.Encoding]::UTF8)
        $filesUpdated++
    }
}

Write-Host "Completed deep replacement of placehold.co images across $filesUpdated HTML files!"
