# clean_duplicate_css.ps1
# Cleans any duplicate center/cover declarations in inline background styles

$htmlFiles = Get-ChildItem -Path "." -Filter "*.html"
$modifiedCount = 0

foreach ($file in $htmlFiles) {
    $content = Get-Content -Path $file.FullName -Raw -Encoding UTF8
    $original = $content

    $content = $content -replace 'center/cover;\s*center/cover;', 'center/cover;'

    if ($content -ne $original) {
        [System.IO.File]::WriteAllText($file.FullName, $content, [System.Text.Encoding]::UTF8)
        $modifiedCount++
    }
}

Write-Host "Cleaned inline background styles in $modifiedCount files."
