@echo off
chcp 65001 > nul
title Tunel HTTPS Publico - Tienda en Linea FRESCO-IoT
cls

echo ============================================================================
echo    🌍 GENERADOR DE URL PUBLICA HTTPS PARA DEMOSTRACION EN OTRA COMPUTADORA
echo    Conecta el puerto 5173 (Tienda FRESCO) a una URL publica en Internet
echo ============================================================================
echo.
echo  [INSTRUCCIONES]
echo  1. Asegurate de haber iniciado primero: iniciar_ecosistema_fresco.bat
echo  2. En unos segundos aparecera aqui abajo un enlace que termina en:
echo        https://xxxxxxx.lhr.life
echo  3. Abre ese enlace https://... desde CUALQUIER otra laptop o celular
echo     para registrarte como cliente y hacer un pedido en vivo.
echo ============================================================================
echo.

C:\Windows\System32\OpenSSH\ssh.exe -o StrictHostKeyChecking=no -o ServerAliveInterval=30 -R 80:localhost:5173 nokey@localhost.run
pause
