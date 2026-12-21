param([Parameter(Mandatory=$true)][ValidatePattern('^[a-p]{32}$')][string]$ExtensionId)
$ErrorActionPreference='Stop'
if($ExtensionId -cnotmatch '^[a-p]{32}$'){throw 'Invalid Edge extension ID'}
if(!(Test-Path -LiteralPath 'C:\Program Files\nodejs\node.exe')){throw 'Install Node.js x64 in Program Files first'}
$key='HKCU:\Software\Microsoft\Edge\NativeMessagingHosts\local.gemini.desktop'
$file=Join-Path $PSScriptRoot 'host.json'
$json=@{name='local.gemini.desktop';description='Gemini Desktop Bridge';path=(Join-Path $PSScriptRoot 'run.cmd');type='stdio';allowed_origins=@("chrome-extension://$ExtensionId/")} | ConvertTo-Json
[IO.File]::WriteAllText($file,$json,[Text.UTF8Encoding]::new($false))
New-Item $key -Force | Out-Null
Set-Item $key -Value $file
Write-Output "Registered for the current Windows user: $file"
