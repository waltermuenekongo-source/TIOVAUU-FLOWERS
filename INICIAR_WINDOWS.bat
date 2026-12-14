@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo A iniciar TIOVAUU Flowers...
node server.js
echo.
echo O servidor foi encerrado. Pressiona uma tecla para fechar.
pause >nul
