@echo off
REM Lancer le projet SANS Docker (Windows) - double-cliquer sur ce fichier
cd /d "%~dp0.."
where node >nul 2>nul || (echo Installez Node.js 20+ : https://nodejs.org & pause & exit /b 1)
if not exist .env copy .env.example .env
cd api
call npm install
call npm start
pause
