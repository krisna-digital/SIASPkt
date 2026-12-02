import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { splitTemplateDocx, analyzeTemplate } from '../src/utils/templateSplitter.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const source = path.join(root, 'assets', 'source', 'template-spt-original.docx')
const outDir = path.join(root, 'public', 'templates')

console.log('Membaca template asli:', source)
const original = await readFile(source)
const parts = splitTemplateDocx(original)

await mkdir(outDir, { recursive: true })

for (const [type, buffer] of Object.entries(parts)) {
  const analysis = analyzeTemplate(buffer, type)
  const target = path.join(outDir, `${type}.docx`)
  await writeFile(target, buffer)
  console.log(`\n[${type.toUpperCase()}] -> ${path.relative(root, target)} (${buffer.length.toLocaleString()} bytes)`)
  console.log('  Placeholder :', analysis.tags.join(', '))
  console.log('  Header      :', analysis.hasHeader ? 'OK' : 'TIDAK ADA')
  console.log('  Nomor surat :', analysis.hasNumberLine ? 'OK' : 'TIDAK ADA')
  console.log('  TTD marker  :', analysis.hasSignatureMarker ? 'OK' : 'TIDAK ADA')
  if (!analysis.valid) {
    console.error('  MISSING     :', analysis.missing.join(', '))
    process.exitCode = 1
  }
}

console.log('\nSelesai. Kedua template siap diunggah ke Supabase Storage / public/templates.')
