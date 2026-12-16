@echo off
title Instalar - Baixar YouTube
echo ==========================================
echo   Instalando o "Baixar YouTube"
echo ==========================================
echo.

echo [1/3] Instalando o yt-dlp e o ffmpeg (pode demorar um pouco)...
winget install -e --id yt-dlp.yt-dlp --accept-source-agreements --accept-package-agreements
winget install -e --id Gyan.FFmpeg --accept-source-agreements --accept-package-agreements
echo.

echo [2/3] Copiando o programa...
set "DEST=%LOCALAPPDATA%\BaixarYouTube"
if not exist "%DEST%" mkdir "%DEST%"
copy /Y "%~dp0baixar.ps1" "%DEST%\baixar.ps1" >nul
echo.

echo [3/3] Registrando o link ytbaixar: no Windows...
reg add "HKCU\Software\Classes\ytbaixar" /ve /t REG_SZ /d "URL:Baixar YouTube" /f >nul
reg add "HKCU\Software\Classes\ytbaixar" /v "URL Protocol" /t REG_SZ /d "" /f >nul
reg add "HKCU\Software\Classes\ytbaixar\shell\open\command" /ve /t REG_SZ /d "powershell.exe -NoProfile -ExecutionPolicy Bypass -File \"%DEST%\baixar.ps1\" \"%%1\"" /f >nul
echo.

echo Tudo pronto! Agora carregue a pasta "extensao" no Chrome.
pause
