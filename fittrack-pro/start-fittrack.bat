@echo off
title FitTrack Pro Launcher
cd /d "%~dp0server"
if not exist node_modules call npm install
if not exist .env (
  copy .env.example .env >nul
  echo Paste your Neon DATABASE_URL and a JWT_SECRET into the .env file that opens, save it, then close Notepad.
  start /wait notepad .env
)
start "FitTrack Pro Server" cmd /k npm start
echo Starting server, please wait...
timeout /t 5 >nul
set "URL=http://localhost:5000/login.html"
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" goto pf
if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" goto pf86
if exist "%LocalAppData%\Google\Chrome\Application\chrome.exe" goto lad
start "" "%URL%"
goto end
:pf
start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" "%URL%"
goto end
:pf86
start "" "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" "%URL%"
goto end
:lad
start "" "%LocalAppData%\Google\Chrome\Application\chrome.exe" "%URL%"
:end
