const { Schema, model } = require('mongoose');

module.exports = model('RecurringBill', new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 100 },
  amount: { type: Number, required: true, min: 0.01 },
  category: { type: String, trim: true, maxlength: 50, default: 'Bills' },
  frequency: { type: String, enum: ['daily', 'weekly', 'monthly', 'yearly'], required: true },
  dueDate: { type: Date, required: true },
  anchorDay: { type: Number, min: 1, max: 31 },
  status: { type: String, enum: ['active', 'paused'], default: 'active' }
}, { timestamps: true }));
