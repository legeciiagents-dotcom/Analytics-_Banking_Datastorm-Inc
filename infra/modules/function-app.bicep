param location string
param tags object
param functionAppName string
param planName string
param storageAccountName string
param deploymentContainerName string
param appInsightsConnectionString string
param identityId string
param identityClientId string
param identityName string
param postgresFqdn string
param postgresDatabaseName string
param redisHost string = ''
param redisEntraUsername string = ''
param allowedOrigin string = ''
param runtimeName string = 'node'
param runtimeVersion string = '22'
param instanceMemoryMB int = 2048
param maximumInstanceCount int = 40

@secure()
param jwtSecret string

resource storage 'Microsoft.Storage/storageAccounts@2026-09-01' existing = {
  name: storageAccountName
}

resource flexPlan 'Microsoft.Web/serverfarms@2024-11-01' = {
  name: planName
  location: location
  tags: tags
  kind: 'functionapp'
  sku: {
    tier: 'FlexConsumption'
    name: 'FC1'
  }
  properties: {
    reserved: true
  }
}

resource functionApp 'Microsoft.Web/sites@2024-11-01' = {
  name: functionAppName
  location: location
  tags: tags
  kind: 'functionapp,linux'
  identity: {
    type: 'UserAssigned'
    userAssignedIdentities: {
      '${identityId}': {}
    }
  }
  properties: {
    serverFarmId: flexPlan.id
    httpsOnly: true
    siteConfig: {
      minTlsVersion: '1.2'
      ftpsState: 'Disabled'
      cors: {
        allowedOrigins: empty(allowedOrigin) ? [] : [allowedOrigin]
        supportCredentials: false
      }
      appSettings: [
        { name: 'AzureWebJobsStorage__accountName', value: storage.name }
        { name: 'AzureWebJobsStorage__credential', value: 'managedidentity' }
        { name: 'AzureWebJobsStorage__clientId', value: identityClientId }
        { name: 'AZURE_CLIENT_ID', value: identityClientId }
        { name: 'APPLICATIONINSIGHTS_CONNECTION_STRING', value: appInsightsConnectionString }
        { name: 'AZURE_FUNCTIONS_ENVIRONMENT', value: 'Production' }
        { name: 'NODE_ENV', value: 'production' }
        { name: 'LOG_LEVEL', value: 'info' }
        { name: 'POSTGRES_HOST', value: postgresFqdn }
        { name: 'POSTGRES_PORT', value: '5432' }
        { name: 'POSTGRES_DATABASE', value: postgresDatabaseName }
        { name: 'POSTGRES_ENTRA_USER', value: identityName }
        { name: 'REDIS_HOST', value: redisHost }
        { name: 'REDIS_PORT', value: '10000' }
        { name: 'REDIS_ENTRA_USERNAME', value: redisEntraUsername }
        { name: 'AZURE_STORAGE_ACCOUNT', value: storage.name }
        { name: 'JWT_SECRET', value: jwtSecret }
        { name: 'JWT_ISSUER', value: 'analytics-banking-api' }
        { name: 'JWT_AUDIENCE', value: 'analytics-banking-web' }
        { name: 'JWT_TTL_SECONDS', value: '3600' }
      ]
    }
    functionAppConfig: {
      deployment: {
        storage: {
          type: 'blobContainer'
          value: '${storage.properties.primaryEndpoints.blob}${deploymentContainerName}'
          authentication: {
            type: 'UserAssignedIdentity'
            userAssignedIdentityResourceId: identityId
          }
        }
      }
      scaleAndConcurrency: {
        instanceMemoryMB: instanceMemoryMB
        maximumInstanceCount: maximumInstanceCount
      }
      runtime: {
        name: runtimeName
        version: runtimeVersion
      }
    }
  }
}

output functionAppId string = functionApp.id
output functionAppName string = functionApp.name
output defaultHostName string = functionApp.properties.defaultHostName
