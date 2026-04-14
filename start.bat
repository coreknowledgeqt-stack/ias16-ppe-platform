@echo off
title IAS 16 PPE Platform
echo Starting IAS 16 PPE Compliance Platform...
echo.

cd /d D:\PPEApp\server
start "PPE Backend" cmd /k "node index.js"

timeout /t 2 /nobreak >nul

cd /d D:\PPEApp\client
start "PPE Frontend" cmd /k "npm run dev"

timeout /t 3 /nobreak >nul

echo.
echo =========================================
echo  IAS 16 PPE Platform is starting...
echo  Open browser: http://localhost:3000
echo =========================================
start http://localhost:3000
