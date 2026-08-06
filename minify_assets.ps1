# minify_assets.ps1
# Simple minifier for bravane.css and script.js

# 1. Minify CSS
$css = Get-Content -Path "bravane.css" -Raw -Encoding UTF8
# Strip comments
$css = [regex]::Replace($css, '/\*[\s\S]*?\*/', '')
# Collapse whitespace
$css = [regex]::Replace($css, '\s+', ' ')
# Strip space around delimiters
$css = [regex]::Replace($css, '\s*([\{\}:;,])\s*', '$1')
$css = $css.Trim()
[System.IO.File]::WriteAllText("bravane.min.css", $css, [System.Text.Encoding]::UTF8)
Write-Host "Generated bravane.min.css ($($css.Length) bytes)"

# 2. Minify JS
$js = Get-Content -Path "script.js" -Raw -Encoding UTF8
# Strip single line comments (safely preserving URLs)
$js = [regex]::Replace($js, '(?<!:)\/\/(?!.*["'']).*', '')
# Collapse whitespace
$js = [regex]::Replace($js, '\s+', ' ')
$js = $js.Trim()
[System.IO.File]::WriteAllText("script.min.js", $js, [System.Text.Encoding]::UTF8)
Write-Host "Generated script.min.js ($($js.Length) bytes)"
