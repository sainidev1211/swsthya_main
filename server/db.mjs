import { readFile } from 'node:fs/promises';
export async function openDatabase(config) {
  if(config.databaseUrl){
    const {Pool}=await import('pg');
    const url=new URL(config.databaseUrl);
    if(config.production){for(const key of ['sslmode','sslcert','sslkey','sslrootcert','ssl'])url.searchParams.delete(key);}
    const pool=new Pool({connectionString:url.href,max:3,connectionTimeoutMillis:5000,idleTimeoutMillis:10000,
      // A pool in production must verify TLS certificates. A trusted CA can be supplied by the runtime.
      ...(config.production?{ssl:{rejectUnauthorized:true}}:{})});
    return {
      query:(sql,params=[])=>pool.query(sql,params),
      exec:sql=>pool.query(sql),
      async transaction(fn){const c=await pool.connect();try{await c.query('BEGIN');const value=await fn({query:(sql,params=[])=>c.query(sql,params)});await c.query('COMMIT');return value;}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}},
      close:()=>pool.end()
    };
  }
  if(config.production||!config.localDatabase)throw new Error('A dedicated database is required.');
  // Embedded Postgres is a real local database, never used in production serverless.
  const {PGlite}=await import('@electric-sql/pglite');
  const db=config.localDatabase==='memory:'?new PGlite():new PGlite(config.localDatabase);
  await db.waitReady;
  return {query:(s,p=[])=>db.query(s,p),exec:s=>db.exec(s),transaction:f=>db.transaction(t=>f({query:(s,p=[])=>t.query(s,p)})),close:()=>db.close()};
}
export async function migrate(db){await db.exec(await readFile(new URL('./db/schema.sql',import.meta.url),'utf8'));}
