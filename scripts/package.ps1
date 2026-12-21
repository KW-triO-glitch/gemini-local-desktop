$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot)
$version=(Get-Content package.json -Raw|ConvertFrom-Json).version
if($version -notmatch '^\d+\.\d+\.\d+(-rc\.\d+)?$'){throw 'Unsupported version'}
$folder='release-'+($version -replace '\.0-rc\.','-rc')
$base="Gemini-Local-Desktop-$version-win-x64"
$stage="dist/package-$([guid]::NewGuid().ToString('N'))"
if(!(Test-Path -LiteralPath "$folder/Gemini Local Desktop.exe")){throw 'Build first'}
New-Item -ItemType Directory -Path "$stage/bridge" -Force|Out-Null
Copy-Item -LiteralPath $folder,Edge,docs,README.md,CHANGELOG.md -Destination $stage -Recurse
foreach($file in @('pipe.cjs','register.ps1','run.cmd','relay.cjs')){Copy-Item "bridge/$file" "$stage/bridge"}
if((Get-FileHash Edge/worker.js).Hash -ne (Get-FileHash bridge/worker.js).Hash){throw 'Extension copies differ'}
$files=Get-ChildItem -LiteralPath $stage -Recurse -Force -File
if($files|Where-Object {$_.Name -match '(^host\.json$|\.pdb$|^\.env|\.log$|\.lnk$|\.pem$|\.key$)'} ){throw 'Unexpected file in package'}
$archive=Join-Path $pwd "dist/$base.zip"
if(Test-Path $archive){throw 'Archive already exists'}
Add-Type -AssemblyName System.IO.Compression.FileSystem
[IO.Compression.ZipFile]::CreateFromDirectory((Resolve-Path $stage).Path,$archive,[IO.Compression.CompressionLevel]::Fastest,$false)
$hash=(Get-FileHash $archive -Algorithm SHA256).Hash.ToLowerInvariant()
"$hash  $base.zip"|Set-Content "$archive.sha256" -Encoding ASCII
Write-Output "$archive $hash"
