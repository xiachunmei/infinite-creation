@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion
cd /d "%~dp0"

rem 统一服务端口（页面与 API 同端口），可用 PORT 环境变量覆盖
if "%PORT%"=="" set "PORT=4909"
rem 长任务（Agent + 多候选渲染）内存峰值较高，避免默认 4GB 堆直接 OOM
set "NODE_OPTIONS=--max-old-space-size=8192"
set "HOST=0.0.0.0"
set "LOG_DIR=%~dp0logs"
set "PROD_LOG=%~dp0logs\studio-prod.log"

if not exist "%LOG_DIR%" mkdir "%LOG_DIR%" >nul 2>&1

echo ============================================
echo   infinite-creation Studio 生产模式
echo ============================================
echo.

where node >nul 2>&1
if errorlevel 1 goto :no_node
where pnpm >nul 2>&1
if errorlevel 1 goto :no_pnpm

echo 是否重新编译前端与后端？
echo 代码未改动时选 N 可直接用已有构建产物启动（更快）。
set "REBUILD="
set /p "REBUILD=重新编译？[Y/N，默认 N]: "
if /i "!REBUILD!"=="Y" goto :do_build
echo 已跳过编译，使用现有构建产物启动。
goto :skip_build

:do_build
echo [1/4] 构建 Studio 前端...
call pnpm --filter studio build
if errorlevel 1 goto :build_fail

echo [2/4] 构建 Next 后端（生产）...
rem Next file tracing globs the user home; Windows Application Data can fail the build.
rem Point HOME/USERPROFILE to a local temp dir only during build, then restore.
set "OLD_HOME=%HOME%"
set "OLD_PROFILE=%USERPROFILE%"
set "HOME=%~dp0.build-home"
set "USERPROFILE=%~dp0.build-home"
call pnpm build
set "BUILD_RC=!errorlevel!"
set "HOME=%OLD_HOME%"
set "USERPROFILE=%OLD_PROFILE%"
if not "!BUILD_RC!"=="0" goto :build_fail

:skip_build
set "NODE_ENV=production"

echo [2/3] 启动统一服务 !PORT!（生产模式）...
powershell -NoProfile -Command "if (Get-NetTCPConnection -LocalPort !PORT! -State Listen -ErrorAction SilentlyContinue) { exit 0 } else { exit 1 }" >nul 2>&1
if not errorlevel 1 goto :show
powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Process -FilePath 'node.exe' -ArgumentList 'server.js' -WorkingDirectory '%~dp0' -RedirectStandardOutput '!PROD_LOG!' -RedirectStandardError '%~dp0logs\studio-prod.err.log' -WindowStyle Hidden"
powershell -NoProfile -Command "$d=(Get-Date).AddSeconds(120); while((Get-Date) -lt $d){ if (Get-NetTCPConnection -LocalPort !PORT! -State Listen -ErrorAction SilentlyContinue) { exit 0 }; Start-Sleep -Milliseconds 500 }; exit 1" >nul 2>&1
if errorlevel 1 goto :start_timeout
goto :show

:show
echo [3/3] 完成
echo.
echo   Studio（生产模式，页面 + API 同端口）
echo   http://127.0.0.1:!PORT!
echo   局域网：http://[本机内网IP]:!PORT!
echo.
echo   日志
echo   !PROD_LOG!
echo.
echo 停止服务请运行 stop-studio.bat
goto :done

:no_node
echo [错误] 未找到 node，请先安装 Node.js 22 或更高版本
goto :fail

:no_pnpm
echo [错误] 未找到 pnpm，请先执行：npm i -g pnpm
goto :fail

:build_fail
echo [错误] 构建失败，请查看上方输出
goto :fail

:start_timeout
echo [错误] 服务 120 秒内未启动，请查看 logs\studio-prod.err.log
goto :fail

:fail
echo.
pause
exit /b 1

:done
pause
exit /b 0