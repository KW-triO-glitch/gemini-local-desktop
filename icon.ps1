Add-Type -AssemblyName System.Drawing
$stream=[IO.File]::Create("$PSScriptRoot\app.ico")
$writer=[IO.BinaryWriter]::new($stream)
$sizes=16,32,48,64,128,256
$writer.Write([uint16]0);$writer.Write([uint16]1);$writer.Write([uint16]$sizes.Count)
$offset=6+16*$sizes.Count
$images=[Collections.Generic.List[byte[]]]::new()
foreach($n in $sizes){
 $bmp=[Drawing.Bitmap]::new($n,$n)
 $g=[Drawing.Graphics]::FromImage($bmp)
 $g.SmoothingMode="AntiAlias"
 $g.ScaleTransform($n/256,$n/256)
 $g.FillEllipse([Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml('#192e37')),3,3,250,250)
 $path=[Drawing.Drawing2D.GraphicsPath]::new()
 $path.AddBezier(128,24,139,92,164,117,232,128)
 $path.AddBezier(232,128,164,139,139,164,128,232)
 $path.AddBezier(128,232,117,164,92,139,24,128)
 $path.AddBezier(24,128,92,117,117,92,128,24)
 $g.FillPath([Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml('#94ead4')),$path)
 $g.Dispose()
 $data=[IO.MemoryStream]::new()
 $bmp.Save($data,[Drawing.Imaging.ImageFormat]::Png)
 $images.Add($data.ToArray());$bmp.Dispose()
 $writer.Write([byte]($n%256));$writer.Write([byte]($n%256));$writer.Write([uint16]0);$writer.Write([uint16]1);$writer.Write([uint16]32)
 $writer.Write([int]$data.Length);$writer.Write([int]$offset);$offset+=$data.Length
}
foreach($image in $images){$writer.Write($image)}
$writer.Close()
