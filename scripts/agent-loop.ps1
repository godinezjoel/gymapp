# Saturn Station – agent loop.
# Calls the orchestrator (/build) again and again, each round with a FRESH context (that is
# what keeps token use low). All state lives in docs/agents/*.md and git. Stops on DONE,
# BLOCKED, an error, or after MaxRounds. Between rounds the code graph is refreshed for free.
#
#   .\scripts\agent-loop.ps1               # up to 20 rounds
#   .\scripts\agent-loop.ps1 -MaxRounds 3  # careful first run

param([int]$MaxRounds = 20)

$ErrorActionPreference = "Stop"
Set-Location (Split-Path $PSScriptRoot -Parent)
$progress = "docs/agents/PROGRESS.md"
$crew = Get-Content "docs/agents/crew.json" -Raw | ConvertFrom-Json
$model = ($crew.crew | Where-Object agent -eq "orchestrator" | Select-Object -First 1).model
if (-not $model) { $model = "opus" }

$allowed = (@(
  "Agent", "SendMessage", "Read", "Edit", "Write", "Glob", "Grep",
  "Bash(npm run *)", "Bash(npx *)", "Bash(graphify *)",
  "Bash(git add *)", "Bash(git commit *)", "Bash(git status *)", "Bash(git diff *)",
  "Bash(git log *)", "Bash(git restore *)", "Bash(git clean *)"
) + @($crew.allowedTools)) -join ","

# Failed tasks are reset with git restore – your own uncommitted work would be lost.
# So only start on a clean working tree.
$dirty = git status --porcelain | Where-Object { $_ -notmatch 'docs/agents/|docs/CHANGELOG.md' }
if ($dirty) {
  Write-Host "Uncommitted changes. Commit or 'git stash' them first:" -ForegroundColor Red
  $dirty | ForEach-Object { Write-Host "  $_" }
  exit 1
}

$hasGraphify = [bool](Get-Command graphify -ErrorAction SilentlyContinue)

for ($i = 1; $i -le $MaxRounds; $i++) {
  $status = (Select-String -Path $progress -Pattern '^STATUS: (\w+)').Matches[0].Groups[1].Value
  if ($status -eq "DONE")    { Write-Host "Mission complete." -ForegroundColor Green; break }
  if ($status -eq "BLOCKED") { Write-Host "Blocked – see '## Needs you' in $progress" -ForegroundColor Yellow; break }

  # Fresh code graph for the crew's memory (structural, no LLM, no tokens).
  if ($hasGraphify) { graphify update . *> $null }

  Write-Host "=== Round $i / $MaxRounds ($status) ===" -ForegroundColor Cyan
  claude -p "/build" --model $model --permission-mode acceptEdits --allowedTools $allowed
  if ($LASTEXITCODE -ne 0) { Write-Host "claude exited with $LASTEXITCODE – stopping." -ForegroundColor Red; break }
}
