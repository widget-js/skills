import * as fs from 'fs';
import * as path from 'path';
import { ZipArchive, ArchiverError } from 'archiver';

const PROJECT_ROOT = path.resolve(__dirname, '..');
const WIDGET_DIR = path.join(PROJECT_ROOT, 'widget');
const OUTPUT_ZIP = path.join(PROJECT_ROOT, 'widget.zip');

function packWidget(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (!fs.existsSync(WIDGET_DIR)) {
      reject(new Error(`Widget directory not found: ${WIDGET_DIR}`));
      return;
    }

    const output = fs.createWriteStream(OUTPUT_ZIP);
    const archive = new ZipArchive({
      zlib: { level: 9 }
    });

    output.on('close', () => {
      const sizeMB = (archive.pointer() / 1024 / 1024).toFixed(2);
      console.log(`Widget packaged successfully: ${OUTPUT_ZIP}`);
      console.log(`  Total size: ${sizeMB} MB`);
      resolve();
    });

    output.on('error', (err: Error) => {
      reject(err);
    });

    archive.on('warning', (err: ArchiverError) => {
      if (err.code === 'ENOENT') {
        console.warn(`Warning: ${err.message}`);
      } else {
        reject(err);
      }
    });

    archive.on('error', (err: ArchiverError) => {
      reject(err);
    });

    archive.pipe(output);
    archive.directory(WIDGET_DIR, 'widget');
    archive.finalize();
  });
}

packWidget().catch((err: Error) => {
  console.error('Failed to package widget:', err.message);
  process.exit(1);
});
