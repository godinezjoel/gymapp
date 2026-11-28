# Endlosschleife für den Agenten-Build: ruft /build immer wieder auf, jedes Mal mit
# frischem Kontext (spart Tokens), bis PROGRESS.md DONE oder BLOCKED meldet oder
# MaxRounds erreicht ist. Der Zustand lebt nur in docs/agents/PROGRESS.md + git.
#
#   .\scripts\agent-loop.ps1              # bis zu 20 Runden
#   .\scripts\agent-loop.ps1 -MaxRounds 5 # vorsichtig testen

param([int]$MaxRounds = 20)

$ErrorActionPreference = "Stop"
Set-Location (Split-Path $PSScriptRoot -Parent)
$progress = "docs/agents/PROGRESS.md"

$allowed = @(
  "Agent", "SendMessage", "Read", "Edit", "Write", "Glob", "Grep",
  "Bash(npm run *)", "Bash(git add *)", "Bash(git commit *)", "Bash(git status *)",
  "Bash(git diff *)", "Bash(git log *)", "Bash(git restore *)", "Bash(git clean *)",
  "mcp__0900e95c-4978-4d7a-993c-890198c58245__apply_migration",
  "mcp__0900e95c-4978-4d7a-993c-890198c58245__list_tables"
) -join ","

# Fehlgeschlagene Tasks werden per git restore zurückgesetzt – eigene, nicht
# committete Änderungen wären dann weg. Darum nur mit sauberem Arbeitsbaum starten.
$dirty = git status --porcelain | Where-Object { $_ -notmatch 'docs/agents/' }
if ($dirty) {
  Write-Host "Nicht committete Änderungen vorhanden. Erst committen oder 'git stash':" -ForegroundColor Red
  $dirty | ForEach-Object { Write-Host "  $_" }
  exit 1
}

for ($i = 1; $i -le $MaxRounds; $i++) {
  $status = (Select-String -Path $progress -Pattern '^STATUS: (\w+)').Matches[0].Groups[1].Value
  if ($status -eq "DONE")    { Write-Host "Fertig. Alles erledigt." -ForegroundColor Green; break }
  if ($status -eq "BLOCKED") { Write-Host "Blockiert, siehe '## Needs Joel' in $progress" -ForegroundColor Yellow; break }

  Write-Host "=== Runde $i / $MaxRounds ($status) ===" -ForegroundColor Cyan
  claude -p "/build" --model opus --permission-mode acceptEdits --allowedTools $allowed
  if ($LASTEXITCODE -ne 0) { Write-Host "claude beendet mit Code $LASTEXITCODE, Stopp." -ForegroundColor Red; break }
}
