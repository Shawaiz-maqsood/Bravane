# fix_hero_top_padding.ps1
# Ensures all subpage hero sections have proper padding-top to clear the fixed 80px navigation header

$htmlFiles = Get-ChildItem -Path "." -Filter "*.html"
$modifiedCount = 0

foreach ($file in $htmlFiles) {
    if ($file.Name -eq "index.html") { continue } # Homepage has slider content padding
    
    $content = Get-Content -Path $file.FullName -Raw -Encoding UTF8
    $original = $content

    # Check first section inside <main>
    # If section style lacks padding-top or has generic padding, ensure header clearance
    $pattern = '(<main[^>]*>\s*<section\s+class=["''][^"'']*["'']\s+style=["''])([^"'']*)(["''])'
    
    $content = [regex]::Replace($content, $pattern, {
        param($m)
        $prefix = $m.Groups[1].Value
        $style = $m.Groups[2].Value
        $suffix = $m.Groups[3].Value
        
        if ($style -notmatch 'padding-top|padding:') {
            $style = "padding: calc(var(--header-height) + 2.5rem) 0 var(--sp-8); " + $style
        } elseif ($style -match 'padding:\s*0' -or $style -match 'padding:\s*var\(--sp-12\)') {
            $style = [regex]::Replace($style, 'padding:\s*[^;]+;', 'padding: calc(var(--header-height) + 2.5rem) 0 var(--sp-8);')
        }
        return $prefix + $style + $suffix
    }, [System.Text.RegularExpressions.RegexOptions]::IgnoreCase)

    if ($content -ne $original) {
        [System.IO.File]::WriteAllText($file.FullName, $content, [System.Text.Encoding]::UTF8)
        $modifiedCount++
    }
}

Write-Host "Updated $modifiedCount subpage HTML files for fixed header clearance."
