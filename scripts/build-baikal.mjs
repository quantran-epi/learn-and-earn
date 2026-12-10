import fs from 'fs';
import { decodePNG } from './decode.mjs';
const Z=12, CX=3267, CY=1330, TX=3, TY=3, T=256;
const W=TX*T, H=TY*T;
const big=new Float32Array(W*H);
for(let ty=0;ty<TY;ty++)for(let tx=0;tx<TX;tx++){
  const img=decodePNG(fs.readFileSync(`/tmp/baikal/${Z}_${CX+tx-1}_${CY+ty-1}.png`));
  for(let y=0;y<T;y++)for(let x=0;x<T;x++){
    const i=(y*img.w+x)*img.ch;
    big[(ty*T+y)*W+(tx*T+x)] = img.data[i]*256+img.data[i+1]+img.data[i+2]/256-32768;
  }
}
const S=256, OX=320, OY=480;
const out=new Int16Array(S*S);
for(let j=0;j<S;j++)for(let i=0;i<S;i++) out[j*S+i]=Math.round(big[(OY+j)*W+OX+i]);
let mn=1e9,mx=-1e9,water=0;
for(const v of out){if(v<mn)mn=v;if(v>mx)mx=v;if(v<456)water++;}
console.log('grid',S,'min',mn,'max',mx,'water%',(water/(S*S)*100).toFixed(1));
console.log('cell size m:', (256*3/ S * 0.0088).toFixed(0)); // rough
const b64=Buffer.from(out.buffer).toString('base64');
const p='/Users/tranducquan/Working/Personal/learn-and-earn/docs/tex/baikal_dem.json';
fs.writeFileSync(p,JSON.stringify({N:S,base:mn,span:mx-mn,lake:456,b64}));
console.log('written KB',(fs.statSync(p).size/1024).toFixed(0));
