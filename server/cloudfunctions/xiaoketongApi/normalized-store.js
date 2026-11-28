const assert = require('assert')
const crypto = require('crypto')
const tables = Object.freeze({ students: 'xkt_students', courses: 'xkt_courses', classes: 'xkt_classes', classrooms: 'xkt_classrooms', sessions: 'xkt_sessions', registrations: 'xkt_registrations', parents: 'xkt_parents', members: 'xkt_staff', messages: 'xkt_messages', importTasks: 'xkt_import_tasks', works: 'xkt_works', operationLog: 'xkt_operation_logs' })
const json = value => JSON.stringify(value)
function decode(value) { return typeof value === 'string' ? JSON.parse(value) : value }
function split(snapshot) {
  if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) throw new Error('无效机构数据')
  const metadata = {}, collections = {}, present = []
  for (const [key, value] of Object.entries(snapshot)) {
    if (!tables[key]) { metadata[key] = value; continue }
    if (!Array.isArray(value)) throw new Error(`${key} 必须为数组`)
    present.push(key)
    const seen = new Set()
    collections[key] = value.map((item, position) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) throw new Error(`${key} 包含无效记录`)
      if (item.previewOnly) throw new Error('模拟数据不得迁移或同步到数据库')
      const id = item.id == null ? `position:${position}` : `id:${String(item.id)}`
      if (id.length > 191 || seen.has(id)) throw new Error(`${key} 的记录 ID 重复或过长`)
      seen.add(id)
      return { id, position, data: item }
    })
  }
  return { metadata, collections, present }
}
function changes(before, after) {
  const old = new Map(before.map(row => [row.id, row]))
  const nextIds = new Set(after.map(row => row.id))
  return {
    upserts: after.filter(row => !old.has(row.id) || old.get(row.id).position !== row.position || json(old.get(row.id).data) !== json(row.data)),
    deletes: before.filter(row => !nextIds.has(row.id)).map(row => row.id)
  }
}
function schema() {
  const suffix = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin'
  const statements = [
    `CREATE TABLE IF NOT EXISTS xkt_business_state (tenant_id VARCHAR(64) PRIMARY KEY, metadata JSON NOT NULL, collections JSON NOT NULL, schema_version INT NOT NULL DEFAULT 1, updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)) ${suffix}`,
    `CREATE TABLE IF NOT EXISTS xkt_snapshot_backups (tenant_id VARCHAR(64) PRIMARY KEY, revision BIGINT UNSIGNED NOT NULL, snapshot LONGTEXT NOT NULL, sha256 CHAR(64) NOT NULL, created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)) ${suffix}`
  ]
  for (const table of Object.values(tables)) {
    statements.push(`CREATE TABLE IF NOT EXISTS ${table} (
      tenant_id VARCHAR(64) NOT NULL,
      record_key VARCHAR(191) NOT NULL,
      sort_order INT UNSIGNED NOT NULL,
      data JSON NOT NULL,
      student_id VARCHAR(191) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.studentId'))) STORED,
      course_id VARCHAR(191) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.courseId'))) STORED,
      class_id VARCHAR(191) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.classId'))) STORED,
      record_date VARCHAR(32) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.date'))) STORED,
      updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      PRIMARY KEY (tenant_id, record_key), KEY idx_order (tenant_id, sort_order),
      KEY idx_student (tenant_id, student_id), KEY idx_course (tenant_id, course_id),
      KEY idx_class (tenant_id, class_id), KEY idx_date (tenant_id, record_date)
    ) ${suffix}`)
  }
  return statements
}
async function read(connection, tenantId) {
  const [states] = await connection.execute('SELECT metadata, collections FROM xkt_business_state WHERE tenant_id = ?', [tenantId])
  if (!states.length) return null
  const result = decode(states[0].metadata)
  for (const key of decode(states[0].collections)) {
    if (!tables[key]) throw new Error('数据库包含未知业务表')
    const [rows] = await connection.execute(`SELECT record_key, sort_order, data FROM ${tables[key]} WHERE tenant_id = ? ORDER BY sort_order`, [tenantId])
    result[key] = rows.map(row => decode(row.data))
  }
  return result
}
async function write(connection, tenantId, previous, next) {
  const before = split(previous), after = split(next)
  for (const [key, table] of Object.entries(tables)) {
    const delta = changes(before.collections[key] || [], after.collections[key] || [])
    for (const id of delta.deletes) await connection.execute(`DELETE FROM ${table} WHERE tenant_id = ? AND record_key = ?`, [tenantId, id])
    for (const row of delta.upserts) await connection.execute(`INSERT INTO ${table} (tenant_id, record_key, sort_order, data) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE sort_order = VALUES(sort_order), data = VALUES(data)`, [tenantId, row.id, row.position, json(row.data)])
  }
  if (json(before.metadata) !== json(after.metadata) || json(before.present) !== json(after.present)) {
    await connection.execute('INSERT INTO xkt_business_state (tenant_id, metadata, collections) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE metadata = VALUES(metadata), collections = VALUES(collections)', [tenantId, json(after.metadata), json(after.present)])
  }
}
async function migrate(pool, tenantId, apply = false) {
  const c = await pool.getConnection()
  try {
    await c.beginTransaction()
    const [rows] = await c.execute('SELECT * FROM xkt_tenants WHERE id = ? FOR UPDATE', [tenantId])
    if (!rows[0]) throw new Error('机构不存在')
    if (await read(c, tenantId)) { await c.rollback(); return { migrated: false, alreadyMigrated: true } }
    const snapshot = decode(rows[0].snapshot), plan = split(snapshot)
    const counts = Object.fromEntries(Object.entries(plan.collections).map(([key, items]) => [key, items.length]))
    if (!apply) { await c.rollback(); return { dryRun: true, counts, revision: rows[0].revision } }
    const raw = json(snapshot)
    await c.execute('INSERT IGNORE INTO xkt_snapshot_backups (tenant_id, revision, snapshot, sha256) VALUES (?, ?, ?, ?)', [tenantId, rows[0].revision, raw, crypto.createHash('sha256').update(raw).digest('hex')])
    // No marker means no published normalized data. Clear remnants of an interrupted manual import.
    for (const table of Object.values(tables)) await c.execute(`DELETE FROM ${table} WHERE tenant_id = ?`, [tenantId])
    await write(c, tenantId, {}, snapshot)
    await c.execute('INSERT IGNORE INTO xkt_business_state (tenant_id, metadata, collections) VALUES (?, ?, ?)', [tenantId, json(plan.metadata), json(plan.present)])
    assert.deepStrictEqual(await read(c, tenantId), snapshot, '迁移前后数据不一致，事务已回滚')
    await c.execute('UPDATE xkt_tenants SET revision = revision + 1 WHERE id = ?', [tenantId])
    await c.commit()
    return { migrated: true, counts }
  } catch (error) { await c.rollback(); throw error } finally { c.release() }
}
async function rollback(pool, tenantId) {
  const c = await pool.getConnection()
  try {
    await c.beginTransaction()
    const [rows] = await c.execute('SELECT * FROM xkt_tenants WHERE id = ? FOR UPDATE', [tenantId])
    if (!rows[0]) throw new Error('机构不存在')
    const current = await read(c, tenantId)
    if (current === null) { await c.rollback(); return { rolledBack: false } }
    // Export CURRENT rows, not the historical backup, so post-migration edits survive rollback.
    await c.execute('UPDATE xkt_tenants SET snapshot = ?, revision = revision + 1 WHERE id = ?', [json(current), tenantId])
    await c.execute('DELETE FROM xkt_business_state WHERE tenant_id = ?', [tenantId])
    await c.commit()
    return { rolledBack: true }
  } catch (error) { await c.rollback(); throw error } finally { c.release() }
}
module.exports = { tables, split, changes, schema, read, write, migrate, rollback }
