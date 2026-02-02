@echo off
title NEON BLADE Server
echo.
echo Starting NEON BLADE...
echo.

:: Try Node.js first
where node >nul 2>nul
if %ERRORLEVEL% EQU 0 (
    echo Found Node.js - starting server...
    node serve.js
    goto :end
)

:: Try npx serve
where npx >nul 2>nul
if %ERRORLEVEL% EQU 0 (
    echo Found npx - starting server...
    start http://localhost:3000
    npx serve -l 3000
    goto :end
)

:: Fallback message
echo.
echo ================================================
echo   No server found! Install Node.js from:
echo   https://nodejs.org/
echo.
echo   Or use VS Code with Live Server extension
echo ================================================
echo.
pause

:end
