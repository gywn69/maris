@echo off
setlocal EnableExtensions

set "RELEASE_DIR=%~dp0"
if "%RELEASE_DIR:~-1%"=="\" set "RELEASE_DIR=%RELEASE_DIR:~0,-1%"
set "APP_DIR=%RELEASE_DIR%\app"
set "LOG_DIR=%RELEASE_DIR%\logs"
set "PID_FILE=%RELEASE_DIR%\.smr-server.pid"
set "PORT_FILE=%RELEASE_DIR%\.smr-server.port"

echo ========================================================================
echo  SMR Teluk Pakedai - Local Release Launcher (Offline 127.0.0.1)
echo  Release : SMR-GEOSAC2027-v1.0.0-rc.2.1-local
echo  Dataset : research-snapshot-2026-11-27-r2
echo ========================================================================

if not exist "%APP_DIR%\node_modules\next\dist\bin\next" (
  echo [ERROR] Runtime Next.js produksi tidak ditemukan: "%APP_DIR%\node_modules\next\dist\bin\next"
  exit /b 1
)

where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Node.js tidak ditemukan di PATH.
  echo         Pasang Node.js versi ^>= 22.0.0 atau gunakan demo cadangan di release-review\BACKUP_DEMO_OFFLINE.md
  exit /b 1
)

node -e "const v=process.versions.node.split('.').map(Number); if(v[0]<22){console.error('[ERROR] Node.js >= 22.0.0 diperlukan, ditemukan '+process.versions.node); process.exit(1);} console.log('[OK] Node.js v'+process.versions.node);"
if errorlevel 1 exit /b 1

if not exist "%LOG_DIR%" mkdir "%LOG_DIR%"

if exist "%PID_FILE%" (
  set /p EXISTING_PID=<"%PID_FILE%"
  if exist "%PORT_FILE%" (
    set /p EXISTING_PORT=<"%PORT_FILE%"
  ) else (
    set "EXISTING_PORT=3000"
  )
  powershell -NoProfile -Command "$p = Get-Process -Id '%EXISTING_PID%' -ErrorAction SilentlyContinue; if ($p -and $p.ProcessName -like 'node*') { exit 0 } else { exit 1 }" >nul 2>&1
  if not errorlevel 1 (
    echo [INFO] Server SMR sudah berjalan (PID %EXISTING_PID%^) pada http://127.0.0.1:%EXISTING_PORT%
    if not "%SMR_NO_BROWSER%"=="1" start "" "http://127.0.0.1:%EXISTING_PORT%/"
    exit /b 0
  )
  del /q "%PID_FILE%" >nul 2>&1
  del /q "%PORT_FILE%" >nul 2>&1
)

for /f "usebackq delims=" %%P in (`node -e "const net=require('node:net'); const test=(p)=>new Promise((res)=>{const s=net.createServer(); s.once('error',()=>res(false)); s.once('listening',()=>s.close(()=>res(true))); s.listen(p,'127.0.0.1');}); (async()=>{for(let p=3000;p<=3020;p++){if(await test(p)){console.log(p); return;}} process.exit(1);})();"`) do set "SMR_PORT=%%P"

if "%SMR_PORT%"=="" (
  echo [ERROR] Tidak ada port kosong pada rentang 127.0.0.1:3000-3020.
  exit /b 1
)

set "HOSTNAME=127.0.0.1"
set "PORT=%SMR_PORT%"
set "NODE_ENV=production"
set "NEXT_PUBLIC_SMR_OFFLINE_DEFAULT=1"
set "NEXT_PUBLIC_SMR_DISABLE_ONLINE_BASEMAPS=1"
set "NEXT_PUBLIC_SMR_DISABLE_PROTOTYPES=1"

powershell -NoProfile -Command "$outLog = Join-Path $env:LOG_DIR 'smr-server.out.log'; $errLog = Join-Path $env:LOG_DIR 'smr-server.err.log'; $proc = Start-Process -FilePath 'node' -ArgumentList @('node_modules\next\dist\bin\next', 'start', '-H', '127.0.0.1', '-p', $env:SMR_PORT) -WorkingDirectory $env:APP_DIR -WindowStyle Hidden -RedirectStandardOutput $outLog -RedirectStandardError $errLog -PassThru; Set-Content -Path $env:PID_FILE -Value $proc.Id -NoNewline -Encoding Ascii"
if errorlevel 1 (
  echo [ERROR] Gagal memulai proses server SMR.
  exit /b 1
)

>"%PORT_FILE%" <nul set /p="%SMR_PORT%"
set /p STARTED_PID=<"%PID_FILE%"

echo [INFO] Menyalakan server pada http://127.0.0.1:%SMR_PORT% (PID %STARTED_PID%^)...
node -e "const url='http://127.0.0.1:' + process.env.SMR_PORT + '/api/v1/manifest'; (async()=>{const end=Date.now()+30000; while(Date.now()<end){try{const r=await fetch(url); if(r.status===200){process.exit(0);}}catch{} await new Promise(r=>setTimeout(r,250));} process.exit(1);})();"
if errorlevel 1 (
  echo [ERROR] Server gagal merespons HTTP 200 dalam 30 detik. Periksa log: "%LOG_DIR%\smr-server.err.log"
  if exist "%LOG_DIR%\smr-server.err.log" type "%LOG_DIR%\smr-server.err.log"
  call "%~dp0STOP_SMR.bat" >nul 2>&1
  exit /b 1
)

echo.
echo [SIAP] Aplikasi SMR aktif secara lokal di:
echo        http://127.0.0.1:%SMR_PORT%
echo        (Ketik atau klik STOP_SMR.bat untuk menghentikan server dengan aman.)
echo.

if not "%SMR_NO_BROWSER%"=="1" (
  start "" "http://127.0.0.1:%SMR_PORT%/"
)

exit /b 0
