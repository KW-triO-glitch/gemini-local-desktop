param([switch]$Rollback,[switch]$VerifyOnly,[switch]$LocalOnly)
$ErrorActionPreference='Stop'
$base=Join-Path $env:LOCALAPPDATA 'Gemini Local Desktop'
$name='Gemini Local Desktop.exe'
$src=Join-Path $PSScriptRoot 'release-1.0-rc5'
$manifest=Join-Path $PSScriptRoot 'release-1.0-rc5.sha256.json'
function Test-ReleaseFiles([string]$Folder){
 $list=Get-Content -LiteralPath $manifest -Raw -Encoding UTF8|ConvertFrom-Json
 if(!$list.Count){throw 'Empty release'}
 foreach($f in $list){
  if($f.path -match '(^[\\/]|:|(^|[\\/])\.\.([\\/]|$))'){throw 'Invalid path'}
  $p=Join-Path $Folder $f.path
  if((Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash -ne $f.hash){throw "Checksum mismatch: $p"}
 }
}
$links=@((Join-Path $PSScriptRoot 'Gemini Local Desktop.lnk'))
if(!$LocalOnly){
 $links=@((Join-Path ([Environment]::GetFolderPath('Programs')) 'Gemini Local Desktop.lnk'),(Join-Path ([Environment]::GetFolderPath('DesktopDirectory')) 'Gemini Local Desktop.lnk'))
}
$ws=New-Object -ComObject WScript.Shell
$previous=Join-Path $base 'previous.txt'
if($Rollback){
 $dest=Get-Content -LiteralPath $previous -Encoding UTF8 -TotalCount 1
 if(!$dest -or !(Test-Path -LiteralPath (Join-Path $dest $name) -PathType Leaf)){throw 'Previous version unavailable'}
}else{
 Test-ReleaseFiles $src
 if($VerifyOnly){Write-Output 'Release verified';return}
 $dest=$src
 if(!$LocalOnly){
  $dest=Join-Path $base ('1.0-rc5-'+[guid]::NewGuid().ToString('N').Substring(0,8))
  New-Item -ItemType Directory -Path $dest -Force|Out-Null
  Get-ChildItem -LiteralPath $src -Force|ForEach-Object { Copy-Item -LiteralPath $_.FullName -Destination $dest -Recurse -Force }
  Test-ReleaseFiles $dest
 }
}
if(!$LocalOnly){
 $old=if(Test-Path -LiteralPath $links[0]){$ws.CreateShortcut($links[0]).TargetPath}else{Join-Path $PSScriptRoot 'release-1.0-rc3\Gemini Local Desktop.exe'}
 if($old -and (Test-Path -LiteralPath $old) -and (Split-Path $old) -ne $dest){Split-Path $old|Set-Content -LiteralPath $previous -Encoding UTF8}
}
foreach($file in $links){
 $link=$ws.CreateShortcut($file)
 $link.TargetPath=Join-Path $dest $name
 $link.WorkingDirectory=$dest
 $link.Save()
}
Write-Output "Ready: $dest"
