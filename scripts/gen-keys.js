'use strict';
// Prints fresh production secrets. Store them in your secret manager, never in the repository.
const crypto = require('node:crypto');
console.log(`DATA_KEY=${crypto.randomBytes(32).toString('base64')}`);
console.log(`EMAIL_PEPPER=${crypto.randomBytes(32).toString('base64')}`);
