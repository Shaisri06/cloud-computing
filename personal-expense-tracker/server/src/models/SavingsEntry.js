const Model=require('./pgModel');
class SavingsEntry extends Model {}
SavingsEntry.table='savings_entries';
module.exports=SavingsEntry;
