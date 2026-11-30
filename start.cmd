@echo off
rem Starts the local TxtMapper server and opens it in the default browser.
rem Usage: start.cmd [port]   (default port: 8080)
setlocal
cd /d "%~dp0"
set "PORT=%~1"
if "%PORT%"=="" set "PORT=8080"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is required. Install it from https://nodejs.org and run this file again.
  pause
  exit /b 1
)

start "" "http://localhost:%PORT%"
node server.js %PORT%
if errorlevel 1 pause
