# cleanup_head_tags.ps1
# Deduplicates and cleans up head tags across all HTML files

$htmlFiles = Get-ChildItem -Path "." -Filter "*.html"

$cleanFA = '<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css" media="print" onload="this.media=''all''" />'
$cleanGF = '<link rel="preconnect" href="https://fonts.googleapis.com" />' + "`n" + '  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />' + "`n" + '  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" />'

foreach ($file in $htmlFiles) {
    $content = Get-Content -Path $file.FullName -Raw -Encoding UTF8
    
    # Remove duplicate FontAwesome links
    $content = [regex]::Replace($content, '(<!-- FontAwesome -->\s*)?(<link rel="stylesheet" href="https://cdnjs\.cloudflare\.com/ajax/libs/font-awesome/6\.5\.1/css/all\.min\.css"[^>]*>\s*)+', "`n  <!-- FontAwesome -->`n  $cleanFA`n")

    # Remove duplicate Google Fonts
    $content = [regex]::Replace($content, '(<!-- Preconnect to Google Fonts -->\s*)?(<link rel="preconnect" href="https://fonts\.(?:googleapis|gstatic)\.com"[^>]*>\s*|<link rel="stylesheet" href="https://fonts\.googleapis\.com/css2[^"]*"[^>]*>\s*)+', "`n  <!-- Preconnect to Google Fonts -->`n  $cleanGF`n")

    [System.IO.File]::WriteAllText($file.FullName, $content, [System.Text.Encoding]::UTF8)
}

Write-Host "Deduplicated and cleaned head tags across all HTML files."
