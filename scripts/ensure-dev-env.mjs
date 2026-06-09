import { randomBytes } from 'node:crypto'
import { constants } from 'node:fs'
import { access, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

function generateSecret() {
  return randomBytes(32).toString('hex')
}

function setEnvValue(content, key, value) {
  const pattern = new RegExp(`^${key}=.*$`, 'm')

  if (pattern.test(content)) {
    return content.replace(pattern, `${key}=${value}`)
  }

  const suffix = content.endsWith('\n') ? '' : '\n'
  return `${content}${suffix}${key}=${value}\n`
}

export async function ensureDevEnv(projectDir = process.cwd()) {
  const targetPath = join(projectDir, '.env.dev')
  const templatePath = join(projectDir, '.env.dev.example')

  try {
    await access(targetPath, constants.F_OK)
    return { created: false, path: targetPath }
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }

  const apiToken = generateSecret()
  const postgresPassword = generateSecret()
  let content = await readFile(templatePath, 'utf8')

  const jwtSecret = generateSecret()
  const jwtRefreshSecret = generateSecret()

  content = setEnvValue(content, 'API_TOKEN', apiToken)
  content = setEnvValue(content, 'VITE_API_TOKEN', apiToken)
  content = setEnvValue(content, 'POSTGRES_PASSWORD', postgresPassword)
  content = setEnvValue(content, 'JWT_SECRET', jwtSecret)
  content = setEnvValue(content, 'JWT_REFRESH_SECRET', jwtRefreshSecret)
  content = setEnvValue(
    content,
    'DATABASE_URL',
    `postgresql://rsstube:${postgresPassword}@localhost:5432/rsstube`,
  )

  if (!content.endsWith('\n')) content += '\n'

  try {
    await writeFile(targetPath, content, { flag: 'wx' })
  } catch (error) {
    if (error.code === 'EEXIST') return { created: false, path: targetPath }
    throw error
  }

  return { created: true, path: targetPath }
}

async function main() {
  const result = await ensureDevEnv()

  if (result.created) {
    console.log('Created .env.dev with generated API_TOKEN and POSTGRES_PASSWORD.')
    return
  }

  console.log('.env.dev already exists; keeping existing values.')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main()
}
