# Deploy carewell-api to slightly-computer. Run from anywhere: ./deploy.ps1
$ErrorActionPreference = 'Stop'

$remote = 'slightly@100.102.193.1'
$remoteDir = 'projects/wellness-hackathon/carewell/api'
$tarball = Join-Path $env:TEMP "carewell-api-$([guid]::NewGuid().ToString('N')).tgz"

Push-Location $PSScriptRoot
try {
  tar -czf $tarball --exclude=node_modules --exclude=data --exclude=.env .
} finally {
  Pop-Location
}

scp -q $tarball "${remote}:/tmp/carewell-api.tgz"
Remove-Item $tarball

$script = @"
set -e
mkdir -p ~/$remoteDir
tar -xzf /tmp/carewell-api.tgz -C ~/$remoteDir
rm -f /tmp/carewell-api.tgz
cd ~/$remoteDir
test -f .env || cp .env.example .env
npm install --omit=dev --no-audit --no-fund --silent
npm test
mkdir -p ~/.config/systemd/user
cp deploy/carewell-api.service ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable carewell-api >/dev/null 2>&1 || true
systemctl --user restart carewell-api
for i in 1 2 3 4 5 6 7 8 9 10; do
  if curl -fsS 'http://127.0.0.1:3100/healthz' >/dev/null 2>&1; then break; fi
  sleep 0.5
done
curl -fsS 'http://127.0.0.1:3100/healthz'
"@

# Pipe as base64 so PowerShell never injects CRLF into the remote script.
$b64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($script))
ssh -o BatchMode=yes $remote "echo $b64 | base64 -d | bash"
