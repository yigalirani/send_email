const EMAIL_FROM = "from_user@example.com";  //you have to have to set up premission to send email as described in https://developers.google.com/identity/protocols/oauth2/service-account 
const EMAIL_TO = "to@anydomain.com"; 

import crypto from "node:crypto";
import {promises as fs} from 'node:fs';
function base64url(input: string | Buffer): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

async function createJwt(): Promise<string> {
  const key=JSON.parse(await fs.readFile('key.json','utf8'))
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: "RS256", typ: "JWT" };
  const claim = {
    iss: key.client_email,
    scope: "https://www.googleapis.com/auth/gmail.send",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
    sub: EMAIL_FROM,
  };

  const headerB64 = base64url(JSON.stringify(header));
  const claimB64 = base64url(JSON.stringify(claim));
  const data = `${headerB64}.${claimB64}`;
  const signature = crypto.sign("RSA-SHA256", Buffer.from(data), key.private_key);
  return `${data}.${base64url(signature)}`;
}

async function getAccessToken(): Promise<string> {
  const jwt = await createJwt();
  console.log({jwt})
  const request_init={
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body:`grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=${jwt}`,
  }
  const res = await fetch("https://oauth2.googleapis.com/token",request_init);

  if (!res.ok) throw new Error(await res.text());
  const json = await res.json();
  console.log({json})
  return json.access_token;
}

async function sendMail() {
  const token = await getAccessToken();

  const rawMessage =
  `from: <${EMAIL_FROM}>
encoding: text/html
to: <${EMAIL_TO}>
subject: Test Mail2
Content-Type: text/html; charset="UTF-8"

Hello from <h1>שלום</h1> API.`;

  const rawMessage2=rawMessage.replaceAll('\n','\r\n')
  const raw = base64url(rawMessage2)//Buffer.from(rawMessage).toString("base64"));
  const res = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ raw }),
  });

  if (!res.ok) throw new Error(await res.text());
  console.log("Sent:", await res.text());
}

sendMail().catch(console.error);
