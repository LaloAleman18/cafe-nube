import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
const root = new URL('../', import.meta.url);
let template = readFileSync(new URL('.env.example', root), 'utf8');
for (const key of ['DB_PASSWORD', 'MYSQL_ROOT_PASSWORD', 'JWT_SECRET', 'ADMIN_PASSWORD']) {
  template = template.replace(new RegExp('^' + key + '=\\r?$', 'm'), key + '=' + randomBytes(36).toString('base64'));
}
template = template.replace('ADMIN_EMAIL=', 'ADMIN_EMAIL=admin@cafe.local');
writeFileSync(new URL('.env', root), template, {flag:'wx', mode:0o600});
console.log('Archivo .env creado. Consulta allí el acceso administrativo local.');
