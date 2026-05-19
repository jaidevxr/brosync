@echo off
echo ==========================================
echo   BROSYNC APK Builder
echo ==========================================
echo.

echo [1/3] Building web app...
call npm run build
if %errorlevel% neq 0 (
    echo ERROR: Web build failed!
    pause
    exit /b 1
)
echo ✓ Web build complete
echo.

echo [2/3] Syncing to Android...
call npx cap sync android
if %errorlevel% neq 0 (
    echo ERROR: Capacitor sync failed!
    pause
    exit /b 1
)
echo ✓ Android sync complete
echo.

echo [3/3] Building APK...
cd android
call .\gradlew.bat assembleDebug
if %errorlevel% neq 0 (
    echo ERROR: APK build failed!
    pause
    exit /b 1
)
cd ..

echo.
echo ==========================================
echo   ✓ APK BUILD SUCCESSFUL!
echo ==========================================
echo.
echo Your APK is at:
echo   android\app\build\outputs\apk\debug\app-debug.apk
echo.
echo Copy it to your phone and install it!
echo.

:: Copy APK to desktop for easy access
copy "android\app\build\outputs\apk\debug\app-debug.apk" "%USERPROFILE%\OneDrive\Desktop\Brosync.apk" >nul 2>&1
if %errorlevel% equ 0 (
    echo Also copied to your Desktop as: Brosync.apk
)

pause
