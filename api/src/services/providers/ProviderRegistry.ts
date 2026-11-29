import type { ProviderId } from '../../../../shared/types/entities';
import type { AppConfig } from '../config';
import type { IAggregationProvider, IProviderRegistry } from '../interfaces/IAggregationProvider';
import { AkoyaProvider } from './AkoyaProvider';
import { FinicityProvider } from './FinicityProvider';
import { MxProvider } from './MxProvider';
import { PlaidProvider } from './PlaidProvider';
import { TinkProvider } from './TinkProvider';
import { TrueLayerProvider } from './TrueLayerProvider';

export class ProviderRegistry implements IProviderRegistry {
  private readonly providers: Record<ProviderId, IAggregationProvider>;

  constructor(config: AppConfig) {
    this.providers = {
      plaid: new PlaidProvider(config.providers.plaid),
      mx: new MxProvider(config.providers.mx),
      finicity: new FinicityProvider(config.providers.finicity),
      tink: new TinkProvider(config.providers.tink),
      truelayer: new TrueLayerProvider(config.providers.truelayer),
      akoya: new AkoyaProvider(config.providers.akoya),
    };
  }

  get(id: ProviderId): IAggregationProvider {
    return this.providers[id];
  }
}
