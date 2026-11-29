# Requires the Functions host running on http://localhost:7071
# Set $env:TOKEN to a JWT from http-login first
curl.exe -i -X GET "http://localhost:7071/api/analytics/net-worth" -H "Authorization: Bearer $env:TOKEN"
