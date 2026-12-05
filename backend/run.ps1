$ErrorActionPreference = 'Stop'

$java25 = 'C:\Program Files\Java\jdk-25.0.4.1'
if (Test-Path $java25) {
    $env:JAVA_HOME = $java25
    $env:Path = "$java25\bin;$env:Path"
}

$envFile = Join-Path $PSScriptRoot '.env'
if (-not (Test-Path $envFile)) {
    throw "Missing $envFile. Copy .env.example to .env and configure the database connection."
}

$lineNumber = 0
foreach ($line in Get-Content $envFile) {
    $lineNumber++
    $entry = $line.Trim()
    if (-not $entry -or $entry.StartsWith('#')) {
        continue
    }

    if ($entry -notmatch '^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)=(.*)$') {
        throw "Invalid .env entry at line $lineNumber."
    }

    $name = $Matches[1]
    $value = $Matches[2].Trim()
    if ($value.Length -ge 2 -and
        (($value.StartsWith('"') -and $value.EndsWith('"')) -or
         ($value.StartsWith("'") -and $value.EndsWith("'")))) {
        $value = $value.Substring(1, $value.Length - 2)
    }

    [Environment]::SetEnvironmentVariable($name, $value, 'Process')
}

Push-Location $PSScriptRoot
$exitCode = 0
try {
    & mvn -f pom.xml -DskipTests clean install -pl '!:nexus-app'
    $exitCode = $LASTEXITCODE
    if ($exitCode -eq 0) {
        & mvn -f nexus-app\pom.xml clean spring-boot:run
        $exitCode = $LASTEXITCODE
    }
}
finally {
    Pop-Location
}

exit $exitCode
