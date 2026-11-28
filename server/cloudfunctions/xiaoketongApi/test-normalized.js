const assert = require('assert')
const n = require('./normalized-store')
const clone = x => JSON.parse(JSON.stringify(x))
class MemoryConnection {
  constructor(snapshot) { this.state = { tenants: { a: { id: 'a', revision: 4, snapshot: JSON.stringify(snapshot) }, b: { id: 'b', revision: 1, snapshot: '{}' } }, markers: {}, backups: {}, tables: {} }; this.fail = false }
  async getConnection() { return this }
  async beginTransaction() { this.previous = clone(this.state) }
  async commit() { this.previous = null }
  async rollback() { if (this.previous) this.state = this.previous; this.previous = null }
  release() {}
  async execute(sql, p) {
    if (sql.startsWith('SELECT * FROM xkt_tenants')) return [[this.state.tenants[p[0]]].filter(Boolean)]
    if (sql.startsWith('SELECT metadata')) return [[this.state.markers[p[0]]].filter(Boolean)]
    if (sql.startsWith('SELECT record_key')) {
      const table = sql.match(/FROM (\w+)/)[1]
      return [Object.values(this.state.tables[table] || {}).filter(x => x.tenant === p[0]).sort((a,b)=>a.sort_order-b.sort_order)]
    }
    if (sql.startsWith('INSERT IGNORE INTO xkt_snapshot_backups')) { this.state.backups[p[0]] ||= { revision:p[1], snapshot:p[2] }; return [{}] }
    if (sql.startsWith('INSERT') && sql.includes('INTO xkt_business_state')) {
      if (!sql.startsWith('INSERT IGNORE') || !this.state.markers[p[0]]) this.state.markers[p[0]] = { metadata:p[1], collections:p[2] }
      return [{}]
    }
    if (sql.startsWith('DELETE FROM xkt_business_state')) { delete this.state.markers[p[0]]; return [{}] }
    if (sql.startsWith('INSERT INTO')) {
      const table=sql.match(/INTO (\w+)/)[1]; this.state.tables[table] ||= {}
      this.state.tables[table][`${p[0]}/${p[1]}`]={tenant:p[0],record_key:p[1],sort_order:p[2],data:p[3]}
      if (this.fail) throw new Error('injected write failure')
      return [{}]
    }
    if (sql.startsWith('DELETE FROM')) {
      const table=sql.match(/FROM (\w+)/)[1]
      for(const [key,row] of Object.entries(this.state.tables[table] || {})) if(row.tenant===p[0] && (p.length===1 || row.record_key===p[1])) delete this.state.tables[table][key]
      return [{}]
    }
    if(sql.startsWith('UPDATE xkt_tenants SET snapshot')) { this.state.tenants[p[1]].snapshot=p[0];this.state.tenants[p[1]].revision++;return [{}] }
    if(sql.startsWith('UPDATE xkt_tenants SET revision')) {this.state.tenants[p[0]].revision++;return [{}]}
    throw Error(`Unsupported SQL ${sql}`)
  }
}
async function run() {
  const snapshot={institution:{name:'机构'},students:[{id:'s',name:'张',remaining:0}],registrations:[{id:'o',studentId:'s',amount:0,confirmed:false,note:'😀',extra:{nested:true}}],sessions:[{id:'l',attendance:{s:'present'}}],works:[],operationLog:[{action:'legacy without id'}],customSettings:{x:1}}
  const db=new MemoryConnection(snapshot), original=clone(db.state)
  assert((await n.migrate(db,'a')).dryRun);assert.deepStrictEqual(db.state,original)
  db.fail=true;await assert.rejects(n.migrate(db,'a',true));assert.deepStrictEqual(db.state,original);db.fail=false
  assert((await n.migrate(db,'a',true)).migrated);assert.deepStrictEqual(await n.read(db,'a'),snapshot)
  assert((await n.migrate(db,'a',true)).alreadyMigrated)
  assert.equal(await n.read(db,'b'),null)
  const edited=clone(snapshot);edited.students[0].name='李';edited.registrations=[]
  await db.beginTransaction();await n.write(db,'a',snapshot,edited);await db.commit();assert.deepStrictEqual(await n.read(db,'a'),edited)
  assert.deepStrictEqual(JSON.parse(db.state.backups.a.snapshot),snapshot)
  await n.rollback(db,'a');assert.deepStrictEqual(JSON.parse(db.state.tenants.a.snapshot),edited);assert.equal(await n.read(db,'a'),null)
  await n.migrate(db,'a',true);assert.deepStrictEqual(await n.read(db,'a'),edited)
  const rows=n.split(snapshot).collections.students;assert.deepStrictEqual(n.changes(rows,rows),{upserts:[],deletes:[]})
  assert.throws(()=>n.split({students:[{id:'x'},{id:'x'}]}));assert.throws(()=>n.split({students:[{id:'p',previewOnly:true}]}))
  // Reading an absent collection must not manufacture empty arrays or lose unknown fields.
  assert(!Object.hasOwn(await n.read(db,'a'),'courses'))
  console.log('normalized-tests-pass: dry-run, rollback-on-error, exact roundtrip, idempotence, isolation, delta writes, current-data rollback, duplicate IDs, preview exclusion')
}
run().catch(error=>{console.error(error);process.exitCode=1})
