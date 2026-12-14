@echo off
setlocal
node "%~dp0tests\visite-kafmonde.cjs"
if errorlevel 1 pause
