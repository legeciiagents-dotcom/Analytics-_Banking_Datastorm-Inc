# Requires the Functions host running on http://localhost:7071
# Set $env:TOKEN to a JWT from http-login first
curl.exe -i -X POST "http://localhost:7071/api/links/exchange" -H "Authorization: Bearer $env:TOKEN" -H "Content-Type: application/json" -d "@$PSScriptRoot/sample-data.json"
