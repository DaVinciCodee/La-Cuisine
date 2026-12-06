@echo off
rem Lance La Cuisine (http://localhost:5180). Fermer cette fenetre l arrete.
title La Cuisine
cd /d "%~dp0"
start "" http://localhost:5180
node server.js
pause
