const {createHash}=require('node:crypto')
const manifest=require('./avatar-manifest.json')
function createAvatarHandler(cos,config){
 const cache=new Map()
 return async function(req,res,route){
  const asset=manifest.assets.find(a=>route===`/api/assets/avatars/${a.localPath.split('/').pop()}`)
  if(!asset){res.writeHead(404).end();return}
  try{
   let body=cache.get(asset.key)
   if(!body){const result=await cos.getObject({Bucket:config.COS_ASSET_BUCKET,Region:config.COS_REGION,Key:asset.key});body=Buffer.from(result.Body);if(body.length!==asset.bytes||createHash('sha256').update(body).digest('hex')!==asset.sha256)throw Error('checksum');cache.set(asset.key,body)}
   res.writeHead(200,{'Content-Type':'image/jpeg','Content-Length':body.length,'Cache-Control':'private, max-age=3600','X-Content-Type-Options':'nosniff','X-Xiaoketong-Asset-Source':'cos','X-Xiaoketong-Asset-Release':manifest.release});res.end(body)
  }catch{res.writeHead(502,{'Cache-Control':'no-store'}).end('Avatar unavailable')}
 }
}
let handler
exports.serve=async(req,res,route)=>{
 if(!handler){const fs=require('node:fs');const config=JSON.parse(fs.readFileSync(process.env.PC_COS_FILE||'/etc/xiaoketong-pc/cos.json','utf8'));const COS=require('cos-nodejs-sdk-v5');handler=createAvatarHandler(new COS({SecretId:config.COS_SECRET_ID,SecretKey:config.COS_SECRET_KEY}),config)}
 return handler(req,res,route)
}
exports.createAvatarHandler=createAvatarHandler
