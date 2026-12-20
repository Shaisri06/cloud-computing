const { Schema, model } = require('mongoose');

const schema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  category: { type: String, required: true, trim: true, maxlength: 50 },
  limit: { type: Number, required: true, min: 0.01 },
  month: { type: Number, required: true, min: 1, max: 12 },
  year: { type: Number, required: true, min: 2000, max: 2100 }
}, { timestamps: true });

schema.index({ userId: 1, category: 1, year: 1, month: 1 }, { unique: true });

module.exports = model('Budget', schema);
