# fix_fontawesome_clean.ps1
# Cleans up FontAwesome loading across all HTML files to eliminate console errors and tracking blocks

$htmlFiles = Get-ChildItem -Path "." -Filter "*.html"

$cleanFA = '<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css" media="print" onload="this.media=''all''" />'

foreach ($file in $htmlFiles) {
    $content = Get-Content -Path $file.FullName -Raw -Encoding UTF8
    
    # Remove old preload/noscript combinations for FontAwesome
    $content = [regex]::Replace($content, '<!-- FontAwesome -->[\s\S]*?(?=<link|<script|<meta|</head>)', "<!-- FontAwesome -->`n  $cleanFA`n  ")
    $content = [regex]::Replace($content, '<link rel="preload" href="https://cdnjs\.cloudflare\.com/ajax/libs/font-awesome/6\.5\.1/css/all\.min\.css" as="style"[\s\S]*?</noscript>', $cleanFA)
    
    [System.IO.File]::WriteAllText($file.FullName, $content, [System.Text.Encoding]::UTF8)
}

Write-Host "Cleaned up FontAwesome loading across all HTML files."
