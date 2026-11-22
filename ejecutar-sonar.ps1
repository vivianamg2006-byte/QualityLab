# Uso (PowerShell, desde la raiz del repositorio):
#   $env:SONAR_TOKEN = "token_de_SonarQube_Cloud"   # NO el PAT de Azure DevOps
#   .\ejecutar-sonar.ps1
if (-not $env:SONAR_TOKEN) { Write-Error "Defina primero `$env:SONAR_TOKEN"; exit 1 }

# 1) Pruebas unitarias con cobertura (genera backend/coverage/lcov.info)
Push-Location backend
npm ci
npx jest --coverage --coverageReporters=lcov --runInBand --testPathIgnorePatterns=Integration
Pop-Location

# 2) Analisis (equivale a begin + build + end del laboratorio, para JavaScript)
npx --yes @sonar/scan -Dsonar.token="$env:SONAR_TOKEN"
