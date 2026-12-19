param(
  [Parameter(Mandatory)][string] $OutputDirectory
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$size = [Drawing.Size]::new(164,314)
$destination = [IO.Directory]::CreateDirectory([IO.Path]::GetFullPath($OutputDirectory))
function color($a,$r,$g,$b) { [Drawing.Color]::FromArgb($a,$r,$g,$b) }
function pen($a,$r,$g,$b,$w=1) { [Drawing.Pen]::new((color $a $r $g $b),$w) }
function fill($a,$r,$g,$b) { [Drawing.SolidBrush]::new((color $a $r $g $b)) }
$font = [Drawing.Font]::new('Segoe UI',10,[Drawing.FontStyle]::Bold,[Drawing.GraphicsUnit]::Pixel)
$smallFont = [Drawing.Font]::new('Segoe UI',9,[Drawing.FontStyle]::Regular,[Drawing.GraphicsUnit]::Pixel)
try {
  for ($i=0; $i -lt 16; $i++) {
    $t = 2 * [Math]::PI * $i / 16
    $bmp = [Drawing.Bitmap]::new($size.Width,$size.Height,[Drawing.Imaging.PixelFormat]::Format24bppRgb)
    $g = [Drawing.Graphics]::FromImage($bmp)
    $ink = [Collections.Generic.List[IDisposable]]::new()
    try {
      $g.SmoothingMode = [Drawing.Drawing2D.SmoothingMode]::AntiAlias
      $g.TextRenderingHint = [Drawing.Text.TextRenderingHint]::AntiAliasGridFit
      $bg = [Drawing.Drawing2D.LinearGradientBrush]::new([Drawing.Rectangle]::new(0,0,164,314),(color 255 34 11 21),(color 255 10 8 13),72)
      $ink.Add($bg)
      $g.FillRectangle($bg,0,0,164,314)
      $edge = pen 135 97 43 57
      $grid = pen 38 149 73 87
      $ink.Add($edge); $ink.Add($grid)
      $g.DrawRectangle($edge,7,7,149,299)
      for ($x=20; $x -lt 155; $x+=16) { $g.DrawLine($grid,$x,75,$x,234) }
      for ($y=76; $y -lt 235; $y+=16) { $g.DrawLine($grid,8,$y,155,$y) }
      $glowPath = [Drawing.Drawing2D.GraphicsPath]::new()
      $ink.Add($glowPath)
      $glowPath.AddEllipse(11,85,142,132)
      $glow = [Drawing.Drawing2D.PathGradientBrush]::new($glowPath)
      $ink.Add($glow)
      $glow.CenterColor = color ([int](115 + 28*[Math]::Sin($t))) 172 18 53
      $glow.SurroundColors = [Drawing.Color[]]@((color 0 172 18 53))
      $g.FillPath($glow,$glowPath)
      $ring = pen 132 204 56 82
      $arc = pen 218 251 94 119 1.2
      $ink.Add($ring);$ink.Add($arc)
      $g.DrawEllipse($ring,22,114,120,64)
      $g.DrawArc($arc,22,114,120,64,($i*22.5),58)
      $star = fill 235 255 162 170
      $ink.Add($star)
      $g.FillEllipse($star,[single](80.5+60*[Math]::Cos($t)),[single](144.5+32*[Math]::Sin($t)),3,3)
      $fang = [Drawing.Drawing2D.GraphicsPath]::new()
      $ink.Add($fang)
      $points = @('12,22','49,32','64,74','79,32','116,22','94,82','94,53','64,111','34,53','34,82') | ForEach-Object {
        $p = $_.Split(',')
        [Drawing.PointF]::new((82+(.72*([int]$p[0]-64))),(146+(.72*([int]$p[1]-64))))
      }
      $fang.AddPolygon([Drawing.PointF[]]$points)
      $crest = [Drawing.Drawing2D.LinearGradientBrush]::new([Drawing.Rectangle]::new(43,110,78,73),(color 255 255 95 113),(color 255 207 11 47),80)
      $outline = pen 225 255 116 133
      $ink.Add($crest); $ink.Add($outline)
      $g.FillPath($crest,$fang); $g.DrawPath($outline,$fang)
      $strong = fill 255 245 219 224
      $muted = fill 255 194 139 155
      $ink.Add($strong); $ink.Add($muted)
      $g.DrawString('V A M P C O D E',$font,$strong,17,22)
      $g.DrawString('W I N D O W S   S E T U P',$smallFont,$muted,17,39)
      $g.DrawLine($edge,17,261,147,261)
      $g.DrawString('S E T U P   P R E V I E W',$smallFont,$muted,17,275)
      $bmp.Save((Join-Path $destination.FullName ('frame{0:D2}.bmp' -f $i)),[Drawing.Imaging.ImageFormat]::Bmp)
    } finally {
      foreach ($resource in $ink) { $resource.Dispose() }
      $g.Dispose()
      $bmp.Dispose()
    }
  }
} finally {
  $font.Dispose()
  $smallFont.Dispose()
}

