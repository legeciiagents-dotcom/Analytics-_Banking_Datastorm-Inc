# Requires the Functions host running on http://localhost:7071
# Set $env:TOKEN to a JWT from http-login first
curl.exe -i -X DELETE "http://localhost:7071/api/institutions/00000000-0000-0000-0000-000000000000" -H "Authorization: Bearer $env:TOKEN"
