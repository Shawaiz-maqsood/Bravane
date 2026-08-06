# update_footer_icons.ps1
# Replaces Facebook icon links with WhatsApp icon links in the footer across all HTML files

$htmlFiles = Get-ChildItem -Path "." -Filter "*.html"
$modifiedCount = 0

foreach ($file in $htmlFiles) {
    $content = Get-Content -Path $file.FullName -Raw -Encoding UTF8
    $original = $content

    # Match Facebook link block or facebook icon in footer
    $pattern = '<a\s+[^>]*href=["''][^"'']*["''][^>]*><i\s+class=["'']fab fa-facebook[^"'']*["'']></i></a>'
    $replacement = '<a href="https://wa.me/923440648272?text=Hello%20Bravane%20Team%2C%20I%20would%20like%20to%20request%20a%20quote." target="_blank" rel="noopener noreferrer" style="color: var(--text-muted); transition: var(--transition);" aria-label="Bravane Industry WhatsApp"><i class="fab fa-whatsapp fa-lg"></i></a>'
    
    $content = [regex]::Replace($content, $pattern, $replacement, [System.Text.RegularExpressions.RegexOptions]::IgnoreCase)

    # Also update any Instagram links to valid Instagram profile with rel="noopener noreferrer"
    $patternIg = '<a\s+href=["'']#["'']\s+style=["''][^"'']*["'']><i\s+class=["'']fab fa-instagram[^"'']*["'']></i></a>'
    $replacementIg = '<a href="https://www.instagram.com/bravaneindustry" target="_blank" rel="noopener noreferrer" style="color: var(--text-muted); transition: var(--transition);" aria-label="Bravane Industry Instagram"><i class="fab fa-instagram fa-lg"></i></a>'
    $content = [regex]::Replace($content, $patternIg, $replacementIg, [System.Text.RegularExpressions.RegexOptions]::IgnoreCase)

    if ($content -ne $original) {
        [System.IO.File]::WriteAllText($file.FullName, $content, [System.Text.Encoding]::UTF8)
        $modifiedCount++
    }
}

Write-Host "Updated $modifiedCount HTML files with WhatsApp and Instagram footer social icons."
