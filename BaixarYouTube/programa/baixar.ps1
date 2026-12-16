param([string]$Endereco)

$Host.UI.RawUI.WindowTitle = "Baixar YouTube"

# Recarrega o PATH (caso o yt-dlp tenha sido instalado com o Chrome já aberto)
$env:Path = [Environment]::GetEnvironmentVariable("Path", "Machine") + ";" +
            [Environment]::GetEnvironmentVariable("Path", "User") + ";" +
            "$env:LOCALAPPDATA\Microsoft\WinGet\Links"

# Tira o "ytbaixar:" do começo e decodifica o link
$url = $Endereco -replace '^ytbaixar:(//)?', ''
$url = [uri]::UnescapeDataString($url).TrimEnd('/')

# Segurança: só aceita link de vídeo do YouTube
if ($url -notmatch '^https://www\.youtube\.com/(watch\?v=[\w-]{11}|shorts/[\w-]{11})$') {
    Write-Host "Link invalido: $url" -ForegroundColor Red
    Read-Host "Aperte Enter para fechar"
    exit 1
}

if (-not (Get-Command yt-dlp -ErrorAction SilentlyContinue)) {
    Write-Host "O yt-dlp nao esta instalado. Rode o instalar.bat de novo." -ForegroundColor Red
    Read-Host "Aperte Enter para fechar"
    exit 1
}

# Pasta Downloads de verdade (funciona mesmo se ela foi movida)
try {
    $pasta = (New-Object -ComObject Shell.Application).NameSpace('shell:Downloads').Self.Path
} catch { $pasta = $null }
if (-not $pasta) { $pasta = Join-Path $env:USERPROFILE "Downloads" }

Write-Host "Baixando: $url" -ForegroundColor Cyan
Write-Host "Destino:  $pasta`n"

& yt-dlp --no-playlist -P $pasta -o "%(title)s.%(ext)s" `
    -f "bv*[ext=mp4]+ba[ext=m4a]/b[ext=mp4]/b" --merge-output-format mp4 $url

if ($LASTEXITCODE -eq 0) {
    Write-Host "`nPronto! O video esta na pasta Downloads." -ForegroundColor Green
    Start-Sleep -Seconds 4
} else {
    Write-Host "`nDeu erro. Tente atualizar o yt-dlp: winget upgrade yt-dlp.yt-dlp" -ForegroundColor Red
    Read-Host "Aperte Enter para fechar"
}
