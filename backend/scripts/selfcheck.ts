import assert from 'node:assert';
import { hashPassword, verifyPassword } from '../src/utils/password.ts';
import { signJwt, verifyJwt } from '../src/utils/jwt.ts';
import { distanceMeters } from '../src/utils/geo.ts';

const hash = await hashPassword('secret123');
assert.ok(hash.startsWith('pbkdf2$'), 'hash format');
assert.equal(await verifyPassword('secret123', hash), true, 'correct password accepted');
assert.equal(await verifyPassword('wrong', hash), false, 'wrong password rejected');

const token = await signJwt({ sub: 'u1', username: 'rey' }, 'topsecret');
const payload = await verifyJwt(token, 'topsecret');
assert.equal(payload?.sub, 'u1', 'jwt roundtrip');
assert.equal(await verifyJwt(token, 'other-secret'), null, 'wrong secret rejected');

const [header, , signature] = token.split('.');
const forgedBody = Buffer.from(JSON.stringify({ sub: 'hacker', exp: 9_999_999_999 })).toString('base64url');
assert.equal(await verifyJwt(`${header}.${forgedBody}.${signature}`, 'topsecret'), null, 'forged payload rejected');

assert.ok(distanceMeters(-10.1772, 123.6064, -10.1772, 123.6064) < 0.001, 'same point is 0m');
assert.ok(distanceMeters(-10.1772, 123.6064, -10.1782, 123.6064) > 100, 'one lat tick > 100m');

console.log('selfcheck OK');
