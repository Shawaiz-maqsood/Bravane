# generate_sitemaps.ps1
# Generates XML Sitemap and Google Image Sitemap for bravaneindustry.com

$domain = "https://bravaneindustry.com"
$today = (Get-Date).ToString("yyyy-MM-dd")

$htmlFiles = Get-ChildItem -Path "." -Filter "*.html" | Sort-Object Name

# 1. Generate sitemap.xml
$xmlEntries = @()

# Homepage entry
$xmlEntries += @"
  <url>
    <loc>$domain/</loc>
    <lastmod>$today</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
"@

foreach ($file in $htmlFiles) {
    if ($file.Name -eq "index.html") { continue }
    
    $priority = switch -regex ($file.Name) {
        '^(streetwear|sportswear|gymwear|activewear|workwear|products|services|about|contact)\.html$' { '0.9' }
        '^blog.*\.html$' { '0.7' }
        default { '0.8' }
    }
    
    $xmlEntries += @"
  <url>
    <loc>$domain/$($file.Name)</loc>
    <lastmod>$today</lastmod>
    <changefreq>monthly</changefreq>
    <priority>$priority</priority>
  </url>
"@
}

$sitemapXml = @"
<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
$($xmlEntries -join "`n")
</urlset>
"@

[System.IO.File]::WriteAllText("sitemap.xml", $sitemapXml, [System.Text.Encoding]::UTF8)
Write-Host "Generated sitemap.xml with $($htmlFiles.Count) URLs."

# 2. Generate image-sitemap.xml
$imageEntries = @()

foreach ($file in $htmlFiles) {
    $content = Get-Content -Path $file.FullName -Raw -Encoding UTF8
    $imgMatches = [regex]::Matches($content, '<img[^>]+src="([^"]+)"[^>]*>')
    
    if ($imgMatches.Count -gt 0) {
        $imgTags = @()
        foreach ($m in $imgMatches) {
            $src = $m.Groups[1].Value
            if ($src -notmatch '^(http|data:)') {
                $imgLoc = "$domain/$src"
                $altMatch = [regex]::Match($m.Value, 'alt="([^"]+)"')
                $altText = if ($altMatch.Success) { $altMatch.Groups[1].Value } else { "Bravane Industry Apparel Manufacturing" }
                
                $imgTags += @"
    <image:image>
      <image:loc>$imgLoc</image:loc>
      <image:title>$([System.Security.SecurityElement]::Escape($altText))</image:title>
    </image:image>
"@
            }
        }
        
        if ($imgTags.Count -gt 0) {
            $pageUrl = if ($file.Name -eq "index.html") { "$domain/" } else { "$domain/$($file.Name)" }
            $imageEntries += @"
  <url>
    <loc>$pageUrl</loc>
$($imgTags -join "`n")
  </url>
"@
        }
    }
}

$imageSitemapXml = @"
<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
$($imageEntries -join "`n")
</urlset>
"@

[System.IO.File]::WriteAllText("image-sitemap.xml", $imageSitemapXml, [System.Text.Encoding]::UTF8)
Write-Host "Generated image-sitemap.xml with image locations."
