import type { IBlobStorageService } from '../interfaces/IBlobStorageService';
import type { BlobClientProvider } from './blobClientProviders';

export class BlobStorageService implements IBlobStorageService {
  private readonly ensuredContainers = new Set<string>();

  constructor(private readonly provider: BlobClientProvider) {}

  private async container(name: string) {
    const client = this.provider.getClient().getContainerClient(name);
    if (!this.ensuredContainers.has(name)) {
      await client.createIfNotExists();
      this.ensuredContainers.add(name);
    }
    return client;
  }

  async upload(container: string, name: string, data: Buffer, contentType?: string): Promise<string> {
    const blob = (await this.container(container)).getBlockBlobClient(name);
    await blob.uploadData(data, contentType ? { blobHTTPHeaders: { blobContentType: contentType } } : undefined);
    return name;
  }

  async download(container: string, name: string): Promise<Buffer> {
    const blob = (await this.container(container)).getBlockBlobClient(name);
    return blob.downloadToBuffer();
  }

  async list(container: string, prefix?: string): Promise<string[]> {
    const names: string[] = [];
    for await (const item of (await this.container(container)).listBlobsFlat({ prefix })) {
      names.push(item.name);
    }
    return names;
  }

  async delete(container: string, name: string): Promise<void> {
    await (await this.container(container)).getBlockBlobClient(name).deleteIfExists();
  }

  async healthCheck(): Promise<boolean> {
    try {
      await this.provider.getClient().listContainers().byPage({ maxPageSize: 1 }).next();
      return true;
    } catch {
      return false;
    }
  }
}
