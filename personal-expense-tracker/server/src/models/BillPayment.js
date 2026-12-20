const { Schema, model } = require('mongoose');

module.exports = model('BillPayment', new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  billId: { type: Schema.Types.ObjectId, ref: 'RecurringBill', required: true, index: true },
  title: { type: String, required: true, trim: true },
  amount: { type: Number, required: true, min: 0.01 },
  dueDate: { type: Date },
  paidAt: { type: Date, required: true },
  transactionId: { type: Schema.Types.ObjectId, ref: 'Transaction', default: null }
}, { timestamps: true }));
