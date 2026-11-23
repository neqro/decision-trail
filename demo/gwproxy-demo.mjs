import http from 'node:http';
import { execFile } from 'node:child_process';
const TARGET='https://one-atlas-sgci.atlassian.net/gateway/api/graphql';
http.createServer((req,res)=>{let b=[];req.on('data',c=>b.push(c));req.on('end',()=>{
 const body=Buffer.concat(b).toString();
 const args=['-s','-X','POST',TARGET,'-H','Content-Type: application/json','--data-binary','@-','-w','\n%{http_code}'];
 const p=execFile('curl',args,{maxBuffer:50e6},(e,out)=>{const i=out.lastIndexOf('\n');const code=+out.slice(i+1)||502;res.writeHead(code,{'Content-Type':'application/json'});res.end(out.slice(0,i));});
 p.stdin.end(body);});}).listen(8788,'127.0.0.1');
