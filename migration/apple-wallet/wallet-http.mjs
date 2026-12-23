import {createServer} from 'node:http';

const ALLOW_HEADERS='Authorization, Content-Type';
const ALLOW_METHODS='GET, POST, DELETE, OPTIONS';
const responseHeaders={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
export function createWalletHTTPServer({service,serviceURL,allowedOrigins=['https://boneshakerssocialclub.org'],maxBodyBytes=4096}){
  if(typeof service?.handle!=='function')throw Error('Wallet service required');
  const base=new URL(serviceURL);
  if(base.protocol!=='https:'||base.username||base.password||base.search||base.hash)throw Error('HTTPS public service URL required');
  const origins=new Set(allowedOrigins.map(s=>{const u=new URL(s);if(u.protocol!=='https:'||u.origin!==s)throw Error('Exact HTTPS origin required');return s;}));
  const server=createServer(async(req,res)=>{
    const origin=req.headers.origin;
    function fail(code,message){if(res.headersSent){res.destroy();return;}res.writeHead(code,{...responseHeaders,...(origin&&origins.has(origin)?{'Access-Control-Allow-Origin':origin,Vary:'Origin'}:{})});res.end(message);}
    try{
      if(origin&&!origins.has(origin)){fail(403,'Origin not allowed');return;}
      if(!req.url?.startsWith('/')||req.url.startsWith('//')||req.url.includes('\\')){fail(400,'Invalid route');return;}
      const url=new URL(req.url,base.origin);
      if(url.origin!==base.origin){fail(400,'Invalid route');return;}
      if(req.method==='OPTIONS'){
        if(!origin||!origins.has(origin)){fail(403);return;}
        res.writeHead(204,{...responseHeaders,'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':ALLOW_METHODS,'Access-Control-Allow-Headers':ALLOW_HEADERS,'Access-Control-Max-Age':'600',Vary:'Origin'});res.end();return;
      }
      if(!['GET','POST','DELETE'].includes(req.method)){fail(405);return;}
      let chunks=[],size=0;
      const length=Number(req.headers['content-length']??0);
      if(!Number.isFinite(length)||length>maxBodyBytes){fail(413,'Request too large');req.resume();return;}
      for await(const chunk of req){size+=chunk.length;if(size>maxBodyBytes){fail(413,'Request too large');req.resume();return;}chunks.push(chunk);}
      if(req.method==='GET'&&size){fail(400,'Invalid request');return;}
      const headers=new Headers();
      for(const key of ['authorization','content-type','if-modified-since'])if(typeof req.headers[key]==='string')headers.set(key,req.headers[key]);
      const request=new Request(url,{method:req.method,headers,...(size?{body:Buffer.concat(chunks)}:{})});
      const reply=await service.handle(request);
      const out={...Object.fromEntries(reply.headers),...responseHeaders,...(origin?{'Access-Control-Allow-Origin':origin,Vary:'Origin'}:{})};
      const body=await reply.arrayBuffer();
      res.writeHead(reply.status,out);res.end(Buffer.from(body));
    }catch{fail(503,'Wallet service temporarily unavailable');}
  });
  server.requestTimeout=15000;server.headersTimeout=10000;server.keepAliveTimeout=5000;
  return server;
}
