const Model=require('./pgModel');
class Budget extends Model {}
Budget.table='budgets';
module.exports=Budget;
