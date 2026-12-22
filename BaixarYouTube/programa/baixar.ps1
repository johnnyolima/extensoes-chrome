param([string]$Endereco)

$Host.UI.RawUI.WindowTitle = "Baixar YouTube"

# Recarrega o PATH (caso o yt-dlp tenha sido instalado com o Chrome já aberto)
$env:Path = [Environment]::GetEnvironmentVariable("Path", "Machine") + ";" +
            [Environment]::GetEnvironmentVariable("Path", "User") + ";" +
            "$env:LOCALAPPDATA\Microsoft\WinGet\Links"

function Sair-ComErro($mensagem) {
    Write-Host $mensagem -ForegroundColor Red
    Read-Host "Aperte Enter para fechar"
    exit 1
}

# O yt-dlp precisa de um interpretador JavaScript para o YouTube: aceita o deno ou o node, o que houver no PC
$opcoes = @("-f", "bv*[ext=mp4]+ba[ext=m4a]/b[ext=mp4]/b", "--merge-output-format", "mp4",
            "--js-runtimes", "deno", "--js-runtimes", "node")

# Roda o yt-dlp na pasta atual, mostrando o progresso, e devolve "ok", "bloqueado" ou "falhou"
function Baixar-Video($argumentos) {
    $arquivoErros = [IO.Path]::GetTempFileName()
    try {
        $linha = ($argumentos | ForEach-Object { '"' + $_ + '"' }) -join ' '
        $processo = Start-Process yt-dlp -ArgumentList $linha -NoNewWindow -Wait -PassThru -RedirectStandardError $arquivoErros
        if ($processo.ExitCode -eq 0) { return "ok" }

        $erros = [IO.File]::ReadAllText($arquivoErros)
        if ($erros -match 'not a bot|HTTP Error 429') { return "bloqueado" }
        $erros -split '\r?\n' | Where-Object { $_ -like 'ERROR:*' } | ForEach-Object { Write-Host $_ -ForegroundColor Red }
        return "falhou"
    } finally {
        Remove-Item -LiteralPath $arquivoErros -ErrorAction SilentlyContinue
    }
}

$avisoBloqueio = @"

O YouTube bloqueou os downloads desta conexao por um tempo (erro 429: muitas requisicoes).
Nao e defeito do programa, e tentar de novo agora pode prolongar o bloqueio.
Feche esta janela, espere algumas horas (as vezes ate um dia) e clique de novo.
"@

# Tira o "ytbaixar:" do começo
$pedido = $Endereco -replace '^ytbaixar:(//)?', ''

# Segurança: só aceita link de vídeo ou de playlist do YouTube
$lista = $null
if ($pedido -cmatch '^playlist/?\?list=([\w-]{2,64})&nome=([^&]*)&ids=((?:[\w-]{11}(?:\.[\w-]{11})*)?)$') {
    $lista = $Matches[1]
    $nome = [uri]::UnescapeDataString($Matches[2])
    $idsDaPagina = @($Matches[3] -split '\.' | Where-Object { $_ })
} else {
    $url = [uri]::UnescapeDataString($pedido).TrimEnd('/')
    if ($url -notmatch '^https://www\.youtube\.com/(watch\?v=[\w-]{11}|shorts/[\w-]{11})$') {
        Sair-ComErro "Link invalido: $url"
    }
}

if (-not (Get-Command yt-dlp -ErrorAction SilentlyContinue)) {
    Sair-ComErro "O yt-dlp nao esta instalado. Rode o instalar.bat de novo."
}

# Pasta Downloads de verdade (funciona mesmo se ela foi movida)
try {
    $pasta = (New-Object -ComObject Shell.Application).NameSpace('shell:Downloads').Self.Path
} catch { $pasta = $null }
if (-not $pasta) { $pasta = Join-Path $env:USERPROFILE "Downloads" }

# ---------- Um vídeo só ----------
if (-not $lista) {
    Write-Host "Baixando: $url" -ForegroundColor Cyan
    Write-Host "Destino:  $pasta`n"

    Set-Location -LiteralPath $pasta
    $resultado = Baixar-Video (@("--no-playlist", "-o", "%(title)s.%(ext)s") + $opcoes + $url)

    if ($resultado -eq "bloqueado") { Sair-ComErro $avisoBloqueio }
    if ($resultado -eq "ok") {
        Write-Host "`nPronto! O video esta na pasta Downloads." -ForegroundColor Green
        Start-Sleep -Seconds 4
    } else {
        Sair-ComErro "`nDeu erro. Tente atualizar o yt-dlp: winget upgrade yt-dlp.yt-dlp"
    }
    exit
}

# ---------- Playlist inteira ----------
Write-Host "Lendo a playlist..." -ForegroundColor Cyan
[Console]::OutputEncoding = [Text.Encoding]::UTF8 # nomes com acento
$linhas = @(& yt-dlp --encoding utf-8 --no-warnings --flat-playlist --print "%(id)s|%(playlist_title)s" `
    "https://www.youtube.com/playlist?list=$lista" 2>$null | Where-Object { $_ -match '^[\w-]{11}\|' })

if ($linhas.Count) {
    $ids = @($linhas | ForEach-Object { $_.Substring(0, 11) })
    $nome = $linhas[0].Substring(12)
} elseif ($idsDaPagina.Count) {
    # Mix, playlist privada e Assistir mais tarde só a sua conta enxerga: usa o que estava na página
    $ids = $idsDaPagina
    Write-Host "Nao deu para ler a playlist direto do YouTube (privada, Mix ou bloqueio): vou usar os $($ids.Count) videos que estavam carregados na pagina." -ForegroundColor Yellow
} else {
    Sair-ComErro "Nao consegui ler a playlist. Espere os videos aparecerem na pagina e clique de novo."
}

# Uma subpasta com o nome da playlist, sem os caracteres que o Windows não aceita (nem colchetes, que o Start-Process não aceita)
$invalidos = '[' + [regex]::Escape(-join [IO.Path]::GetInvalidFileNameChars()) + ']'
$nome = ($nome -replace $invalidos, '_' -replace '\[', '(' -replace '\]', ')').Trim(' .')
if ($nome.Length -gt 80) { $nome = $nome.Substring(0, 80).Trim(' .') }
if (-not $nome) { $nome = "Playlist $lista" }
$destino = Join-Path $pasta $nome
[void][IO.Directory]::CreateDirectory($destino)
Set-Location -LiteralPath $destino

$total = $ids.Count
Write-Host "Playlist: $nome ($total videos)" -ForegroundColor Cyan
Write-Host "Destino:  $destino"
Write-Host "Para parar no meio, feche esta janela. Clicando de novo, ele continua de onde parou."

# Pausa entre os vídeos (a que o yt-dlp recomenda) e para assim que o YouTube bloquear: insistir só
# piora. O baixados.txt evita consultar de novo o que já veio.
$falhas = @()
for ($i = 1; $i -le $total; $i++) {
    $id = $ids[$i - 1]
    $numero = "$i".PadLeft([Math]::Max(2, "$total".Length), '0')
    $Host.UI.RawUI.WindowTitle = "Baixar YouTube - $i de $total"
    Write-Host "`n[$i de $total]" -ForegroundColor Cyan

    $resultado = Baixar-Video (@("--no-playlist", "--download-archive", "baixados.txt",
        "--sleep-requests", "0.75", "--sleep-interval", "10", "--max-sleep-interval", "20",
        "-o", "$numero - %(title).120s.%(ext)s") + $opcoes + "https://www.youtube.com/watch?v=$id")

    if ($resultado -eq "bloqueado") {
        Write-Host "Parei no video $i de $total." -ForegroundColor Yellow
        Sair-ComErro "$avisoBloqueio`nEle pula os que ja foram baixados e continua."
    }
    if ($resultado -ne "ok") { $falhas += "$numero - https://www.youtube.com/watch?v=$id" }
}

$baixados = $total - $falhas.Count
if (-not $falhas.Count) {
    Write-Host "`nPronto! Os $total videos estao em: $destino" -ForegroundColor Green
    Start-Sleep -Seconds 8
} else {
    Write-Host "`n$baixados de $total videos baixados em: $destino" -ForegroundColor Yellow
    Write-Host "Nao deu para baixar (removidos, privados ou com restricao):"
    $falhas | ForEach-Object { Write-Host "  $_" }
    Sair-ComErro "Se foram muitos, atualize o yt-dlp: winget upgrade yt-dlp.yt-dlp"
}
