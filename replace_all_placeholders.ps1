# replace_all_placeholders.ps1
# Replaces all placehold.co placeholder images across all HTML files with real, high-resolution local images

$htmlFiles = Get-ChildItem -Path "." -Filter "*.html"
$totalReplaced = 0
$filesUpdated = 0

foreach ($file in $htmlFiles) {
    $content = Get-Content -Path $file.FullName -Raw -Encoding UTF8
    $original = $content

    $pattern = 'src=["'']https?://placehold\.co/[^"'']+["'']'
    $matches = [regex]::Matches($content, $pattern)

    if ($matches.Count -gt 0) {
        $fileName = $file.Name.ToLower()

        $replacement = 'src="images/streetwear.webp"'
        if ($fileName -match "hoodie|sweatshirt|pullover") {
            $replacement = 'src="streetwear/hoodie.jpg"'
        } elseif ($fileName -match "t-shirt|tee|shirt|top") {
            $replacement = 'src="streetwear/tee.jpg"'
        } elseif ($fileName -match "pants|jogger|cargo|legging|short|trouser") {
            $replacement = 'src="streetwear/cargopant.png"'
        } elseif ($fileName -match "jacket|coat|bomber|puffer|varsity|windbreaker") {
            $replacement = 'src="streetwear/varsity.jpg"'
        } elseif ($fileName -match "workwear|safety|vest|parka") {
            $replacement = 'src="images/workwear_banner.png"'
        } elseif ($fileName -match "sport|jersey|uniform|athletic|bra") {
            $replacement = 'src="images/uniforms_banner.png"'
        } elseif ($fileName -match "bag|duffel|tote|backpack") {
            $replacement = 'src="sportswear/duffle.webp"'
        } elseif ($fileName -match "sock|beanie|mask|hat|cap|accessory|wrist") {
            $replacement = 'src="sportswear/sock.jpg"'
        }

        # Replace all placehold.co instances in this file
        $content = [regex]::Replace($content, $pattern, $replacement)

        if ($content -ne $original) {
            [System.IO.File]::WriteAllText($file.FullName, $content, [System.Text.Encoding]::UTF8)
            $totalReplaced += $matches.Count
            $filesUpdated++
        }
    }
}

Write-Host "Successfully replaced $totalReplaced placehold.co images across $filesUpdated HTML files!"
