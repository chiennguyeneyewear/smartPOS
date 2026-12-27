@echo off
rem Xem ban thu tren dien thoai cung Wi-Fi. Dung du lieu THU trong file .env, khong phai du lieu that.
rem Bat bang cach nhap doi file nay. Tat bang cach dong ca hai cua so.
cd /d "%~dp0.."
start "SmartPOS - may chu thu" cmd /k "npm run dev --workspace=apps/api"
set "VITE_API_URL=/api/v1"
echo.
echo  Tren iPhone (cung Wi-Fi voi may nay), mo Safari va go dia chi o dong "Network" ben duoi.
echo  Windows co the hoi cho phep Node.js: chon mang rieng (Private) roi bam Allow.
echo  Chi bat khi dang o Wi-Fi nha hoac tiem ma ban tin tuong.
echo.
call npm run dev --workspace=apps/web -- --host
pause
