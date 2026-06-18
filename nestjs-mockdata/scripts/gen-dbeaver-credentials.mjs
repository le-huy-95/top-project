/**
 * Sinh file credentials-config.json (đã mã hoá) cho DBeaver để lưu sẵn
 * username/password cho kết nối PostgreSQL datamock.
 *
 * DBeaver mã hoá file này bằng AES-128-CBC, key cố định trong source code,
 * IV toàn 0, và chèn 16 byte ngẫu nhiên ở đầu plaintext.
 */

import crypto from 'crypto';
import fs from 'fs';

const KEY = Buffer.from('babb4a9f774ab853c96c2d653dfe544a', 'hex');
const IV = Buffer.alloc(16, 0);

const credentials = {
  'postgres-datamock-1': {
    '#connection': {
      user: 'mockuser',
      password: 'mockpass',
    },
  },
};

const json = Buffer.from(JSON.stringify(credentials), 'utf8');
const prefix = crypto.randomBytes(16);
const plain = Buffer.concat([prefix, json]);

const cipher = crypto.createCipheriv('aes-128-cbc', KEY, IV);
const encrypted = Buffer.concat([cipher.update(plain), cipher.final()]);

const outPath = process.argv[2];
if (!outPath) {
  console.error('Usage: node gen-dbeaver-credentials.mjs <output-path>');
  process.exit(1);
}

fs.writeFileSync(outPath, encrypted);
console.log('WROTE', encrypted.length, 'bytes to', outPath);
