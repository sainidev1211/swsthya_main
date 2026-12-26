export function configuration(env=process.env) {
  const production=env.NODE_ENV==='production'||env.VERCEL==='1';
  const origin=env.APP_ORIGIN || (production?'':'http://localhost:5173');
  let validOrigin=false;
  try {const u=new URL(origin);validOrigin=u.origin===origin&&(u.protocol==='https:'||(!production&&['localhost','127.0.0.1'].includes(u.hostname)&&u.protocol==='http:'));}catch{}
  const adminEmails=(env.SWASTHYA_ADMIN_EMAILS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
  const authAllowedEmails=(env.SWASTHYA_AUTH_ALLOWED_EMAILS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
  const pilot=env.SWASTHYA_PILOT_ENABLED==='true';
  const live=env.SWASTHYA_LIVE_ENABLED==='true';
  const accessReady=(!pilot||authAllowedEmails.length>0)&&!(pilot&&live)&&(!production||pilot||live);
  const dataKey=env.SWASTHYA_DATA_KEY||'';
  const configured=validOrigin&&Buffer.from(dataKey,'base64').length===32&&Boolean(env.DATABASE_URL||(!production&&env.SWASTHYA_LOCAL_DB))&&accessReady;
  return {production,origin:validOrigin?origin:'',databaseUrl:env.DATABASE_URL||'',localDatabase:env.SWASTHYA_LOCAL_DB||'',dataKey,adminEmails,authAllowedEmails,pilot,
    googleClientId:env.GOOGLE_CLIENT_ID||'',googleClientSecret:env.GOOGLE_CLIENT_SECRET||'',
    platformFeePaisa:3000, configured,googleConfigured:configured&&Boolean(env.GOOGLE_CLIENT_ID&&env.GOOGLE_CLIENT_SECRET),
    aiEndpoint:env.SWASTHYA_HISTORY_AI_ENDPOINT||'',aiKey:env.SWASTHYA_HISTORY_AI_KEY||'',
    aiReviewed:env.SWASTHYA_HISTORY_AI_REVIEWED==='true',
    cronSecret:env.CRON_SECRET||'', aiModel:env.SWASTHYA_HISTORY_AI_MODEL||'llama-3.3-70b-versatile'};
}
