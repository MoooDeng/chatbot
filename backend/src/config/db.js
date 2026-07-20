import sql from 'mssql';
import { env } from './env.js';

let poolPromise;
const sqlServer = parseSqlServer(env.sql.server);

const sqlConfig = {
  server: sqlServer.host,
  ...(sqlServer.instanceName ? {} : { port: env.sql.port }),
  database: env.sql.database,
  user: env.sql.user,
  password: env.sql.password,
  options: {
    ...env.sql.options,
    ...(sqlServer.instanceName ? { instanceName: sqlServer.instanceName } : {})
  },
  pool: {
    max: 10,
    min: 0,
    idleTimeoutMillis: 30000
  }
};

export async function connectSql() {
  if (!poolPromise) {
    poolPromise = sql.connect(sqlConfig);
  }

  return poolPromise;
}

export { sql };

function parseSqlServer(serverName) {
  const [host, instanceName] = serverName.split('\\');

  return {
    host,
    instanceName
  };
}
