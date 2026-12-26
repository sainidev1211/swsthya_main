import http from 'node:http';
import {handler} from './runtime.mjs';
const port=Number(process.env.SWASTHYA_API_PORT||5100);
http.createServer(handler).listen(port,'127.0.0.1',()=>console.log('Swasthya private API running on loopback port '+port));
