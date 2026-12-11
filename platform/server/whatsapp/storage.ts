import { randomUUID } from 'node:crypto'
import { dirname } from 'node:path'
import { link, mkdir, rename, unlink, writeFile } from 'node:fs/promises'

/** Publish complete files atomically, including when a new job is first accepted. */
export async function saveJson(path: string, value: unknown, createOnly = false): Promise<boolean> {
  await mkdir(dirname(path), { recursive: true, mode: 0o700 })
  const temporary = `${path}.${randomUUID()}.tmp`
  try {
    await writeFile(temporary, JSON.stringify(value, null, 2), { mode: 0o600 })
    if (createOnly) {
      try { await link(temporary, path) }
      catch (error) { if ((error as NodeJS.ErrnoException).code === 'EEXIST') return false; throw error }
    } else await rename(temporary, path)
    return true
  } finally {
    await unlink(temporary).catch(error => { if (error.code !== 'ENOENT') throw error })
  }
}
