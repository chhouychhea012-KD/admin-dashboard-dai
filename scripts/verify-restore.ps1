param(
  [Parameter(Mandatory=$true)][string]$Backup,
  [Parameter(Mandatory=$true)][string]$AgeIdentity
)
$ErrorActionPreference = "Stop"
$tag = [guid]::NewGuid().ToString("N")
$db = "cnd_restore_$tag"
$remote = "/tmp/cnd-restore-$tag.dump"
$plain = Join-Path ([IO.Path]::GetTempPath()) ("cnd-" + $tag + ".dump")
$created = $false
try {
  age -d -i $AgeIdentity -o $plain $Backup
  if ($LASTEXITCODE -ne 0) { throw "Decryption failed." }
  docker compose cp $plain "db:$remote"
  if ($LASTEXITCODE -ne 0) { throw "Copy failed." }
  docker compose exec -T db sh -c 'createdb -U "$POSTGRES_USER" "$1"' sh $db
  if ($LASTEXITCODE -ne 0) { throw "Database creation failed." }
  $created = $true
  docker compose exec -T db sh -c 'pg_restore -U "$POSTGRES_USER" -d "$1" --no-owner --exit-on-error "$2"' sh $db $remote
  if ($LASTEXITCODE -ne 0) { throw "Restore failed." }
  $sql = "select 'people',count(*)::text from people union all select 'gifts',count(*)::text from gifts union all select currency||':'||direction,sum(amount)::text from gift_records where not reversed group by currency,direction order by 1;"
  $source = docker compose exec -T db sh -c 'psql -At -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "$1"' sh $sql
  if ($LASTEXITCODE -ne 0) { throw "Source reconciliation query failed." }
  $restored = docker compose exec -T db sh -c 'psql -At -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$1" -c "$2"' sh $db $sql
  if ($LASTEXITCODE -ne 0) { throw "Restore reconciliation query failed." }
  if (($source -join "`n") -ne ($restored -join "`n")) { throw "Restored counts or financial totals differ from source." }
  Write-Output "Restored counts and currency totals match the source."
  $restored
} finally {
  if ($created -and $db -match '^cnd_restore_[0-9a-f]{32}$') {
    docker compose exec -T db sh -c 'dropdb -U "$POSTGRES_USER" "$1"' sh $db | Out-Null
  }
  docker compose exec -T db rm -f $remote | Out-Null
  if (Test-Path -LiteralPath $plain) { Remove-Item -LiteralPath $plain -Force }
}
