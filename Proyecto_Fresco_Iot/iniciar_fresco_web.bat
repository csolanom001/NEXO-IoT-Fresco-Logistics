@echo off
chcp 65001 > nul
title FRESCO-IoT - Plataforma Web (React + Firebase)
cls

echo ======================================================================
echo    🥬 FRESCO-IoT: BODEGA INTELIGENTE PARA VERDULERÍA
echo    Tienda en Línea, Panel de Pedidos NFC y Monitor de Bodega IoT
echo ======================================================================
echo.

cd /d "%~dp0Proyecto\fresco-iot\web"

echo [INFO] Iniciando servidor de desarrollo Vite en http://localhost:5173 ...
start "" cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:5173"

call npm run dev
pause
