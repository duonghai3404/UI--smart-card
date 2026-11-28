import { spawnSync } from 'node:child_process';
import { verify, generateKeyPairSync } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const directory = dirname(fileURLToPath(import.meta.url));
const output = join(directory, 'build');
mkdirSync(output, { recursive: true });
const compiled = spawnSync('javac', ['-d', output, join(directory, 'CryptoProbe.java')], { encoding: 'utf8' });
if (compiled.status !== 0) throw new Error(`javac failed: ${compiled.stderr}`);
const executed = spawnSync('java', ['-cp', output, 'CryptoProbe'], { encoding: 'utf8' });
if (executed.status !== 0) throw new Error(`Java probe failed: ${executed.stderr}`);
const [publicKeyBase64, signatureBase64] = executed.stdout.trim().split(/\r?\n/);
if (!publicKeyBase64 || !signatureBase64) throw new Error('Missing Java probe output');
const publicKey = { key: Buffer.from(publicKeyBase64, 'base64'), format: 'der', type: 'spki', dsaEncoding: 'ieee-p1363' };
const signature = Buffer.from(signatureBase64, 'base64');
const payload = Buffer.from('ssc-crypto-poc-v1', 'ascii');
if (signature.length !== 64 || !verify('sha256', payload, publicKey, signature)) {
  throw new Error('Java P-256 raw signature failed Node verification');
}
if (verify('sha256', Buffer.from('ssc-crypto-poc-v2', 'ascii'), publicKey, signature)) {
  throw new Error('Tampered payload was accepted');
}
const anotherKey = generateKeyPairSync('ec', { namedCurve: 'prime256v1' }).publicKey;
if (verify('sha256', payload, { key: anotherKey, dsaEncoding: 'ieee-p1363' }, signature)) {
  throw new Error('Wrong key was accepted');
}
console.log('PASS: Java SE P-256 r||s verifies in Node; tampering and wrong key rejected.');
console.log('LIMIT: This does not validate Java Card API, jCardSim, APDU, or persistence.');
