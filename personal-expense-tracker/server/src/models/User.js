const Model=require('./pgModel');
class User extends Model {}
User.table='users';
module.exports=User;
