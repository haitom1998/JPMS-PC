const fs=require('node:fs')
const config=JSON.parse(fs.readFileSync(process.env.PC_DATABASE_FILE||'/etc/xiaoketong-pc/database.json','utf8'))
for(const [key,value]of Object.entries(config))if(key.startsWith('MYSQL_'))process.env[key]=String(value)
process.env.MYSQL_AUTO_MIGRATE='false'
require('./server.cjs')
