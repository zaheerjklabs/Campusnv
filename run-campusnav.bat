@echo off
setlocal
title CampusNav — Dev Server

cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js was not found in PATH. Please install Node.js and try again.
  pause
  exit /b 1
)

if not exist ".env" (
  if exist ".env.example" (
    copy /Y ".env.example" ".env" >nul
    echo Created .env from .env.example.
  )
)

if not exist "node_modules" (
  echo Installing dependencies...
  call npm install
  if errorlevel 1 (
    echo [ERROR] npm install failed.
    pause
    exit /b 1
  )
)

echo Starting CampusNav development server and opening http://localhost:5173 ...
call npm run dev -- --open

if errorlevel 1 (
  echo [ERROR] CampusNav server stopped with an error.
  pause
)
