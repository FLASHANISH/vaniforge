@echo off
rem Start the VaniForge web app on http://127.0.0.1:8080
cd /d %~dp0
echo VaniForge web app: http://127.0.0.1:8080
python -m http.server 8080
