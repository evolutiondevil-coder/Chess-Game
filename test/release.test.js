import test from 'node:test'; import assert from 'node:assert'; import fs from 'node:fs'; import crypto from 'node:crypto';
import { VERSION, CODE } from '../src/js/version.js';
const v = JSON.parse(fs.readFileSync('release/version.json')), html = fs.readFileSync('release/tsaritsa.html');
test('version.json отговаря на файла, който телефонът ще изтегли', () => { assert.equal(v.sha256, crypto.createHash('sha256').update(html).digest('hex')); assert.equal(v.size, html.length); assert.equal(v.code, CODE); assert.equal(v.version, VERSION); assert.ok(v.notes.length); });
test('файлът е самостоятелен и без лични данни', () => { const s = html.toString(); assert.ok(!/<script[^>]+src=|<link[^>]+href="http/.test(s)); assert.ok(!/@(hotmail|gmail)\./i.test(s)); });
