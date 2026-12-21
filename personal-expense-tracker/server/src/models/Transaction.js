const Model=require('./pgModel');
class Transaction extends Model {}
Transaction.table='transactions';
module.exports=Transaction;
