declare module "pg" {
  export type QueryResult<Row = Record<string, unknown>> = {
    rows: Row[];
    rowCount: number | null;
  };

  export class Pool {
    constructor(config?: {
      host?: string;
      port?: number;
      database?: string;
      user?: string;
      password?: string;
      max?: number;
      idleTimeoutMillis?: number;
      connectionTimeoutMillis?: number;
    });

    query<Row = Record<string, unknown>>(
      text: string,
      values?: readonly unknown[],
    ): Promise<QueryResult<Row>>;
  }
}
