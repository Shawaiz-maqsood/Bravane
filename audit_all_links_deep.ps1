# audit_all_links_deep.ps1
# Exhaustive Deep Link & Architecture Audit for Bravane Industry

$htmlFiles = Get-ChildItem -Path "." -Filter "*.html"
$sitemapPath = ".\sitemap.xml"
$robotsPath = ".\robots.txt"

$totalLinks = 0
$internalLinks = 0
$externalLinks = 0
$brokenLinks = @()
$brokenAnchors = @()
$missingNoopener = @()
$genericAnchorText = @()
$orphanPages = @()
$reachablePages = [System.Collections.Generic.HashSet[string]]::new()

# Track all valid HTML basenames
$validHtmlPages = [System.Collections.Generic.HashSet[string]]::new()
foreach ($f in $htmlFiles) {
    $null = $validHtmlPages.Add($f.Name.ToLower())
}
# Always valid virtual/root page
$null = $validHtmlPages.Add("index.html")

# 1. Audit HTML Files
foreach ($file in $htmlFiles) {
    $content = Get-Content -Path $file.FullName -Raw -Encoding UTF8
    
    # Extract all <a> tags
    $aMatches = [regex]::Matches($content, '<a\s+[^>]*href=["'']([^"'']+)["''][^>]*>(.*?)</a>', [System.Text.RegularExpressions.RegexOptions]::Singleline -bor [System.Text.RegularExpressions.RegexOptions]::IgnoreCase)
    
    foreach ($m in $aMatches) {
        $totalLinks++
        $href = $m.Groups[1].Value.Trim()
        $anchorText = [regex]::Replace($m.Groups[2].Value, '<[^>]+>', '').Trim()

        # Check for generic anchor text
        if ($anchorText -match '^(click here|read more|learn more|here|more|link)$') {
            $genericAnchorText += "$($file.Name) -> '$anchorText' ($href)"
        }

        # Check external links
        if ($href -match '^(http://|https://|//)') {
            $externalLinks++
            # Check rel="noopener" or rel="noreferrer" if target="_blank"
            if ($m.Value -match 'target=["'']_blank["'']' -and $m.Value -notmatch 'rel=["''][^"'']*(noopener|noreferrer)[^"'']*["'']') {
                $missingNoopener += "$($file.Name) -> $href"
            }
        }
        elseif ($href -match '^(mailto:|tel:|javascript:|#$)') {
            # Special protocol link or top anchor
        }
        elseif ($href.StartsWith("#")) {
            # In-page anchor link check
            $anchorId = $href.Substring(1)
            if ($anchorId -and $content -notmatch "id=[""']$anchorId[""']" -and $content -notmatch "name=[""']$anchorId[""']") {
                $brokenAnchors += "$($file.Name) -> $href"
            }
        }
        else {
            # Internal page link
            $internalLinks++
            $cleanLink = ($href -split '\?')[0] -split '#' | Select-Object -First 1
            if ($cleanLink -eq '' -or $cleanLink -eq '/') { $cleanLink = 'index.html' }
            
            # Record reachable page
            $null = $reachablePages.Add($cleanLink.ToLower())
            
            # Test file existence
            if (-not (Test-Path $cleanLink)) {
                $brokenLinks += "$($file.Name) -> $href"
            }
        }
    }
}

# 2. Check for Orphan Pages (HTML files not linked from anywhere)
foreach ($f in $htmlFiles) {
    $fileNameLower = $f.Name.ToLower()
    if ($fileNameLower -ne 'index.html' -and -not $reachablePages.Contains($fileNameLower)) {
        $orphanPages += $f.Name
    }
}

# 3. Audit Sitemap & Robots
$sitemapUrls = 0
if (Test-Path $sitemapPath) {
    $sitemapContent = Get-Content -Path $sitemapPath -Raw -Encoding UTF8
    $locMatches = [regex]::Matches($sitemapContent, '<loc>(https://bravaneindustry.com/([^<]*))</loc>')
    $sitemapUrls = $locMatches.Count
}

Write-Host "=================== LINK AUDIT SUMMARY ==================="
Write-Host "Total HTML Pages Audited    : $($htmlFiles.Count)"
Write-Host "Total Links Checked        : $totalLinks"
Write-Host "Internal Links Checked     : $internalLinks"
Write-Host "External Links Checked     : $externalLinks"
Write-Host "Broken Internal Links      : $($brokenLinks.Count)"
Write-Host "Broken In-Page Anchors     : $($brokenAnchors.Count)"
Write-Host "Missing rel=noopener      : $($missingNoopener.Count)"
Write-Host "Generic Anchor Texts Found : $($genericAnchorText.Count)"
Write-Host "Orphan Pages Found         : $($orphanPages.Count)"
Write-Host "Sitemap Indexed URLs       : $sitemapUrls"
Write-Host "=========================================================="

if ($brokenLinks.Count -gt 0) {
    Write-Host "`n[Broken Links Detail]"
    $brokenLinks | ForEach-Object { Write-Host " - $_" }
}

if ($missingNoopener.Count -gt 0) {
    Write-Host "`n[Missing rel=noopener Detail]"
    $missingNoopener | Select-Object -First 10 | ForEach-Object { Write-Host " - $_" }
}

if ($orphanPages.Count -gt 0) {
    Write-Host "`n[Orphan Pages Detail]"
    $orphanPages | Select-Object -First 10 | ForEach-Object { Write-Host " - $_" }
}
