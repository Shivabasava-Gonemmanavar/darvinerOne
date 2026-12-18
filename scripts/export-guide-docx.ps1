param(
  [string]$Source = (Join-Path $PSScriptRoot "..\docs\project-guide.md"),
  [string]$Destination = (Join-Path $PSScriptRoot "..\docs\project-guide.docx")
)

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.IO.Compression.FileSystem

function Escape-Xml([string]$Value) {
  return [System.Security.SecurityElement]::Escape($Value)
}

function New-Run([string]$Text, [string]$Kind = "") {
  $escaped = Escape-Xml $Text
  $properties = switch ($Kind) {
    "bold" { "<w:b/>" }
    "italic" { "<w:i/>" }
    "code" { '<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/><w:color w:val="334155"/>' }
    default { "" }
  }
  $preserve = if ($Text.StartsWith(" ") -or $Text.EndsWith(" ")) { ' xml:space="preserve"' } else { "" }
  return "<w:r><w:rPr>$properties</w:rPr><w:t$preserve>$escaped</w:t></w:r>"
}

function Convert-Inline([string]$Text) {
  $pattern = '\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*'
  $builder = [System.Text.StringBuilder]::new()
  $cursor = 0
  foreach ($match in [regex]::Matches($Text, $pattern)) {
    if ($match.Index -gt $cursor) {
      [void]$builder.Append((New-Run $Text.Substring($cursor, $match.Index - $cursor)))
    }
    $token = $match.Value
    if ($token.StartsWith("[")) {
      $link = [regex]::Match($token, '^\[([^\]]+)\]\(([^)]+)\)$')
      [void]$builder.Append((New-Run ($link.Groups[1].Value + " - " + $link.Groups[2].Value)))
    } elseif ($token.StartsWith("**")) {
      [void]$builder.Append((New-Run $token.Substring(2, $token.Length - 4) "bold"))
    } elseif ($token.StartsWith('`')) {
      [void]$builder.Append((New-Run $token.Substring(1, $token.Length - 2) "code"))
    } else {
      [void]$builder.Append((New-Run $token.Substring(1, $token.Length - 2) "italic"))
    }
    $cursor = $match.Index + $match.Length
  }
  if ($cursor -lt $Text.Length) {
    [void]$builder.Append((New-Run $Text.Substring($cursor)))
  }
  return $builder.ToString()
}

function New-Paragraph([string]$Text, [string]$Style = "Normal", [string]$ExtraProperties = "") {
  $runs = Convert-Inline $Text
  return "<w:p><w:pPr><w:pStyle w:val=`"$Style`"/>$ExtraProperties</w:pPr>$runs</w:p>"
}

function New-Table([string[]]$Rows) {
  $cellsByRow = foreach ($row in $Rows) {
    ,@($row.Trim().Trim('|').Split('|') | ForEach-Object { $_.Trim() })
  }
  $columnCount = ($cellsByRow | ForEach-Object { $_.Count } | Measure-Object -Maximum).Maximum
  if (-not $columnCount) { return "" }
  $totalWidth = 9360
  $columnWidth = [math]::Floor($totalWidth / $columnCount)
  $grid = ($cellsByRow[0] | ForEach-Object { "<w:gridCol w:w=`"$columnWidth`"/>" }) -join ""
  $xml = [System.Text.StringBuilder]::new()
  [void]$xml.Append("<w:tbl><w:tblPr><w:tblStyle w:val=`"TableGrid`"/><w:tblW w:w=`"$totalWidth`" w:type=`"dxa`"/><w:tblCellMar><w:top w:w=`"90`" w:type=`"dxa`"/><w:left w:w=`"100`" w:type=`"dxa`"/><w:bottom w:w=`"90`" w:type=`"dxa`"/><w:right w:w=`"100`" w:type=`"dxa`"/></w:tblCellMar></w:tblPr><w:tblGrid>$grid</w:tblGrid>")
  for ($rowIndex = 0; $rowIndex -lt $cellsByRow.Count; $rowIndex++) {
    [void]$xml.Append("<w:tr>")
    for ($column = 0; $column -lt $columnCount; $column++) {
      $value = if ($column -lt $cellsByRow[$rowIndex].Count) { $cellsByRow[$rowIndex][$column] } else { "" }
      $shade = if ($rowIndex -eq 0) { '<w:shd w:fill="E8EDF8"/>' } else { "" }
      $bold = if ($rowIndex -eq 0) { "bold" } else { "" }
      $cellRuns = if ($bold) { New-Run $value $bold } else { Convert-Inline $value }
      [void]$xml.Append("<w:tc><w:tcPr><w:tcW w:w=`"$columnWidth`" w:type=`"dxa`"/>$shade</w:tcPr><w:p><w:pPr><w:spacing w:after=`"40`"/></w:pPr>$cellRuns</w:p></w:tc>")
    }
    [void]$xml.Append("</w:tr>")
  }
  [void]$xml.Append("</w:tbl><w:p/>")
  return $xml.ToString()
}

$lines = Get-Content -LiteralPath $Source -Encoding UTF8
$body = [System.Text.StringBuilder]::new()
$codeLines = [System.Collections.Generic.List[string]]::new()
$tableLines = [System.Collections.Generic.List[string]]::new()
$inCode = $false
$codeLanguage = ""

for ($i = 0; $i -lt $lines.Count; $i++) {
  $line = [string]$lines[$i]
  if ($line -match '^```(.*)$') {
    if (-not $inCode) {
      $inCode = $true
      $codeLanguage = $Matches[1].Trim()
      $codeLines.Clear()
    } else {
      if ($codeLanguage -eq "mermaid") {
        $joined = $codeLines -join " "
        if ($joined -match 'flowchart') {
          [void]$body.Append((New-Paragraph "Browser UI -> React API client -> Vercel API function (production) or Vite proxy (local) -> Express middleware and routes -> validation and role checks -> MySQL pool and transaction -> TiDB over TLS" "DiagramText"))
          [void]$body.Append((New-Paragraph "API responses return through the same path to update the browser UI. The frontend and API share one origin in production." "Caption"))
        } else {
          [void]$body.Append((New-Paragraph "Database relationship map:" "Heading3"))
          [void]$body.Append((New-Paragraph "employees -> sessions, attendance, leaves, payslips, tickets, and PDF uploads; employees.manager_id points back to employees.id." "DiagramText"))
          [void]$body.Append((New-Paragraph "pdf_uploads -> pdf_upload_chunks; leaves.document_upload_id and payslips.document_upload_id point to retained PDF uploads." "DiagramText"))
        }
      } else {
        foreach ($codeLine in $codeLines) {
          $text = if ($codeLine.Length) { $codeLine } else { " " }
          $r = New-Run $text "code"
          [void]$body.Append("<w:p><w:pPr><w:pStyle w:val=`"CodeBlock`"/></w:pPr>$r</w:p>")
        }
        [void]$body.Append("<w:p/>")
      }
      $inCode = $false
      $codeLanguage = ""
      $codeLines.Clear()
    }
    continue
  }
  if ($inCode) { $codeLines.Add($line); continue }

  if ($line -match '^\s*\|.*\|\s*$') {
    $tableLines.Add($line)
    continue
  } elseif ($tableLines.Count) {
    $validRows = @($tableLines | Where-Object { $_ -notmatch '^\s*\|\s*:?-{2,}' })
    [void]$body.Append((New-Table $validRows))
    $tableLines.Clear()
  }

  if (-not $line.Trim()) { continue }
  if ($line -match '^---+$') { [void]$body.Append('<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="D7DDEA"/></w:pBdr></w:pPr></w:p>'); continue }
  if ($line -match '^(#{1,3})\s+(.*)$') {
    $level = $Matches[1].Length
    $style = switch ($level) { 1 { "Heading1" } 2 { "Heading2" } default { "Heading3" } }
    [void]$body.Append((New-Paragraph $Matches[2] $style))
    continue
  }
  if ($line -match '^>\s?(.*)$') {
    [void]$body.Append((New-Paragraph $Matches[1] "Quote"))
    continue
  }
  if ($line -match '^\s*-\s+(.*)$') {
    [void]$body.Append((New-Paragraph ("-  " + $Matches[1]) "ListParagraph"))
    continue
  }
  if ($line -match '^\s*\d+\.\s+(.*)$') {
    [void]$body.Append((New-Paragraph $Matches[0].Trim() "ListParagraph"))
    continue
  }
  [void]$body.Append((New-Paragraph $line "Normal"))
}
if ($tableLines.Count) {
  $validRows = @($tableLines | Where-Object { $_ -notmatch '^\s*\|\s*:?-{2,}' })
  [void]$body.Append((New-Table $validRows))
}
if ($inCode) { throw "The Markdown document ends inside a fenced code block." }

$styles = @'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
 <w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Aptos" w:hAnsi="Aptos"/><w:sz w:val="20"/><w:lang w:val="en-US"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="110" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
 <w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:rPr><w:color w:val="172033"/></w:rPr></w:style>
 <w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:before="120" w:after="240"/></w:pPr><w:rPr><w:rFonts w:ascii="Aptos Display" w:hAnsi="Aptos Display"/><w:b/><w:color w:val="3730A3"/><w:sz w:val="36"/></w:rPr></w:style>
 <w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="360" w:after="160"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:color w:val="3730A3"/><w:sz w:val="30"/></w:rPr></w:style>
 <w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="260" w:after="120"/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:color w:val="334155"/><w:sz w:val="24"/></w:rPr></w:style>
 <w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="200" w:after="80"/><w:outlineLvl w:val="2"/></w:pPr><w:rPr><w:b/><w:color w:val="4F46E5"/><w:sz w:val="21"/></w:rPr></w:style>
 <w:style w:type="paragraph" w:styleId="ListParagraph"><w:name w:val="List Paragraph"/><w:basedOn w:val="Normal"/><w:pPr><w:ind w:left="360"/><w:spacing w:after="55"/></w:pPr></w:style>
 <w:style w:type="paragraph" w:styleId="Quote"><w:name w:val="Quote"/><w:basedOn w:val="Normal"/><w:pPr><w:ind w:left="240" w:right="240"/><w:pBdr><w:left w:val="single" w:sz="18" w:space="8" w:color="6366F1"/></w:pBdr><w:shd w:fill="F3F4F6"/></w:pPr><w:rPr><w:color w:val="475569"/><w:i/></w:rPr></w:style>
 <w:style w:type="paragraph" w:styleId="CodeBlock"><w:name w:val="Code Block"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="20"/><w:ind w:left="180"/><w:shd w:fill="F1F5F9"/></w:pPr><w:rPr><w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/><w:sz w:val="17"/><w:color w:val="334155"/></w:rPr></w:style>
 <w:style w:type="paragraph" w:styleId="DiagramText"><w:name w:val="Diagram Text"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:before="90" w:after="150"/><w:ind w:left="180" w:right="180"/><w:shd w:fill="EEF2FF"/><w:jc w:val="center"/></w:pPr><w:rPr><w:b/><w:color w:val="3730A3"/></w:rPr></w:style>
 <w:style w:type="paragraph" w:styleId="Caption"><w:name w:val="Caption"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="160"/></w:pPr><w:rPr><w:i/><w:color w:val="697386"/><w:sz w:val="18"/></w:rPr></w:style>
 <w:style w:type="table" w:styleId="TableGrid"><w:name w:val="Table Grid"/><w:tblPr><w:tblBorders><w:top w:val="single" w:sz="4" w:color="CBD2E1"/><w:left w:val="single" w:sz="4" w:color="CBD2E1"/><w:bottom w:val="single" w:sz="4" w:color="CBD2E1"/><w:right w:val="single" w:sz="4" w:color="CBD2E1"/><w:insideH w:val="single" w:sz="4" w:color="D8DDE8"/><w:insideV w:val="single" w:sz="4" w:color="D8DDE8"/></w:tblBorders></w:tblPr></w:style>
</w:styles>
'@

$contentTypes = @'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>
'@
$rootRels = @'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>
'@
$documentRels = @'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>
'@
$document = @"
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>$($body.ToString())<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1080" w:right="1080" w:bottom="1080" w:left="1080" w:header="540" w:footer="540" w:gutter="0"/></w:sectPr></w:body></w:document>
"@

$temp = Join-Path ([System.IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString("N"))
$null = New-Item -ItemType Directory -Path (Join-Path $temp "word\_rels") -Force
$null = New-Item -ItemType Directory -Path (Join-Path $temp "_rels") -Force
$utf8 = [System.Text.UTF8Encoding]::new($false)
[System.IO.File]::WriteAllText((Join-Path $temp "[Content_Types].xml"), $contentTypes, $utf8)
[System.IO.File]::WriteAllText((Join-Path $temp "_rels\.rels"), $rootRels, $utf8)
[System.IO.File]::WriteAllText((Join-Path $temp "word\document.xml"), $document, $utf8)
[System.IO.File]::WriteAllText((Join-Path $temp "word\styles.xml"), $styles, $utf8)
[System.IO.File]::WriteAllText((Join-Path $temp "word\_rels\document.xml.rels"), $documentRels, $utf8)

$destinationPath = [System.IO.Path]::GetFullPath($Destination)
if (Test-Path -LiteralPath $destinationPath) { Remove-Item -LiteralPath $destinationPath -Force }
[System.IO.Compression.ZipFile]::CreateFromDirectory($temp, $destinationPath)
Remove-Item -LiteralPath $temp -Recurse -Force
Write-Output "Created $destinationPath"
