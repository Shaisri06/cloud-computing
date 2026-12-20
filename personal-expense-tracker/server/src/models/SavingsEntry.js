const { Schema, model } = require('mongoose');

const schema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  goalId: { type: Schema.Types.ObjectId, ref: 'SavingsGoal', required: true, index: true },
  amount: { type: Number, required: true, min: 0.01 },
  date: { type: Date, required: true },
  note: { type: String, trim: true, maxlength: 200, default: '' }
}, { timestamps: true });

module.exports = model('SavingsEntry', schema);
