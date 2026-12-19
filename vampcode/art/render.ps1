using namespace System.Drawing
using namespace System.Drawing.Drawing2D
using namespace System.Drawing.Imaging
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
[xml]$svg = Get-Content "$PSScriptRoot/vampcode.svg" -Raw
$black = [ColorTranslator]::FromHtml($svg.svg.rect.fill)
$red = [SolidBrush]::new([ColorTranslator]::FromHtml($svg.svg.path.fill))
[PointF[]]$points = [regex]::Matches($svg.svg.path.d,'(\d+) (\d+)') | ForEach-Object { [PointF]::new($_.Groups[1].Value,$_.Groups[2].Value) }
function New-ArtCanvas($w,$h) {
  $script:canvas = [Bitmap]::new($w,$h)
  $script:g = [Graphics]::FromImage($canvas)
  $g.SmoothingMode = 'AntiAlias'
  $g.PixelOffsetMode = 'HighQuality'
  $g.TextRenderingHint = 'AntiAliasGridFit'
}
function Show-Mark($x,$y,$size) {
  $g.TranslateTransform($x,$y)
  $g.ScaleTransform(($size/128),($size/128))
  $g.FillPolygon($red,$points)
  $g.ResetTransform()
}
$tile = [GraphicsPath]::new()
$tile.AddArc(0,0,52,52,180,90)
$tile.AddArc(76,0,52,52,270,90)
$tile.AddArc(76,76,52,52,0,90)
$tile.AddArc(0,76,52,52,90,90)
$tile.CloseFigure()
$sizes = @(16,20,24,32,40,48,64,96,128,256)
$ico = [IO.BinaryWriter]::new([IO.File]::Create("$PSScriptRoot/vampcode.ico"))
$ico.Write([int16]0)
$ico.Write([int16]1)
$ico.Write([int16]$sizes.Count)
$offset = 6 + 16 * $sizes.Count
foreach ($size in ($sizes + 512)) {
  New-ArtCanvas $size $size
  $g.ScaleTransform(($size/128),($size/128))
  $g.FillPath([SolidBrush]::new($black),$tile)
  $g.FillPolygon($red,$points)
  $g.Dispose()
  if ($size -eq 512) {
    $canvas.Save("$PSScriptRoot/vampcode.png",[ImageFormat]::Png)
  } else {
    $png = [IO.MemoryStream]::new()
    if ($size -eq 256) {
      $canvas.Save($png,[ImageFormat]::Png)
    } else {
      $raw = [IO.BinaryWriter]::new($png)
      foreach ($n in @(40,$size,($size*2),2097153,0,($size*$size*4),0,0,0,0)) { $raw.Write([int32]$n) }
      $mask = [byte[]]::new([Math]::Ceiling($size/32)*4*$size)
      for ($y=0; $y -lt $size; $y++) {
        for ($x=0; $x -lt $size; $x++) {
          $pixel = $canvas.GetPixel($x,($size-1-$y))
          $raw.Write($pixel.ToArgb())
          if ($pixel.A -eq 0) {
            $index = $y*$mask.Length/$size + [Math]::Floor($x/8)
            $mask[$index] = $mask[$index] -bor (128 -shr ($x%8))
          }
        }
      }
      $raw.Write($mask)
    }
    $ico.Write([byte[]]@(($size%256),($size%256),0,0))
    $ico.Write([int16]1)
    $ico.Write([int16]32)
    $ico.Write([int32]$png.Length)
    $ico.Write([int32]$offset)
    $position = $ico.BaseStream.Position
    $ico.BaseStream.Position = $offset
    $ico.Write($png.ToArray())
    $offset += $png.Length
    $ico.BaseStream.Position = $position
    $png.Dispose()
  }
  $canvas.Dispose()
}
$ico.Dispose()
function Save-Panel($name) {
  $g.Dispose()
  $bmp = $canvas.Clone([Rectangle]::new(0,0,$canvas.Width,$canvas.Height),[PixelFormat]::Format24bppRgb)
  $bmp.Save("$PSScriptRoot/$name.bmp",[ImageFormat]::Bmp)
  $bmp.Dispose()
  $canvas.Dispose()
}
New-ArtCanvas 150 57
$g.Clear($black)
Show-Mark 50 4 50
Save-Panel header
New-ArtCanvas 164 314
$g.Clear($black)
Show-Mark 29 45 106
$font = [Font]::new('Segoe UI',23,[FontStyle]::Bold,[GraphicsUnit]::Pixel)
$fmt = [StringFormat]::new()
$fmt.Alignment = 'Center'
$g.DrawString('Vampcode',$font,[Brushes]::White,[PointF]::new(82,147),$fmt)
foreach($i in 0..7) {
  $pen = [Pen]::new([Color]::FromArgb((28+27*$i),$red.Color),1.4)
  $y = 178 + $i*10
  $g.DrawLines($pen,[Point[]]@([Point]::new(-1,$y),[Point]::new(82,($y+132)),[Point]::new(165,$y)))
  $pen.Dispose()
}
Save-Panel sidebar
$red.Dispose()
$font.Dispose()
$fmt.Dispose()
$tile.Dispose()
