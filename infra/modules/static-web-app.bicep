param swaName string
param location string
param tags object

resource staticWebApp 'Microsoft.Web/staticSites@2025-03-01' = {
  name: swaName
  location: location
  tags: tags
  // User-approved exception: Free tier (default floor is Standard).
  sku: { name: 'Free', tier: 'Free' }
  properties: {}
}

output name string = staticWebApp.name
output defaultHostname string = staticWebApp.properties.defaultHostname
