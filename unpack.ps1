$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$root=[IO.Path]::GetFullPath($env:GL_STAGE)
$stream=[IO.File]::OpenRead($env:GL_ARCHIVE)
try {
 if ([BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash($stream)).Replace('-','') -ne $env:GL_SHA) {throw 'Checksum mismatch'}
 $stream.Position=0
 $zip=[IO.Compression.ZipArchive]::new($stream,[IO.Compression.ZipArchiveMode]::Read)
 $total=0L
 foreach ($entry in $zip.Entries) {
  $total+=$entry.Length
  if ($total -gt 2GB -or $zip.Entries.Count -gt 20000) {throw 'Archive too large'}
  $name=$entry.FullName.Replace('\','/')
  if ($name -match '(^/|:|(^|/)\.{1,2}(/|$)|[. ](/|$))') {throw 'Invalid path'}
  $target=[IO.Path]::GetFullPath([IO.Path]::Combine($root,$name))
  if (!$target.StartsWith($root+'\',[StringComparison]::OrdinalIgnoreCase)) {throw 'Outside destination'}
  if ($name.EndsWith('/')) {continue}
  [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($target))|Out-Null
  [IO.Compression.ZipFileExtensions]::ExtractToFile($entry,$target,$false)
 }
} finally {
 if ($zip) {$zip.Dispose()}
 $stream.Dispose()
}
