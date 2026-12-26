import { OAuth2Client } from 'google-auth-library';
import { pkceChallenge } from './crypto.mjs';
export function googleProvider(config){
  const redirect = config.origin+'/api/v1/auth/google/callback';
  const client=new OAuth2Client(config.googleClientId,config.googleClientSecret,redirect);
  return {
    redirect({state,nonce,verifier}){
      const url=new URL('https://accounts.google.com/o/oauth2/v2/auth');
      url.search=new URLSearchParams({client_id:config.googleClientId,redirect_uri:redirect,response_type:'code',
        scope:'openid email profile',state,nonce,code_challenge:pkceChallenge(verifier),code_challenge_method:'S256',prompt:'select_account'}).toString();
      return url.href;
    },
    async identity(code,verifier,nonce){
      const {tokens}=await client.getToken({code,codeVerifier:verifier,redirect_uri:redirect});
      if(!tokens.id_token)throw new Error('Google did not provide an ID token.');
      const ticket=await client.verifyIdToken({idToken:tokens.id_token,audience:config.googleClientId});
      const p=ticket.getPayload();
      if(!p?.sub||!p.email||p.email_verified!==true||p.nonce!==nonce)throw new Error('Google identity verification failed.');
      const email=p.email.toLowerCase();
      // For non-Gmail addresses without a hosted domain Google is not authoritative.
      return {sub:p.sub,email,name:String(p.name||'Swasthya member').slice(0,100),authoritative:email.endsWith('@gmail.com')||Boolean(p.hd)};
    }
  };
}
