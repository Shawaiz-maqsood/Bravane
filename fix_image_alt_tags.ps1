# fix_image_alt_tags.ps1
# Ensures all img tags across all HTML files have alt attributes, loading="lazy", and clean markup

$htmlFiles = Get-ChildItem -Path "." -Filter "*.html"

foreach ($file in $htmlFiles) {
    $content = Get-Content -Path $file.FullName -Raw -Encoding UTF8
    
    # Extract page title for default alt text
    $titleMatch = [regex]::Match($content, '<title>(.*?)</title>')
    $pageTitle = if ($titleMatch.Success) { ($titleMatch.Groups[1].Value -split '\|')[0].Trim() } else { "Bravane Industry Apparel" }
    
    # Update img tags missing alt or loading
    $updatedContent = [regex]::Replace($content, '<img(?![^>]*\balt=)([^>]+)>', "<img alt=""$pageTitle"" `$1>")
    $updatedContent = [regex]::Replace($updatedContent, '<img(?![^>]*\bloading=)([^>]+)>', "<img loading=""lazy"" `$1>")
    
    if ($updatedContent -ne $content) {
        [System.IO.File]::WriteAllText($file.FullName, $updatedContent, [System.Text.Encoding]::UTF8)
        Write-Host "Updated images in $($file.Name)"
    }
}

Write-Host "Completed image attribute audit and updates."
