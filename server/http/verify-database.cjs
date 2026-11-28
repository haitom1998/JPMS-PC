// Exercise normalized SQL writes inside a transaction, then always roll back.
const fs=require('node:fs'),assert=require('node:assert/strict')
const mysql=require('mysql2/promise'),normalized=require('../cloudfunctions/xiaoketongApi/normalized-store')
const {toPC,mergePC}=require('./adapter.cjs')
async function main(){
 const e=JSON.parse(fs.readFileSync('/etc/xiaoketong-pc/database.json','utf8'))
 const c=await mysql.createConnection({host:e.MYSQL_HOST,port:Number(e.MYSQL_PORT||3306),user:e.MYSQL_USER,password:e.MYSQL_PASSWORD,database:e.MYSQL_DATABASE})
 try{
  const [tenants]=await c.execute('SELECT id FROM xkt_tenants')
  for(const tenant of tenants){
   await c.beginTransaction()
   try{
    const [rows]=await c.execute('SELECT revision FROM xkt_tenants WHERE id=? FOR UPDATE',[tenant.id])
    const before=await normalized.read(c,tenant.id),m={roleKey:'admin',name:before.currentUser?.name||'管理员'}
    const pc=toPC(before,m)
    assert.deepEqual(mergePC(before,pc,m),before,'no-op changed database snapshot')
    pc.students[0].name+='（事务回滚验证）'
    const next=mergePC(before,pc,m)
    await normalized.write(c,tenant.id,before,next)
    assert.deepEqual(await normalized.read(c,tenant.id),next)
    await c.rollback()
    assert.deepEqual(await normalized.read(c,tenant.id),before)
    const [after]=await c.execute('SELECT revision FROM xkt_tenants WHERE id=?',[tenant.id]);assert.equal(after[0].revision,rows[0].revision)
    console.log('Tenant round-trip/write/rollback passed; students:',pc.students.length)
   }catch(e){await c.rollback();throw e}
  }
 }finally{await c.end()}
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
