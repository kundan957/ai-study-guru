@echo off
cd /d "%~dp0"
echo Stopping any old AI Study Guru server...
powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \"Name='python.exe' AND CommandLine LIKE '%server.py%'\" -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"
timeout /t 1 /nobreak >nul
echo Opening AI Study Guru Admin Console at http://127.0.0.1:8000/admin ...
start "" http://127.0.0.1:8000/admin
python server.py
pause
