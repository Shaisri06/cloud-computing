const { Schema, model } = require('mongoose');

const schema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 100 },
  amount: { type: Number, required: true, min: 0.01 },
  type: { type: String, enum: ['income', 'expense'], required: true },
  category: { type: String, required: true, trim: true, maxlength: 50 },
  date: { type: Date, required: true },
  paymentMethod: { type: String, trim: true, maxlength: 50, default: 'Cash' },
  description: { type: String, trim: true, maxlength: 300, default: '' }
}, { timestamps: true });

schema.index({ userId: 1, date: -1 });
schema.index({ userId: 1, type: 1, category: 1, date: -1 });

module.exports = model('Transaction', schema);
