@echo off
chcp 65001 > nul
title ECOSISTEMA FRESCO · Bodega Inteligente (ESP32 #1) + Centro Logístico de Flota (ESP32 #2)
cls

:: Obtener la IP local de la computadora en el Hotspot / Wi-Fi actual
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /i "IPv4"') do (
    set IP_LOCAL=%%a
    goto :ip_lista
)
:ip_lista
set IP_LOCAL=%IP_LOCAL: =%

echo ============================================================================
echo    🥬🚚 ECOSISTEMA UNIFICADO FRESCO-IoT + FRESCO LOGISTICS (2x ESP32)
echo    Materia: Sistemas Embebidos · UAEMex Facultad de Ingeniería
echo ============================================================================
echo.
echo  💻 EN ESTA COMPUTADORA (SERVIDOR CENTRAL):
echo     • Tienda y Panel Bodega FRESCO (ESP32 #1):  http://localhost:5173
echo     • Centro Logistico y Andenes   (ESP32 #2):  http://localhost:8085
echo.
echo  🌐 PARA ENTRAR DESDE LA OTRA LAPTOP O CELULAR (MISMO HOTSPOT):
echo     • URL Tienda FRESCO (Cliente):              http://%IP_LOCAL%:5173
echo     • URL Centro Logistico (Andenes):           http://%IP_LOCAL%:8085
echo     *(Si deseas generar un link HTTPS publico para cualquier red,
echo       ejecuta tambien: abrir_url_publica_tienda.bat)*
echo ============================================================================
echo.

:: 1. Iniciar Tienda y Bodega FRESCO-IoT (Puerto 5173) expuesto en red (0.0.0.0)
echo [1/2] Iniciando Plataforma FRESCO-IoT (Tienda y Bodega ESP32 #1) en puerto 5173...
start "FRESCO-IoT Web (Puerto 5173)" cmd /k "cd /d "%~dp0Proyecto_Fresco_Iot\Proyecto\fresco-iot\web" & npm run dev -- --host 0.0.0.0"

:: 2. Iniciar Centro Logístico y Control de Flota FRESCO Logistics (Puerto 8085)
echo [2/2] Iniciando FRESCO Logistics (Andenes y Flota ESP32 #2) en puerto 8085...
cd /d "%~dp0plataforma_web"

start "" cmd /c "timeout /t 3 /nobreak >nul & start http://localhost:8085 & start http://localhost:5173"

python -m uvicorn app:app --host 0.0.0.0 --port 8085 --reload
pause
