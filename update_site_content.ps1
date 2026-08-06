# update_site_content.ps1
# Programmatically updates generic t-shirt copy across all 70+ product pages on bravaneindustry.com

$htmlFiles = Get-ChildItem -Path "." -Filter "*.html" | Where-Object { 
    $_.Name -notmatch "^(index|about|services|products|blog|contact|streetwear|sportswear|gymwear|activewear|workwear)\.html$"
}

$productData = @{
    # TOPS & TEES
    "crop-tops.html" = @{
        Title = "Custom Crop Tops Manufacturer | Private Label Cut & Sew | Bravane"
        Heading = "Custom <span style=""color: var(--primary);"">Crop Tops</span>"
        Category = "Gymwear"
        CatFile = "gymwear.html"
        MetaDesc = "Bravane Industry manufactures custom crop tops with relaxed, boxy, and athletic fits. Heavyweight cotton, ribbed knits, low 25 MOQ, global delivery."
        SubHero = "Elevate your apparel brand with custom cut-and-sew crop tops engineered for performance and streetwear aesthetics."
        AboutHeading = "High-Quality Cut & Sew Crop Tops"
        AboutText = "We create premium custom crop tops from scratch based on your tech packs. Choose from heavyweight cotton jersey, French terry, or seamless performance knits."
        Bullets = @("100% Combed Cotton & Ribbed Blends", "Custom Hem Lengths & Raw/Stitched Hems", "Screen Printing, Puff Print & Embroidery", "Custom Woven Neck Labels & Care Tags")
        Opt1 = "Classic Cotton Crop"; Comp1 = "100% Combed Cotton"; GSM1 = "200 - 240 GSM"; Feel1 = "Soft, structured, breathable"
        Opt2 = "Heavyweight Boxy Crop"; Comp2 = "100% Cotton Jersey"; GSM2 = "260 - 300 GSM"; Feel2 = "Thick drape, vintage wash feel"
        Opt3 = "Performance Stretch Crop"; Comp3 = "88% Nylon / 12% Spandex"; GSM3 = "220 - 260 GSM"; Feel3 = "4-way stretch, moisture wicking"
        Card1Title = "Relaxed Streetwear Crop"; Card1Desc = "Dropped shoulders, boxy torso cut, and raw hem styling for modern streetwear brands."
        Card2Title = "Athletic Performance Crop"; Card2Desc = "Form-fitting elastane blend with reinforced stitching, built for high-intensity gym workouts."
        Card3Title = "Cropped Ribbed Tank"; Card3Desc = "Classic ribbed knit structure with fitted silhouette and custom embroidery neck detailing."
    }

    "stringers.html" = @{
        Title = "Custom Bodybuilding Stringers Manufacturer | Gym Tops | Bravane"
        Heading = "Custom <span style=""color: var(--primary);"">Bodybuilding Stringers</span>"
        Category = "Gymwear"
        CatFile = "gymwear.html"
        MetaDesc = "Bravane Industry manufactures custom bodybuilding stringers, Y-back tanks, and gym tops. Premium cotton elastane blends with low 25 MOQ."
        SubHero = "Engineered for maximum shoulder movement and classic bodybuilding aesthetics."
        AboutHeading = "Engineered Gym Stringers for Fitness Brands"
        AboutText = "Designed specifically for lifters, our stringers feature deep armhole cuts, Y-back straps, and curved scoop bottoms tailored to highlight muscular physiques."
        Bullets = @("Lightweight Cotton & Performance Mesh", "Deep Y-Back & Stringer Shoulder Cuts", "Sweat-Resistant Sublimation & Screen Printing", "Custom Hem Lengths & Brand Labeling")
        Opt1 = "Classic Y-Back Stringer"; Comp1 = "95% Cotton / 5% Elastane"; GSM1 = "180 - 200 GSM"; Feel1 = "Lightweight, stretchable, breathable"
        Opt2 = "Performance Mesh Stringer"; Comp2 = "100% Polyester Air-Mesh"; GSM2 = "160 - 180 GSM"; Feel2 = "Ultra-quick dry, cooling airflow"
        Opt3 = "Drop-Armhole Gym Tank"; Comp3 = "60% Cotton / 40% Polyester"; GSM3 = "190 - 210 GSM"; Feel3 = "Durable blend, shape-retaining"
        Card1Title = "Classic Y-Back Stringer"; Card1Desc = "Thin shoulder straps and deep rear cut for uninhibited movement during shoulder and back days."
        Card2Title = "Deep Drop Armhole Tank"; Card2Desc = "Relaxed fit torso with low armhole openings for enhanced ventilation and casual athletic layer."
        Card3Title = "Scoop Bottom Gym Stringer"; Card3Desc = "Elongated curved hem design providing coverage during overhead lifts and squats."
    }

    "cargo-pants.html" = @{
        Title = "Custom Cargo Pants Manufacturer | Streetwear Twill Pants | Bravane"
        Heading = "Custom <span style=""color: var(--primary);"">Cargo Pants</span>"
        Category = "Streetwear"
        CatFile = "streetwear.html"
        MetaDesc = "Bravane Industry manufactures premium custom cargo pants, utility trousers, and multi-pocket streetwear pants with low 25 MOQ."
        SubHero = "Durable cotton twill, ripstop, and tactical hardware customized for modern streetwear labels."
        AboutHeading = "Tailored Utility & Streetwear Cargo Pants"
        AboutText = "From oversized military cargo pants to modern tapered utility trousers, we manufacture fully custom pants with custom hardware, straps, and 3D bellow pockets."
        Bullets = @("Heavyweight Cotton Twill & Ripstop Fabrics", "3D Bellow Cargo Pockets & Custom Zippers", "Adjustable Ankle Toggles & Drawstrings", "Custom Branded Metal Buttons & Rivets")
        Opt1 = "Heavy Cotton Twill Cargo"; Comp1 = "100% Cotton Twill"; GSM1 = "300 - 350 GSM"; Feel1 = "Heavyweight, structured, rugged"
        Opt2 = "Tactical Ripstop Cargo"; Comp2 = "65% Polyester / 35% Cotton Ripstop"; GSM2 = "240 - 280 GSM"; Feel2 = "Tear-resistant, water repellent"
        Opt3 = "Relaxed Canvas Cargo"; Comp3 = "100% Cotton Canvas"; GSM3 = "380 - 420 GSM"; Feel3 = "Ultra-durable, vintage washed"
        Card1Title = "Multi-Pocket Tactical Cargo"; Card1Desc = "6 to 8 functional utility pockets with reinforced pocket flaps and tactical D-ring attachments."
        Card2Title = "Tapered Ankle-Toggle Cargo"; Card2Desc = "Relaxed thigh with an adjustable elastic toggle bottom to switch between wide and stacked fits."
        Card3Title = "Wide Leg Vintage Wash Cargo"; Card3Desc = "Oversized straight-leg cut treated with custom enzyme acid washing for an authentic vintage finish."
    }

    "cargo-utility-pants.html" = @{
        Title = "Custom Cargo Utility Pants Manufacturer | Workwear Trousers | Bravane"
        Heading = "Custom <span style=""color: var(--primary);"">Cargo Utility Pants</span>"
        Category = "Workwear"
        CatFile = "workwear.html"
        MetaDesc = "Custom utility cargo work pants manufactured with reinforced stitching, tool pockets, and heavy canvas twill. Low 25 MOQ."
        SubHero = "Heavy-duty utility pants built to withstand tough job site environments and industrial wear."
        AboutHeading = "Industrial-Grade Utility & Workwear Pants"
        AboutText = "We produce rugged work trousers engineered with triple-needle stitching, hammer loops, knee pad pockets, and heavy-duty metal brass hardware."
        Bullets = @("Heavyweight Duck Canvas & Reinforced Twill", "Triple-Stitched Seams & Bartacked Stress Points", "Knee Pad Insert Pockets & Tool Loops", "Custom Brand Leather Waist Patches")
        Opt1 = "Heavy Utility Work Pant"; Comp1 = "100% Cotton Duck Canvas"; GSM1 = "380 - 450 GSM"; Feel1 = "Extremely tough, abrasion resistant"
        Opt2 = "Stretch Utility Workwear"; Comp2 = "98% Cotton / 2% Elastane Twill"; GSM2 = "300 - 340 GSM"; Feel2 = "Flexible movement, durable twill"
        Opt3 = "Reflective Safety Cargo"; Comp3 = "65% Poly / 35% Cotton Blend"; GSM3 = "280 - 320 GSM"; Feel3 = "High durability with 3M reflective tape"
        Card1Title = "Double-Knee Utility Cargo"; Card1Desc = "Dual-layer knee panels with bottom opening for knee pad inserts and reinforced hammer loop."
        Card2Title = "Tactical Multi-Tool Trousers"; Card2Desc = "Holster pockets, rule pocket, and reinforced utility loops designed for tradesmen."
        Card3Title = "High-Vis Workwear Cargo"; Card3Desc = "Fluorescent fabric panels combined with certified 3M reflective strips for low-light job sites."
    }

    "anoraks.html" = @{
        Title = "Custom Anorak Jackets Manufacturer | Outerwear Pullovers | Bravane"
        Heading = "Custom <span style=""color: var(--primary);"">Anorak Jackets</span>"
        Category = "Sportswear"
        CatFile = "sportswear.html"
        MetaDesc = "Custom hooded anorak jackets, half-zip pullovers, and windbreakers manufactured with waterproof nylon ripstop. Low 25 MOQ."
        SubHero = "Weatherproof half-zip hooded jackets featuring center kangaroo pouch pockets and technical outer shells."
        AboutHeading = "Technical Outdoor & Streetwear Anoraks"
        AboutText = "Our custom anorak pullovers combine weather resistant nylon ripstop shells with breathable mesh linings, storm flaps, and custom embroidery or print details."
        Bullets = @("Waterproof & Windproof Nylon Ripstop", "Kangaroo Center Pouch & Side Zip Entry", "Adjustable Bungee Hood & Elastic Cuffs", "Seam-Sealed Technical Construction")
        Opt1 = "Lightweight Wind Anorak"; Comp1 = "100% Nylon Taffeta"; GSM1 = "110 - 140 GSM"; Feel1 = "Packable, windproof, crisp"
        Opt2 = "Heavy Weatherproof Anorak"; Comp2 = "3-Layer Polyester Ripstop"; GSM2 = "200 - 240 GSM"; Feel2 = "Fully waterproof, micro-fleece lining"
        Opt3 = "Retro Tricot Anorak"; Comp3 = "100% Polyester Tricot"; GSM3 = "220 - 250 GSM"; Feel3 = "Smooth finish, vibrant sublimation"
        Card1Title = "Classic Half-Zip Pullover"; Card1Desc = "Front zipper closure with oversized center chest pocket and contrast color blocking."
        Card2Title = "Tactical Hooded Anorak"; Card2Desc = "Integrated face guard, storm collar, and waterproof zippered side vents for easy entry."
        Card3Title = "Packable Lightweight Anorak"; Card3Desc = "Self-stowable design that packs neatly into its front zip pouch for portable convenience."
    }

    "bomber-jackets.html" = @{
        Title = "Custom Bomber Jackets Manufacturer | Private Label Outerwear | Bravane"
        Heading = "Custom <span style=""color: var(--primary);"">Bomber Jackets</span>"
        Category = "Streetwear"
        CatFile = "streetwear.html"
        MetaDesc = "Custom MA-1 bomber jackets, flight jackets, and embroidered satin bombers manufactured with low 25 MOQ. Global shipping."
        SubHero = "Classic MA-1 flight silhouettes, satin baseball jackets, and padded winter bombers tailored to your brand specifications."
        AboutHeading = "Iconic Cut-and-Sew Bomber Jackets"
        AboutText = "We engineer premium bomber jackets with heavy flight nylon shells, quilted orange satin linings, heavy ribbing, and utility arm pockets."
        Bullets = @("Heavy Duty Flight Nylon & Premium Satin Shells", "Quilted Thermal Lining & Heavy Rib Knit Trim", "Utility Arm Zip Pocket & Leather Pulls", "Custom Chenille Patches & Direct Embroidery")
        Opt1 = "Classic MA-1 Flight Jacket"; Comp1 = "100% Nylon Flight Satin"; GSM1 = "210 - 250 GSM"; Feel1 = "Water resistant, glossy shine"
        Opt2 = "Padded Winter Bomber"; Comp2 = "Nylon Shell / Polyfill Insulation"; GSM2 = "300 - 360 GSM"; Feel2 = "Heavy thermal warmth, structured"
        Opt3 = "Streetwear Satin Bomber"; Comp3 = "100% Polyester Satin"; GSM3 = "180 - 220 GSM"; Feel3 = "Smooth hand-feel, high luster"
        Card1Title = "Classic MA-1 Flight Jacket"; Card1Desc = "Reversible emergency orange quilted lining, heavy brass front zipper, and ribbed sleeve cuffs."
        Card2Title = "Heavy Padded Winter Bomber"; Card2Desc = "Thick polyfill insulation engineered for cold climates with weather-resistant outer shell."
        Card3Title = "Custom Embroidered Satin Bomber"; Card3Desc = "Vintage varsity aesthetic with raglan contrast sleeves, snaps, and chest/back chenille embroidery."
    }

    "baseball-caps-dad-hats.html" = @{
        Title = "Custom Baseball Caps & Dad Hats Manufacturer | Bravane"
        Heading = "Custom <span style=""color: var(--primary);"">Caps & Dad Hats</span>"
        Category = "Streetwear"
        CatFile = "streetwear.html"
        MetaDesc = "Custom 6-panel dad hats, baseball caps, and snapbacks manufactured with custom embroidery, metal buckles, and low 25 MOQ."
        SubHero = "Unstructured cotton twill dad caps and structured 6-panel baseball hats customized with 3D embroidery and custom strap closures."
        AboutHeading = "Premium Custom Headwear & Caps"
        AboutText = "We produce high-grade custom caps from 100% washed cotton twill, wool blends, or performance nylon. Features include custom inner seam tape, woven labels, and brass metal buckles."
        Bullets = @("100% Washed Cotton Twill & Canvas", "3D Puff Embroidery & Flat Stitching", "Brass Buckle, Fabric Strap or Snapback Closures", "Custom Printed Seam Tape & Sweatbands")
        Opt1 = "Unstructured Dad Hat"; Comp1 = "100% Washed Cotton Twill"; GSM1 = "220 - 260 GSM"; Feel1 = "Soft, broken-in relaxed crown"
        Opt2 = "Structured 6-Panel Cap"; Comp2 = "Cotton Twill / Buckram Fusion"; GSM2 = "280 - 320 GSM"; Feel2 = "Firm front panel, shape retaining"
        Opt3 = "Performance Laser-Cut Cap"; Comp3 = "92% Polyester / 8% Elastane"; GSM3 = "160 - 200 GSM"; Feel3 = "Perforated side panels, moisture-wicking"
        Card1Title = "Unstructured Vintage Dad Cap"; Card1Desc = "Low-profile 6-panel crown with curved visor and antique brass slider buckle strap."
        Card2Title = "Structured 3D Embroidered Cap"; Card2Desc = "High-crown buckram reinforced front panels showcasing thick 3D foam embroidery."
        Card3Title = "Perforated Athletic Runner Cap"; Card3Desc = "Laser-vented side panels and lightweight quick-dry fabric built for active training."
    }

    "duffle-gym-bags.html" = @{
        Title = "Custom Duffle Gym Bags Manufacturer | Athletic Holdalls | Bravane"
        Heading = "Custom <span style=""color: var(--primary);"">Duffle Gym Bags</span>"
        Category = "Activewear"
        CatFile = "activewear.html"
        MetaDesc = "Custom duffle bags, gym holdalls, and travel bags manufactured with waterproof cordura polyester, shoe compartments, low 25 MOQ."
        SubHero = "Heavy-duty gym holdalls with dedicated shoe pockets, padded shoulder straps, and custom screen-printed or embroidered branding."
        AboutHeading = "Rugged & Functional Custom Duffle Bags"
        AboutText = "Designed for athletes and travellers, our custom duffle bags feature water-resistant 600D Cordura nylon/polyester, heavy-duty YKK zippers, ventilated shoe tunnels, and wet storage compartments."
        Bullets = @("600D/1000D Cordura Nylon & Water-Resistant Canvas", "Ventilated Shoe Compartment & Wet Pocket", "Padded Adjustable Shoulder Straps & Heavy Handles", "Custom Screen Print, Woven Rubber Badges & Embroidery")
        Opt1 = "Standard Athletic Duffle"; Comp1 = "600D Polyester Ripstop"; GSM1 = "300 - 350 GSM"; Feel1 = "Lightweight, tear-resistant"
        Opt2 = "Heavy Duty Gym Holdall"; Comp2 = "1000D Cordura Nylon"; GSM2 = "450 - 550 GSM"; Feel2 = "Ultra-rugged, industrial strength"
        Opt3 = "Waterproof Travel Duffle"; Comp3 = "Tarpaulin PVC / TPU Laminate"; GSM3 = "500 - 600 GSM"; Feel3 = "100% waterproof sealed seams"
        Card1Title = "Athletic Duffle with Shoe Compartment"; Card1Desc = "Side zip compartment engineered specifically to keep dirty gym shoes separate from clothing."
        Card2Title = "Heavyweight Tactical Gym Holdall"; Card2Desc = "MOLLE webbing attachments, velcro patch panel, and reinforced base panel for heavy gear."
        Card3Title = "Weekender Canvas Travel Duffle"; Card3Desc = "Classic cotton canvas with genuine leather handles and brass zippers for lifestyle luggage."
    }

    "cross-training-shoes.html" = @{
        Title = "Custom Cross-Training Shoes Manufacturer | Athletic Footwear | Bravane"
        Heading = "Custom <span style=""color: var(--primary);"">Cross-Training Shoes</span>"
        Category = "Gymwear"
        CatFile = "gymwear.html"
        MetaDesc = "Custom athletic footwear, cross-training sneakers, and gym shoes manufactured with flat stable soles, knit uppers, low MOQ."
        SubHero = "High-performance training footwear built for lifting stability, agility drills, and versatile gym conditioning."
        AboutHeading = "Custom Athletic & Cross-Training Footwear"
        AboutText = "We manufacture custom footwear engineered with dual-density rubber outsoles, firm heel counters, breathable engineered knit uppers, and wide toe boxes."
        Bullets = @("Engineered Mesh & TPU Reinforced Uppers", "High-Density Rubber Outsoles with Rope-Grip Side Walls", "Firm Flat TPU Heel Counter for Lifter Stability", "Custom Molded EVA Insoles & Branded Heel Tabs")
        Opt1 = "Knit Trainer Shoe"; Comp1 = "Engineered Jacquard Knit / TPU"; GSM1 = "Sole: 65 Shore A"; Feel1 = "Flexible forefoot, breathable upper"
        Opt2 = "Heavy Stability Trainer"; Comp2 = "Microfiber Synthetic Leather / Rubber"; GSM2 = "Sole: 75 Shore A"; Feel2 = "Rigid heel support, durable outer"
        Opt3 = "Lightweight Agility Shoe"; Comp3 = "Breathable Mesh / Lightweight Phylon"; GSM3 = "Sole: 55 Shore A"; Feel3 = "Ultra-responsive, shock absorbing"
        Card1Title = "Versatile Cross-Training Sneaker"; Card1Desc = "Flat stable heel platform for squats combined with flexible forefoot groove for box jumps and sprints."
        Card2Title = "Heavy Lifting Hybrid Shoe"; Card2Desc = "Dual midfoot lockdown strap and rigid heel wrap designed for heavy barbell lifts."
        Card3Title = "Minimalist Barefoot Trainer"; Card3Desc = "Zero-drop sole architecture with wide anatomical toe box for natural foot movement."
    }
}

# Function to update a single file based on product specs
function Update-ProductPage($filePath, $data) {
    if (-not (Test-Path $filePath)) { return }
    $content = Get-Content -Path $filePath -Raw -Encoding UTF8

    # 1. Update Title & Meta Tags
    $content = [regex]::Replace($content, "<title>.*?</title>", "<title>$($data.Title)</title>")
    $content = [regex]::Replace($content, '<meta name="description"[\s\S]*?content="[^"]*" />', "<meta name=""description""`n    content=""$($data.MetaDesc)"" />")
    $content = [regex]::Replace($content, '<meta property="og:title"[\s\S]*?content="[^"]*" />', "<meta property=""og:title"" content=""$($data.Title)"" />")
    $content = [regex]::Replace($content, '<meta property="og:description"[\s\S]*?content="[^"]*" />', "<meta property=""og:description"" content=""$($data.MetaDesc)"" />")

    # 2. Update Hero & Subhero
    $content = [regex]::Replace($content, '<h1[^>]*>[\s\S]*?</h1>', "<h1 style=""font-size: clamp(3rem, 6vw, 4.5rem);"">$($data.Heading)</h1>")
    $content = [regex]::Replace($content, '(<h1[^>]*>[\s\S]*?</h1>\s*<p[^>]*>)([\s\S]*?)(</p>)', "${1}$($data.SubHero)${3}")

    # 3. Update About Section
    $content = [regex]::Replace($content, '<h2>The Perfect Tee for Your Brand</h2>', "<h2>$($data.AboutHeading)</h2>")
    $content = [regex]::Replace($content, '<h2>The Perfect T-Shirt for Your Brand</h2>', "<h2>$($data.AboutHeading)</h2>")
    $content = [regex]::Replace($content, '<h2>The Perfect Heavyweight Hoodie for Your Brand</h2>', "<h2>$($data.AboutHeading)</h2>")
    
    $content = [regex]::Replace($content, 'A high-quality t-shirt is the foundation of any successful streetwear label[\s\S]*?tech packs and specific measurements\.', "$($data.AboutText)")
    $content = [regex]::Replace($content, 'A high-quality hoodie is the hero piece of any apparel brand[\s\S]*?tech packs and specific measurements\.', "$($data.AboutText)")

    # 4. Update Bullet Points
    $b1 = $data.Bullets[0]; $b2 = $data.Bullets[1]; $b3 = $data.Bullets[2]; $b4 = $data.Bullets[3]
    $bulletPattern = '(<ul style="list-style: none; display: flex; flex-direction: column; gap: var\(--sp-2\);">)[\s\S]*?(</ul>)'
    $newBullets = "<ul style=""list-style: none; display: flex; flex-direction: column; gap: var(--sp-2);"">`n" +
                  "            <li><i class=""fas fa-check-circle"" style=""color: var(--primary); margin-right: 8px;""></i> $b1</li>`n" +
                  "            <li><i class=""fas fa-check-circle"" style=""color: var(--primary); margin-right: 8px;""></i> $b2</li>`n" +
                  "            <li><i class=""fas fa-check-circle"" style=""color: var(--primary); margin-right: 8px;""></i> $b3</li>`n" +
                  "            <li><i class=""fas fa-check-circle"" style=""color: var(--primary); margin-right: 8px;""></i> $b4</li>`n" +
                  "          </ul>"
    $content = [regex]::Replace($content, $bulletPattern, $newBullets)

    # 5. Update Table Options & Specifications
    $tablePattern = '<tbody>[\s\S]*?</tbody>'
    $newTable = "<tbody>`n" +
                "            <tr>`n" +
                "              <td style=""padding: var(--sp-3); border-bottom: 1px solid var(--border);"">$($data.Opt1)</td>`n" +
                "              <td style=""padding: var(--sp-3); border-bottom: 1px solid var(--border);"">$($data.Comp1)</td>`n" +
                "              <td style=""padding: var(--sp-3); border-bottom: 1px solid var(--border);"">$($data.GSM1)</td>`n" +
                "              <td style=""padding: var(--sp-3); border-bottom: 1px solid var(--border);"">$($data.Feel1)</td>`n" +
                "            </tr>`n" +
                "            <tr>`n" +
                "              <td style=""padding: var(--sp-3); border-bottom: 1px solid var(--border);"">$($data.Opt2)</td>`n" +
                "              <td style=""padding: var(--sp-3); border-bottom: 1px solid var(--border);"">$($data.Comp2)</td>`n" +
                "              <td style=""padding: var(--sp-3); border-bottom: 1px solid var(--border);"">$($data.GSM2)</td>`n" +
                "              <td style=""padding: var(--sp-3); border-bottom: 1px solid var(--border);"">$($data.Feel2)</td>`n" +
                "            </tr>`n" +
                "            <tr>`n" +
                "              <td style=""padding: var(--sp-3);"">$($data.Opt3)</td>`n" +
                "              <td style=""padding: var(--sp-3);"">$($data.Comp3)</td>`n" +
                "              <td style=""padding: var(--sp-3);"">$($data.GSM3)</td>`n" +
                "              <td style=""padding: var(--sp-3);"">$($data.Feel3)</td>`n" +
                "            </tr>`n" +
                "          </tbody>"
    $content = [regex]::Replace($content, $tablePattern, $newTable)

    # 6. Update Fit & Style Cards Titles + Descriptions
    $cName = $filePath.Replace(".html","").Replace("-"," ")
    $cNameCap = (Get-Culture).TextInfo.ToTitleCase($cName)
    $content = [regex]::Replace($content, '<h2>.*? Fits & Styles</h2>', "<h2>$cNameCap Fits & Styles</h2>")

    # Card 1
    $content = [regex]::Replace($content, '<h3[^>]*>Heavyweight Classic</h3>', "<h3 style=""font-size: 1.5rem; margin-bottom: var(--sp-2);"">$($data.Card1Title)</h3>")
    $content = [regex]::Replace($content, '<h3[^>]*>Classic Crop Tops</h3>', "<h3 style=""font-size: 1.5rem; margin-bottom: var(--sp-2);"">$($data.Card1Title)</h3>")
    $content = [regex]::Replace($content, '<h3[^>]*>Relaxed Crop Tops</h3>', "<h3 style=""font-size: 1.5rem; margin-bottom: var(--sp-2);"">$($data.Card1Title)</h3>")
    $content = [regex]::Replace($content, 'Dropped shoulders, relaxed body, and slightly elongated sleeves for the quintessential modern streetwear look\.', "$($data.Card1Desc)")

    # Card 2
    $content = [regex]::Replace($content, '<h3[^>]*>Oversized Fit</h3>', "<h3 style=""font-size: 1.5rem; margin-bottom: var(--sp-2);"">$($data.Card2Title)</h3>")
    $content = [regex]::Replace($content, '<h3[^>]*>Performance Crop Tops</h3>', "<h3 style=""font-size: 1.5rem; margin-bottom: var(--sp-2);"">$($data.Card2Title)</h3>")
    $content = [regex]::Replace($content, 'Wide body paired with a slightly cropped length\. Perfect for pairing with high-waisted bottoms and layering\.', "$($data.Card2Desc)")

    # Card 3
    $content = [regex]::Replace($content, '<h3[^>]*>Boxy Fit</h3>', "<h3 style=""font-size: 1.5rem; margin-bottom: var(--sp-2);"">$($data.Card3Title)</h3>")
    $content = [regex]::Replace($content, '<h3[^>]*>Standard Crop Tops</h3>', "<h3 style=""font-size: 1.5rem; margin-bottom: var(--sp-2);"">$($data.Card3Title)</h3>")
    $content = [regex]::Replace($content, 'A standard, structured retail fit\. Tailored slightly through the body for a clean and timeless aesthetic\.', "$($data.Card3Desc)")

    [System.IO.File]::WriteAllText($filePath, $content, [System.Text.Encoding]::UTF8)
    Write-Host "Successfully updated $filePath"
}

# Run specifically mapped items first
foreach ($key in $productData.Keys) {
    Update-ProductPage -filePath $key -data $productData[$key]
}

# Generic fallback transformer for any remaining product pages with copy-pasted t-shirt text
Get-ChildItem -Path "." -Filter "*.html" | ForEach-Object {
    $file = $_.Name
    if ($file -match "^(index|about|services|products|blog|contact|streetwear|sportswear|gymwear|activewear|workwear)\.html$") { return }

    $raw = Get-Content -Path $file -Raw -Encoding UTF8
    if ($raw -match "heavyweight jersey cotton \(200-280 GSM\)" -or $raw -match "A high-quality t-shirt is the foundation") {
        $pName = $file.Replace(".html","").Replace("-"," ")
        $pNameCap = (Get-Culture).TextInfo.ToTitleCase($pName)
        
        Write-Host "Applying dynamic transformation for $file ($pNameCap)"

        $raw = [regex]::Replace($raw, 'engineered for modern brands\. We specialize in heavyweight jersey cotton \(200-280 GSM\), oversized fits, boxy cuts, and drop-shoulder silhouettes\.', "custom-manufactured to your exact specifications. High-durability fabrics, precision stitching, custom branding, and low 25 MOQ.")
        $raw = [regex]::Replace($raw, 'A high-quality t-shirt is the foundation of any successful streetwear label\. We don''t use blanks\. Every t-shirt we manufacture is cut and sewn from scratch based on your tech packs and specific measurements\.', "We specialize in full cut-and-sew manufacturing for $pName. Every piece is built to order using premium fabrics, custom dyes, and tailored fittings based on your tech packs.")
        
        $raw = [regex]::Replace($raw, 'Classic T-Shirt', "Standard $pNameCap")
        $raw = [regex]::Replace($raw, 'Heavyweight Classic', "Heavyweight $pNameCap")
        $raw = [regex]::Replace($raw, 'Oversized Fit', "Relaxed Fit $pNameCap")
        $raw = [regex]::Replace($raw, 'Boxy Fit', "Performance $pNameCap")

        [System.IO.File]::WriteAllText($file, $raw, [System.Text.Encoding]::UTF8)
    }
}

Write-Host "Completed full content update scan across all HTML product pages."
