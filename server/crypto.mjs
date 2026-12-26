import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from 'node:crypto';
export const token = () => randomBytes(32).toString('base64url');
export const digest = (value) => createHash('sha256').update(value).digest('hex');
export const pkceChallenge = (value) => createHash('sha256').update(value).digest('base64url');
export function same(a,b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const x=Buffer.from(a),y=Buffer.from(b);
  return x.length===y.length && timingSafeEqual(x,y);
}
export function encryption(key) {
  const k=Buffer.from(key || '', 'base64');
  if(k.length!==32) throw new Error('A 32-byte data encryption key is required.');
  return {
    seal(data, context) {
      const iv=randomBytes(12); const cipher=createCipheriv('aes-256-gcm',k,iv);
      cipher.setAAD(Buffer.from(context));
      const enc=Buffer.concat([cipher.update(JSON.stringify(data),'utf8'),cipher.final()]);
      return ['v1',iv.toString('base64url'),cipher.getAuthTag().toString('base64url'),enc.toString('base64url')].join('.');
    },
    open(value, context) {
      const [v,iv,tag,enc]=String(value||'').split('.');
      if(v!=='v1'||!enc) throw new Error('Invalid encrypted data.');
      const cipher=createDecipheriv('aes-256-gcm',k,Buffer.from(iv,'base64url'));
      cipher.setAAD(Buffer.from(context));cipher.setAuthTag(Buffer.from(tag,'base64url'));
      return JSON.parse(Buffer.concat([cipher.update(Buffer.from(enc,'base64url')),cipher.final()]).toString('utf8'));
    }
  }
}
