# check_site_links.ps1
# Audits all HTML files for broken internal links, image srcs, and meta tag issues

$htmlFiles = Get-ChildItem -Path "." -Filter "*.html"
$brokenLinks = @()
$brokenSrcs = @()
$missingAlts = 0

foreach ($file in $htmlFiles) {
    $content = Get-Content -Path $file.FullName -Raw -Encoding UTF8
    
    # Check Hrefs
    $hrefMatches = [regex]::Matches($content, 'href="([^"]+)"')
    foreach ($m in $hrefMatches) {
        $link = $m.Groups[1].Value
        if ($link -notmatch '^(http|https|#|mailto:|tel:|javascript:)' -and $link -ne '') {
            $cleanLink = ($link -split '\?')[0] -split '#' | Select-Object -First 1
            if ($cleanLink -and -not (Test-Path $cleanLink)) {
                $brokenLinks += "$($file.Name) -> $cleanLink"
            }
        }
    }

    # Check Srcs
    $srcMatches = [regex]::Matches($content, 'src="([^"]+)"')
    foreach ($m in $srcMatches) {
        $src = $m.Groups[1].Value
        if ($src -notmatch '^(http|https|data:)' -and $src -ne '') {
            $cleanSrc = ($src -split '\?')[0]
            if ($cleanSrc -and -not (Test-Path $cleanSrc)) {
                $brokenSrcs += "$($file.Name) -> $cleanSrc"
            }
        }
    }

    # Count missing image alt attributes
    $imgMatches = [regex]::Matches($content, '<img([^>]+)>')
    foreach ($img in $imgMatches) {
        if ($img.Groups[1].Value -notmatch 'alt="') {
            $missingAlts++
        }
    }
}

Write-Host "=== Site Audit Report ==="
Write-Host "Total HTML Files Audited: $($htmlFiles.Count)"
Write-Host "Broken Internal Links: $($brokenLinks.Count)"
if ($brokenLinks.Count -gt 0) { $brokenLinks | Select-Object -First 20 | ForEach-Object { Write-Host " - $_" } }

Write-Host "Broken Image Srcs: $($brokenSrcs.Count)"
if ($brokenSrcs.Count -gt 0) { $brokenSrcs | Select-Object -First 20 | ForEach-Object { Write-Host " - $_" } }

Write-Host "Missing Image Alt Tags: $missingAlts"
