import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

export async function writeDiagnostics({ diagnosticsPath, manifest }) {
  const diagnostics = {
    url: manifest.url,
    finalUrl: manifest.finalUrl,
    title: manifest.title,
    source: manifest.source,
    adapter: manifest.adapter,
    quality: manifest.quality,
    warnings: manifest.warnings,
    metrics: manifest.metrics,
    failedImages: manifest.failedImages
  };

  await mkdir(path.dirname(diagnosticsPath), { recursive: true });
  await writeFile(diagnosticsPath, `${JSON.stringify(diagnostics, null, 2)}\n`, 'utf8');
}
