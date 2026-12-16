@echo off
reg delete "HKCU\Software\Classes\ytbaixar" /f
rmdir /S /Q "%LOCALAPPDATA%\BaixarYouTube"
echo Removido. (O yt-dlp e o ffmpeg continuam instalados.)
pause
