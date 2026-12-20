const { Schema, model } = require('mongoose');

module.exports = model('SavingsGoal', new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 100 },
  targetAmount: { type: Number, required: true, min: 0.01 },
  deadline: { type: Date, default: null }
}, { timestamps: true }));
