// Run only from an operator environment with the existing MYSQL_* credentials.
const store = require('./mysql-store')
async function main(args) {
  const index = args.indexOf('--tenant')
  const tenantId = index >= 0 ? args[index + 1] : ''
  if (!tenantId || tenantId.startsWith('--') || (args.includes('--apply') && args.includes('--rollback'))) throw new Error('用法: node migrate-normalized.js --tenant <机构ID> [--apply | --rollback]；默认仅预检')
  try {
    const result = args.includes('--rollback') ? await store.rollbackTenant(tenantId) : await store.migrateTenant(tenantId, args.includes('--apply'))
    console.log(JSON.stringify(result, null, 2))
  } finally { await store.closePool() }
}
if (require.main === module) main(process.argv.slice(2)).catch(error => { console.error(error.message); process.exitCode = 1 })
module.exports = { main }
