@echo off
cd /d "%~dp0"
set DEMO_PORT=4296
if not exist dist\recorrido-local\index.html (
  node --max-old-space-size=6750 node_modules\@angular\cli\bin\ng.js build --configuration development --source-map=false --output-path=dist/recorrido-local --delete-output-path=false
  if errorlevel 1 exit /b 1
)
node local/editor-demo.cjs
