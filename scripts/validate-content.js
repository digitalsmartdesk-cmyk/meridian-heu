'use strict';
// Checks data/tests.json against the content rules. Exit code 1 on errors; warnings are printed.
const fs = require('node:fs');
const { validate } = require('../src/server/content');
const file = process.argv[2] || 'data/tests.json';
const { errors, warnings } = validate(JSON.parse(fs.readFileSync(file, 'utf8')));
for (const w of warnings) console.log('warning:', w);
for (const e of errors) console.log('error:', e);
console.log(errors.length ? `${errors.length} error(s)` : 'content ok');
process.exit(errors.length ? 1 : 0);
