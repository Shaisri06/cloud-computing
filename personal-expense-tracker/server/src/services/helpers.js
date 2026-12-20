const mongoose = require('mongoose');

exports.oid = (id) => new mongoose.Types.ObjectId(String(id));
exports.round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
