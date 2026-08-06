# fix_missing_rel_noopener.ps1
# Programmatically enforces rel="noopener noreferrer" on all external target="_blank" links

$htmlFiles = Get-ChildItem -Path "." -Filter "*.html"
$modifiedCount = 0

foreach ($file in $htmlFiles) {
    $content = Get-Content -Path $file.FullName -Raw -Encoding UTF8
    $original = $content

    # Match <a ... target="_blank" ...> without rel="noopener" or rel="noreferrer"
    $pattern = '(<a\s+[^>]*href=["'']https?://[^"'']+["''][^>]*target=["'']_blank["''])(?![^>]*rel=)'
    $content = [regex]::Replace($content, $pattern, '$1 rel="noopener noreferrer"', [System.Text.RegularExpressions.RegexOptions]::IgnoreCase)

    # Match <a ... target="_blank" ... rel="something"> missing noopener
    $pattern2 = '(<a\s+[^>]*target=["'']_blank["''][^>]*href=["'']https?://[^"'']+["''])(?![^>]*rel=)'
    $content = [regex]::Replace($content, $pattern2, '$1 rel="noopener noreferrer"', [System.Text.RegularExpressions.RegexOptions]::IgnoreCase)

    if ($content -ne $original) {
        [System.IO.File]::WriteAllText($file.FullName, $content, [System.Text.Encoding]::UTF8)
        $modifiedCount++
    }
}

Write-Host "Updated $modifiedCount HTML files with secure rel='noopener noreferrer' attributes."
