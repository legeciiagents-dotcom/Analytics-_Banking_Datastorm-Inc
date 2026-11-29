# Requires the Functions host running on http://localhost:7071
curl.exe -i -X POST "http://localhost:7071/api/webhooks/plaid" -H "Content-Type: application/json" -d "@$PSScriptRoot/sample-data.json"
