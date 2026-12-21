const Model=require('./pgModel');
class SavingsGoal extends Model {}
SavingsGoal.table='savings_goals';
module.exports=SavingsGoal;
