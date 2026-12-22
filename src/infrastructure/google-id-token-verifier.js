import {OAuth2Client} from 'google-auth-library';
/** Official Google verifier; stable subject mapping and one-use challenge stay unchanged. */
export class GoogleIdTokenVerifier {
 constructor(clientId,client=new OAuth2Client(clientId)){this.clientId=clientId;this.client=client;}
 async verify(token,expectedNonce){
  if(!this.clientId)throw Object.assign(Error('Google sign-in is not configured.'),{statusCode:503});
  if(typeof token!=='string'||token.length>12000||typeof expectedNonce!=='string'||!expectedNonce)throw Object.assign(Error('Google sign-in could not verify this account. Please try again.'),{statusCode:401});
  try{
   const ticket=await this.client.verifyIdToken({idToken:token,audience:this.clientId}),c=ticket.getPayload(),now=Math.floor(Date.now()/1000);
   const audience=c?.aud===this.clientId||Array.isArray(c?.aud)&&c.aud.includes(this.clientId)&&c.azp===this.clientId;
   if(!audience||!['accounts.google.com','https://accounts.google.com'].includes(c.iss)||typeof c.sub!=='string'||!c.sub||typeof c.email!=='string'||c.email_verified!==true||c.nonce!==expectedNonce||!Number.isFinite(c.exp)||c.exp<=now||!Number.isFinite(c.iat)||c.iat>now+60)throw Error('Identity claims rejected');
   return {googleSub:c.sub,email:c.email.trim().toLowerCase()};
  }catch{throw Object.assign(Error('Google sign-in could not verify this account. Please try again.'),{statusCode:401});}
 }
}
