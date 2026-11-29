# Requires the Functions host running on http://localhost:7071
# Set $env:TOKEN to a JWT from http-login first
curl.exe -i -X GET "http://localhost:7071/api/accounts/00000000-0000-0000-0000-000000000000/transactions" -H "Authorization: Bearer $env:TOKEN"
