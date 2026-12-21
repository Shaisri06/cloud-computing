const Model=require('./pgModel');
class BillPayment extends Model {}
BillPayment.table='bill_payments';
module.exports=BillPayment;
