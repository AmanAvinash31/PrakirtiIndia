/**
 * Shared contract for provider-specific environmental data connectors.
 *
 * Connectors only fetch and normalise provider data. The ingestion runner owns
 * scheduling, credentials, persistence, retries, run logging and monitoring.
 */
export type ConnectorMetadata = Record<string, unknown>;

export type ConnectorResult<TRecord> = {
  records: TRecord[];
  metadata: ConnectorMetadata;
};

export interface DataSourceConnector<TRecord> {
  readonly sourceId: string;
  fetch(): Promise<ConnectorResult<TRecord>>;
}
