const Model=require('./pgModel');
class RecurringBill extends Model {}
RecurringBill.table='recurring_bills';
module.exports=RecurringBill;
