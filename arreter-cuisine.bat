@echo off
rem Arrete le serveur de La Cuisine : le programme qui ecoute sur le port 5180
set "found="
for /f "tokens=5" %%p in ('netstat -ano ^| findstr ":5180 " ^| findstr LISTENING') do (
  set "found=1"
  taskkill /PID %%p /F
)
if not defined found echo Aucun serveur ne tourne sur le port 5180.
timeout /t 3 >nul
