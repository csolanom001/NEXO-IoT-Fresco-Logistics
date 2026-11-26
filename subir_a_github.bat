@echo off
chcp 65001 > nul
title Subir Proyecto Integrado a GitHub - NEXO-IoT (FRESCO-IoT + FRESCO Logistics)
cls

echo ===========================================================================
echo    🚀 SUBIENDO PROYECTO A GITHUB: NEXO-IoT-Fresco-Logistics
echo    Repositorio: https://github.com/csolanom001/NEXO-IoT-Fresco-Logistics
echo ===========================================================================
echo.

cd /d "%~dp0"

git branch -M main
git remote remove fresco 2>nul
git remote add fresco https://github.com/csolanom001/NEXO-IoT-Fresco-Logistics.git

echo [1/3] Agregando archivos del ecosistema unificado (Nodo 1 + Nodo 2 + Docs)...
git add .

echo [2/3] Creando commit del proyecto...
git commit -m "NEXO-IoT: Sistema Integrado de 2 Nodos ESP32 (FRESCO-IoT Bodega + FRESCO Logistics Andenes y Flota)"

echo [3/3] Subiendo archivos a GitHub (rama main)...
git push -u fresco main

echo.
echo ===========================================================================
echo    ✅ PROCESO COMPLETADO
echo    Revisa tu nuevo repositorio en:
echo    https://github.com/csolanom001/NEXO-IoT-Fresco-Logistics
echo ===========================================================================
pause
