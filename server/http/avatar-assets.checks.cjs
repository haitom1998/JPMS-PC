const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const {createAvatarHandler}=require('./avatar-assets.cjs'),manifest=require('./avatar-manifest.json')
function response(){return{status:0,headers:{},writeHead(s,h){this.status=s;this.headers=h;return this},end(b){this.body=b}}}
test('all seven avatars use exactly the mini-program COS objects, with verified cache',async()=>{
 let calls=0;const handler=createAvatarHandler({async getObject({Key}){calls++;return{Body:fs.readFileSync(path.resolve(__dirname,'../../..','output/cos/releases',manifest.release,Key))}}},{COS_ASSET_BUCKET:'test',COS_REGION:'test'})
 assert.equal(manifest.assets.length,7)
 for(const a of manifest.assets){for(let i=0;i<2;i++){const r=response();await handler({},r,'/api/assets/avatars/'+a.localPath.split('/').pop());assert.equal(r.status,200);assert.equal(r.headers['X-Xiaoketong-Asset-Source'],'cos')}}assert.equal(calls,7)
 const r=response();await handler({},r,'/api/assets/avatars/../secret');assert.equal(r.status,404)
})
test('corrupt COS bytes are rejected',async()=>{const r=response();await createAvatarHandler({async getObject(){return{Body:'bad'}}},{})({},r,'/api/assets/avatars/sloth-blue.jpg');assert.equal(r.status,502)})
