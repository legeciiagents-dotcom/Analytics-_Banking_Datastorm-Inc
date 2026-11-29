import { DefaultAzureCredential } from '@azure/identity';
import { BlobServiceClient } from '@azure/storage-blob';
import { requireSetting, type AppConfig } from '../config';

export interface BlobClientProvider {
  getClient(): BlobServiceClient;
}

export class AzuriteBlobClientProvider implements BlobClientProvider {
  private readonly connectionString: string;
  private client: BlobServiceClient | null = null;

  constructor(config: AppConfig) {
    this.connectionString = config.storageConnectionString ?? requireSetting('STORAGE_CONNECTION_STRING');
  }

  getClient(): BlobServiceClient {
    this.client ??= BlobServiceClient.fromConnectionString(this.connectionString);
    return this.client;
  }
}

export class ManagedIdentityBlobClientProvider implements BlobClientProvider {
  private readonly account: string;
  private client: BlobServiceClient | null = null;

  constructor(config: AppConfig) {
    this.account = config.storageAccount ?? requireSetting('AZURE_STORAGE_ACCOUNT');
  }

  getClient(): BlobServiceClient {
    this.client ??= new BlobServiceClient(
      `https://${this.account}.blob.core.windows.net`,
      new DefaultAzureCredential(),
    );
    return this.client;
  }
}
