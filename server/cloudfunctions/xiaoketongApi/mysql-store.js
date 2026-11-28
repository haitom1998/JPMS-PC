const normalized = require('./normalized-store')
const crypto = require('crypto')
const mysql = require('mysql2/promise')

let pool
let schemaReady

function required(name) {
  const value = process.env[name]
  if (!value) throw new Error(`缺少云函数环境变量 ${name}`)
  return value
}

function getPool() {
  if (pool) return pool
  const sslEnabled = String(process.env.MYSQL_SSL || '').toLowerCase() === 'true'
  const ssl = sslEnabled ? {
    rejectUnauthorized: String(process.env.MYSQL_SSL_REJECT_UNAUTHORIZED || 'true').toLowerCase() !== 'false',
    ...(process.env.MYSQL_CA_BASE64 ? { ca: Buffer.from(process.env.MYSQL_CA_BASE64, 'base64').toString('utf8') } : {})
  } : undefined
  pool = mysql.createPool({
    host: required('MYSQL_HOST'),
    port: Number(process.env.MYSQL_PORT || 3306),
    user: required('MYSQL_USER'),
    password: required('MYSQL_PASSWORD'),
    database: required('MYSQL_DATABASE'),
    charset: 'utf8mb4',
    timezone: 'Z',
    waitForConnections: true,
    connectionLimit: Number(process.env.MYSQL_CONNECTION_LIMIT || 5),
    queueLimit: 0,
    enableKeepAlive: true,
    ...(ssl ? { ssl } : {})
  })
  return pool
}

function id() {
  return typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${crypto.randomBytes(12).toString('hex')}`
}

function parseSnapshot(value) {
  if (!value) return {}
  if (typeof value === 'object') return value
  try { return JSON.parse(value) } catch (error) { throw new Error('MySQL 中的机构快照不是有效 JSON') }
}

function membershipRow(row) {
  if (!row) return null
  return {
    _id: row.id,
    openid: row.openid,
    tenantId: row.tenant_id,
    roleKey: row.role_key,
    studentId: row.student_id || '',
    name: row.name || '',
    phone: row.phone || '',
    status: row.status
  }
}

function inviteRow(row) {
  if (!row) return null
  return {
    _id: row.id,
    code: row.code,
    tenantId: row.tenant_id,
    roleKey: row.role_key,
    studentId: row.student_id || '',
    name: row.name || '',
    phone: row.phone || '',
    status: row.status,
    expiresAt: row.expires_at,
    joinedOpenid: row.joined_openid || ''
  }
}

async function ensureSchema() {
  if (schemaReady) return schemaReady
  schemaReady = (async () => {
    const db = getPool()
    if (String(process.env.MYSQL_AUTO_MIGRATE || 'true').toLowerCase() === 'false') {
      await db.query('SELECT id FROM xkt_tenants LIMIT 1')
      await db.query('SELECT tenant_id FROM xkt_business_state LIMIT 1')
      return
    }
    await db.query(`CREATE TABLE IF NOT EXISTS xkt_tenants (
      id VARCHAR(64) PRIMARY KEY,
      owner_openid VARCHAR(128) NOT NULL,
      snapshot LONGTEXT NOT NULL,
      revision BIGINT UNSIGNED NOT NULL DEFAULT 1,
      created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      KEY idx_xkt_tenants_owner (owner_openid)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`)
    await db.query(`CREATE TABLE IF NOT EXISTS xkt_memberships (
      id VARCHAR(64) PRIMARY KEY,
      openid VARCHAR(128) NOT NULL,
      tenant_id VARCHAR(64) NOT NULL,
      role_key VARCHAR(20) NOT NULL,
      student_id VARCHAR(64) NOT NULL DEFAULT '',
      name VARCHAR(100) NOT NULL DEFAULT '',
      phone VARCHAR(32) NOT NULL DEFAULT '',
      status VARCHAR(20) NOT NULL DEFAULT '正常',
      created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      UNIQUE KEY uk_xkt_membership (openid, tenant_id),
      KEY idx_xkt_membership_lookup (openid, status),
      KEY idx_xkt_membership_tenant_role (tenant_id, role_key, status),
      CONSTRAINT fk_xkt_membership_tenant FOREIGN KEY (tenant_id) REFERENCES xkt_tenants(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`)
    await db.query(`CREATE TABLE IF NOT EXISTS xkt_invites (
      id VARCHAR(64) PRIMARY KEY,
      code VARCHAR(64) NOT NULL,
      tenant_id VARCHAR(64) NOT NULL,
      role_key VARCHAR(20) NOT NULL,
      student_id VARCHAR(64) NOT NULL DEFAULT '',
      name VARCHAR(100) NOT NULL DEFAULT '',
      phone VARCHAR(32) NOT NULL DEFAULT '',
      status VARCHAR(20) NOT NULL DEFAULT '待加入',
      expires_at DATETIME(3) NOT NULL,
      joined_openid VARCHAR(128) NOT NULL DEFAULT '',
      joined_at DATETIME(3) NULL,
      created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      UNIQUE KEY uk_xkt_invite_code (code),
      KEY idx_xkt_invite_lookup (code, status),
      CONSTRAINT fk_xkt_invite_tenant FOREIGN KEY (tenant_id) REFERENCES xkt_tenants(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`)
    for (const statement of normalized.schema()) await db.query(statement)
  })().catch(error => { schemaReady = null; throw error })
  return schemaReady
}

async function healthcheck() {
  await ensureSchema()
  const [rows] = await getPool().query('SELECT 1 AS ok')
  return Boolean(rows[0] && rows[0].ok === 1)
}

async function membershipsFor(openid) {
  await ensureSchema()
  const [rows] = await getPool().execute('SELECT * FROM xkt_memberships WHERE openid = ? AND status = ? ORDER BY created_at ASC', [openid, '正常'])
  return rows.map(membershipRow)
}

async function membershipFor(openid, tenantId) {
  await ensureSchema()
  const params = [openid, '正常']
  let sql = 'SELECT * FROM xkt_memberships WHERE openid = ? AND status = ?'
  if (tenantId) { sql += ' AND tenant_id = ?'; params.push(tenantId) }
  sql += ' ORDER BY created_at ASC LIMIT 1'
  const [rows] = await getPool().execute(sql, params)
  return membershipRow(rows[0])
}

async function createTenantWithAdmin(openid, snapshot) {
  await ensureSchema()
  const db = getPool()
  const connection = await db.getConnection()
  const lockName = `xkt_bootstrap_${crypto.createHash('sha256').update(openid).digest('hex').slice(0, 32)}`
  try {
    await connection.query('SELECT GET_LOCK(?, 8)', [lockName])
    const [existing] = await connection.execute('SELECT * FROM xkt_memberships WHERE openid = ? AND status = ? ORDER BY created_at ASC LIMIT 1', [openid, '正常'])
    if (existing[0]) return membershipRow(existing[0])
    await connection.beginTransaction()
    const tenantId = id()
    const membershipId = id()
    await connection.execute('INSERT INTO xkt_tenants (id, owner_openid, snapshot, revision) VALUES (?, ?, ?, 1)', [tenantId, openid, JSON.stringify(snapshot || {})])
    await connection.execute('INSERT INTO xkt_memberships (id, openid, tenant_id, role_key, status) VALUES (?, ?, ?, ?, ?)', [membershipId, openid, tenantId, 'admin', '正常'])
    await normalized.write(connection, tenantId, {}, snapshot || {})
    const plan = normalized.split(snapshot || {})
    await connection.execute('INSERT IGNORE INTO xkt_business_state (tenant_id, metadata, collections) VALUES (?, ?, ?)', [tenantId, JSON.stringify(plan.metadata), JSON.stringify(plan.present)])
    await connection.commit()
    return { _id: membershipId, openid, tenantId, roleKey: 'admin', studentId: '', name: '', phone: '', status: '正常' }
  } catch (error) {
    try { await connection.rollback() } catch (_) {}
    throw error
  } finally {
    try { await connection.query('SELECT RELEASE_LOCK(?)', [lockName]) } catch (_) {}
    connection.release()
  }
}

async function tenantById(tenantId) {
  await ensureSchema()
  const c = await getPool().getConnection()
  try {
    await c.beginTransaction()
    const [rows] = await c.execute('SELECT * FROM xkt_tenants WHERE id = ? LOCK IN SHARE MODE', [tenantId])
    if (!rows[0]) throw new Error('机构数据不存在')
    const business = await normalized.read(c, tenantId)
    const snapshot = business === null ? parseSnapshot(rows[0].snapshot) : business
    await c.commit()
    return { _id: rows[0].id, ownerOpenid: rows[0].owner_openid, snapshot, revision: Number(rows[0].revision || 1), storage: business === null ? 'snapshot' : 'normalized' }
  } catch (error) { await c.rollback(); throw error } finally { c.release() }
}

async function updateTenantSnapshot(tenantId, revision, snapshot) {
  await ensureSchema()
  normalized.split(snapshot)
  const c = await getPool().getConnection()
  try {
    await c.beginTransaction()
    const [rows] = await c.execute('SELECT * FROM xkt_tenants WHERE id = ? FOR UPDATE', [tenantId])
    if (!rows[0] || Number(rows[0].revision) !== Number(revision)) { await c.rollback(); return false }
    const previous = await normalized.read(c, tenantId)
    if (previous === null) {
      await c.execute('UPDATE xkt_tenants SET snapshot = ?, revision = revision + 1, updated_at = CURRENT_TIMESTAMP(3) WHERE id = ?', [JSON.stringify(snapshot), tenantId])
    } else {
      await normalized.write(c, tenantId, previous, snapshot)
      await c.execute('UPDATE xkt_tenants SET revision = revision + 1, updated_at = CURRENT_TIMESTAMP(3) WHERE id = ?', [tenantId])
    }
    await c.commit()
    return true
  } catch (error) { await c.rollback(); throw error } finally { c.release() }
}
async function migrateTenant(tenantId, apply = false) { await ensureSchema(); return normalized.migrate(getPool(), tenantId, apply) }
async function rollbackTenant(tenantId) { await ensureSchema(); return normalized.rollback(getPool(), tenantId) }
async function closePool() { if (pool) await pool.end(); pool = null; schemaReady = null }

async function createInvite(record) {
  await ensureSchema()
  const inviteId = id()
  await getPool().execute(
    'INSERT INTO xkt_invites (id, code, tenant_id, role_key, student_id, name, phone, status, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [inviteId, record.code, record.tenantId, record.roleKey, record.studentId || '', record.name || '', record.phone || '', '待加入', record.expiresAt]
  )
  return inviteId
}

async function inviteForCode(code) {
  await ensureSchema()
  const [rows] = await getPool().execute('SELECT * FROM xkt_invites WHERE code = ? AND status = ? LIMIT 1', [code, '待加入'])
  return inviteRow(rows[0])
}

async function claimInvite(inviteId, openid) {
  const [result] = await getPool().execute(
    'UPDATE xkt_invites SET status = ?, joined_openid = ?, joined_at = CURRENT_TIMESTAMP(3) WHERE id = ? AND status = ? AND expires_at > CURRENT_TIMESTAMP(3)',
    ['加入中', openid, inviteId, '待加入']
  )
  return result.affectedRows === 1
}

async function addMembership(record) {
  await ensureSchema()
  const membershipId = id()
  await getPool().execute(
    `INSERT INTO xkt_memberships (id, openid, tenant_id, role_key, student_id, name, phone, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE role_key = VALUES(role_key), student_id = VALUES(student_id), name = VALUES(name), phone = VALUES(phone), status = VALUES(status)`,
    [membershipId, record.openid, record.tenantId, record.roleKey, record.studentId || '', record.name || '', record.phone || '', '正常']
  )
}

async function setInviteStatus(inviteId, status) {
  await getPool().execute('UPDATE xkt_invites SET status = ? WHERE id = ?', [status, inviteId])
}

async function rollbackInvite(inviteId, openid) {
  await getPool().execute(
    'UPDATE xkt_invites SET status = ?, joined_openid = ?, joined_at = NULL WHERE id = ? AND status = ? AND joined_openid = ?',
    ['待加入', '', inviteId, '加入中', openid]
  )
}

async function updateMembershipPhone(membershipId, phone) {
  await getPool().execute('UPDATE xkt_memberships SET phone = ? WHERE id = ?', [phone, membershipId])
}

async function parentMemberships(tenantId, studentIds = []) {
  await ensureSchema()
  const params = [tenantId, 'parent', '正常']
  let sql = 'SELECT * FROM xkt_memberships WHERE tenant_id = ? AND role_key = ? AND status = ?'
  if (studentIds.length) {
    sql += ` AND student_id IN (${studentIds.map(() => '?').join(',')})`
    params.push(...studentIds)
  }
  sql += ' LIMIT 100'
  const [rows] = await getPool().execute(sql, params)
  return rows.map(membershipRow)
}

async function importLegacy({ tenants = [], memberships = [], invites = [] }) {
  await ensureSchema()
  const connection = await getPool().getConnection()
  try {
    await connection.beginTransaction()
    for (const tenant of tenants) {
      await connection.execute(
        `INSERT INTO xkt_tenants (id, owner_openid, snapshot, revision, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE owner_openid = VALUES(owner_openid), snapshot = VALUES(snapshot), revision = VALUES(revision), updated_at = VALUES(updated_at)`,
        [tenant._id, tenant.ownerOpenid || '', JSON.stringify(tenant.snapshot || {}), Number(tenant.revision || 1), tenant.createdAt || new Date(), tenant.updatedAt || new Date()]
      )
    }
    for (const membership of memberships) {
      await connection.execute(
        `INSERT INTO xkt_memberships (id, openid, tenant_id, role_key, student_id, name, phone, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE role_key = VALUES(role_key), student_id = VALUES(student_id), name = VALUES(name), phone = VALUES(phone), status = VALUES(status)`,
        [membership._id, membership.openid, membership.tenantId, membership.roleKey, membership.studentId || '', membership.name || '', membership.phone || '', membership.status || '正常', membership.createdAt || new Date()]
      )
    }
    for (const invite of invites) {
      await connection.execute(
        `INSERT INTO xkt_invites (id, code, tenant_id, role_key, student_id, name, phone, status, expires_at, joined_openid, joined_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE status = VALUES(status), joined_openid = VALUES(joined_openid), joined_at = VALUES(joined_at)`,
        [invite._id, invite.code, invite.tenantId, invite.roleKey, invite.studentId || '', invite.name || '', invite.phone || '', invite.status || '待加入', invite.expiresAt, invite.joinedOpenid || '', invite.joinedAt || null, invite.createdAt || new Date()]
      )
    }
    await connection.commit()
    return { tenants: tenants.length, memberships: memberships.length, invites: invites.length }
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    connection.release()
  }
}

module.exports = {
  ensureSchema,
  healthcheck,
  membershipFor,
  membershipsFor,
  createTenantWithAdmin,
  tenantById,
  updateTenantSnapshot,
  createInvite,
  inviteForCode,
  claimInvite,
  addMembership,
  setInviteStatus,
  rollbackInvite,
  updateMembershipPhone,
  parentMemberships,
  importLegacy,
  migrateTenant,
  rollbackTenant,
  closePool,
  _test: { parseSnapshot, membershipRow, inviteRow }
}
