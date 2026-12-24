param([string]$OutputDirectory = "backups")
$ErrorActionPreference = "Stop"
if (-not $env:CND_BACKUP_RECIPIENT) { throw "Set CND_BACKUP_RECIPIENT to an age public recipient." }
if (-not (Get-Command age -ErrorAction SilentlyContinue)) { throw "Install age before running this script." }
$tag = [guid]::NewGuid().ToString("N")
$remote = "/tmp/cnd-backup-$tag.dump"
$plain = Join-Path ([IO.Path]::GetTempPath()) ("cnd-" + $tag + ".dump")
New-Item -ItemType Directory -Path $OutputDirectory -Force | Out-Null
$out = Join-Path $OutputDirectory ("cnd-" + (Get-Date -Format "yyyyMMdd-HHmmss") + "-" + $tag + ".dump.age")
try {
  docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc -f "$1"' sh $remote
  if ($LASTEXITCODE -ne 0) { throw "pg_dump failed." }
  docker compose cp "db:$remote" $plain
  if ($LASTEXITCODE -ne 0) { throw "Backup copy failed." }
  age -r $env:CND_BACKUP_RECIPIENT -o $out $plain
  if ($LASTEXITCODE -ne 0) { throw "Backup encryption failed." }
  Write-Output $out
} finally {
  if (Test-Path -LiteralPath $plain) { Remove-Item -LiteralPath $plain -Force }
  docker compose exec -T db rm -f $remote | Out-Null
}
