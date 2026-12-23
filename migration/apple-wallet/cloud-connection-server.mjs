import {createServer} from 'node:http';import {readFile} from 'node:fs/promises';import {readPrivateWalletConfig,createWalletHostConnections,checkWalletHost} from './wallet-host.mjs';
const config=await readPrivateWalletConfig(process.env.BSSC_WALLET_PRIVATE_CONFIG);
const connections=await createWalletHostConnections({config});
const expected=new URL(process.env.BSSC_WALLET_QA_ORIGIN);if(expected.protocol!=='https:'||!expected.hostname.endsWith('.cloudshell.dev')||expected.pathname!=='/'||expected.search||expected.hash)throw Error('Private Cloud Shell HTTPS origin required');
const [html,js]=await Promise.all([readFile(new URL('./cloud-connection-check.html',import.meta.url)),readFile(new URL('./cloud-connection-check.mjs',import.meta.url))]);
const headers={'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; script-src 'self' https://www.gstatic.com; connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com; style-src 'unsafe-inline'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'"};
let inFlight=false,last=0;
const s=createServer(async(req,res)=>{function send(status,type,body){res.writeHead(status,{...headers,'Content-Type':type});res.end(body);}try{
if(req.method==='GET'&&new URL(req.url,'http://localhost').pathname==='/')return send(200,'text/html; charset=utf-8',html);
if(req.method==='GET'&&req.url==='/connection-check.mjs')return send(200,'text/javascript; charset=utf-8',js);
if(req.method!=='POST'||!['/api/check','/api/probe'].includes(req.url))return send(404,'text/plain','Not found');
if(req.headers.origin!==expected.origin||!/^application\/json(?:;|$)/i.test(req.headers['content-type']||'')||Number(req.headers['content-length']||0)>9000){console.log('Private request rejected at origin or body gate');return send(403,'application/json','{"verified":false}');}
let size=0;const chunks=[];for await(const chunk of req){size+=chunk.length;if(size>9000)return send(413,'application/json','{"verified":false}');chunks.push(chunk);}
let body;try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{return send(400,'application/json','{"verified":false}');}
if(req.url==='/api/probe')return body?.probe===true?send(200,'application/json','{"reachable":true}'):send(400,'application/json','{"reachable":false}');
const token=body?.idToken;if(typeof token!=='string'||! /^[A-Za-z0-9._-]{20,8192}$/.test(token))return send(403,'application/json','{"verified":false}');
if(inFlight||Date.now()-last<1500)return send(429,'application/json','{"verified":false}');
inFlight=true;last=Date.now();try{const r=await checkWalletHost({config,connections,sessionToken:token});const verified=r.ready;console.log('Private session check: '+(verified?'PASS':'DENIED')+'; officer: '+Boolean(r.sessionScanner));return send(verified?200:403,'application/json',JSON.stringify({verified,scanner:verified&&r.sessionScanner===true}));}finally{inFlight=false;}
}catch{return send(503,'application/json','{"verified":false}');}});s.requestTimeout=15000;s.headersTimeout=10000;s.listen(8081,'127.0.0.1',()=>console.log('Private read-only connection check ready on port 8081'));process.on('SIGTERM',()=>s.close(async()=>{await connections.close();process.exit(0);}));

