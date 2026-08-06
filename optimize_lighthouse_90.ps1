# optimize_lighthouse_90.ps1
# Optimizes HTML pages for Lighthouse >90 Performance score:
# - Preconnects to Google Fonts & loads Inter font via non-blocking link in <head>
# - Optimizes FontAwesome loading to eliminate tracking blocking & render-blocking CSS
# - Adds fetchpriority="high" to Hero LCP images and removes loading="lazy" from hero elements
# - Ensures below-the-fold images maintain loading="lazy"

$htmlFiles = Get-ChildItem -Path "." -Filter "*.html"

foreach ($file in $htmlFiles) {
    $content = Get-Content -Path $file.FullName -Raw -Encoding UTF8

    # 1. Inject Google Fonts & Preconnects into <head> if missing
    if ($content -notmatch 'fonts.googleapis.com') {
        $fontCode = @"
  <!-- Preconnect to Google Fonts -->
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" />
"@
        $content = [regex]::Replace($content, '<head>', "<head>`n$fontCode")
    }

    # 2. Optimize FontAwesome stylesheet loading (asynchronous without tracking storage blocks)
    $oldFa1 = '<link rel="preload" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css" as="style" onload="this.onload=null;this.rel=''stylesheet''">'
    $oldFa2 = '<noscript><link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css" /></noscript>'
    $newFa = '<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css" media="print" onload="this.media=''all''" />'

    $content = $content.Replace($oldFa1, $newFa)
    $content = $content.Replace($oldFa2, '')
    $content = [regex]::Replace($content, '<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css"\s*/>', $newFa)

    # 3. Ensure Hero section images DO NOT have loading="lazy" (Fixes Chrome intervention warning & LCP delay)
    # Match the hero section and remove loading="lazy" from any img inside hero
    $content = [regex]::Replace($content, '(<section[^>]*class="[^"]*hero[^"]*"[^>]*>[\s\S]*?)(loading="lazy")([\s\S]*?</section>)', '$1fetchpriority="high"$3')

    # Save changes
    [System.IO.File]::WriteAllText($file.FullName, $content, [System.Text.Encoding]::UTF8)
}

Write-Host "Completed Lighthouse >90 performance optimization across all HTML pages."
