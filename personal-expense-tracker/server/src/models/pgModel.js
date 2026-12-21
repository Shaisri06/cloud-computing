const { pool } = require('../config/db');

const aliases = { _id: 'id' };
const col = (k) => `"${aliases[k] || k}"`;
function plain(row, model) {
 if (!row) return null;
 const o = { ...row, _id: row.id };
 Object.defineProperty(o, '_model', { value: model, enumerable: false });
 o.save = async function(){ const keys=Object.keys(this).filter(k=>!['_id','id','save','deleteOne'].includes(k)); const vals=keys.map(k=>this[k]); const r=await pool.query(`UPDATE ${model.table} SET ${keys.map((k,i)=>`${col(k)}=$${i+1}`).join(',')}, "updatedAt"=NOW() WHERE id=$${keys.length+1} RETURNING *`,[...vals,this._id]); Object.assign(this,plain(r.rows[0],model)); return this; };
 o.deleteOne = async function(){await pool.query(`DELETE FROM ${model.table} WHERE id=$1`,[this._id]);};
 for (const k of ['amount','limit','targetAmount']) if (o[k] !== undefined) o[k] = Number(o[k]);
 if (o.preferences && typeof o.preferences === 'string') o.preferences = JSON.parse(o.preferences);
 if (model && model.table==='users') Object.defineProperty(o, 'toPublic', { enumerable:false, value:function(){return {id:this._id,name:this.name,email:this.email,preferences:this.preferences};} });
 return o;
}
function matches(row, filter={}) {
 return Object.entries(filter).every(([k,v]) => {
  const a = row[aliases[k] || k];
  if (v instanceof RegExp) return v.test(String(a ?? ''));
  if (v && typeof v === 'object' && !(v instanceof Date) && !Array.isArray(v)) {
   return Object.entries(v).every(([op,b]) => op==='$gte'?new Date(a)>=new Date(b):op==='$gt'?a>b:op==='$lt'?new Date(a)<new Date(b):op==='$lte'?new Date(a)<=new Date(b):op==='$in'?b.includes(a):op==='$ne'?a!==b:false);
  }
  return String(a ?? '') === String(v ?? '');
 });
}
class Query {
 constructor(model, filter) { this.model=model; this.filter=filter; this.sortSpec={}; this.offset=0; this.max=null; }
 sort(s){this.sortSpec=s;return this;} skip(n){this.offset=n;return this;} limit(n){this.max=n;return this;} lean(){return this;}
 then(resolve,reject){return this.exec().then(resolve,reject);}
 async exec(){let a=(await this.model._all()).filter(x=>matches(x,this.filter)); const entries=Object.entries(this.sortSpec);
  if(entries.length)a.sort((x,y)=>{for(const [k,d] of entries){const a=x[k],b=y[k];if(a==b)continue;return (a>b?1:-1)*(d||1)}return 0});
  if(this.offset)a=a.slice(this.offset);if(this.max!==null)a=a.slice(0,this.max);return a;}
}
class Model {
 static table; static fields=[];
 static async _all(){const r=await pool.query(`SELECT * FROM ${this.table}`);return r.rows.map(x=>plain(x,this));}
 static find(f={}){return new Query(this,f);}
 static async findOne(f={}){return (await new Query(this,f).exec())[0]||null;}
 static async findById(id){return this.findOne({_id:id});}
 static async exists(f={}){return !!(await this.findOne(f));}
 static async countDocuments(f={}){return (await new Query(this,f).exec()).length;}
 static async create(data){const obj={...data};const keys=Object.keys(obj);const vals=keys.map(k=>obj[k]);const q=await pool.query(`INSERT INTO ${this.table} (${keys.map(col).join(',')}) VALUES (${keys.map((_,i)=>`$${i+1}`).join(',')}) RETURNING *`,vals);return plain(q.rows[0],this);}
 static async insertMany(arr){const out=[];for(const x of arr)out.push(await this.create(x));return out;}
 static async deleteMany(f={}){const rows=await new Query(this,f).exec();for(const r of rows)await pool.query(`DELETE FROM ${this.table} WHERE id=$1`,[r._id]);return {deletedCount:rows.length};}
 static async findOneAndDelete(f={}){const x=await this.findOne(f);if(x)await pool.query(`DELETE FROM ${this.table} WHERE id=$1`,[x._id]);return x;}
 static async findOneAndUpdate(f,update,opts={}){let x=await this.findOne(f);const patch=update.$set||update;
  if(!x&&opts.upsert){x=await this.create({...f,...patch});return x;} if(!x)return null;
  const keys=Object.keys(patch);const vals=keys.map(k=>patch[k]);const q=await pool.query(`UPDATE ${this.table} SET ${keys.map((k,i)=>`${col(k)}=$${i+1}`).join(',')}, "updatedAt"=NOW() WHERE id=$${keys.length+1} RETURNING *`,[...vals,x._id]);return plain(q.rows[0],this);}
 static async aggregate(pipeline){let rows=await this._all();for(const stage of pipeline){if(stage.$match)rows=rows.filter(x=>matches(x,stage.$match));if(stage.$group){const spec=stage.$group, groups=new Map();for(const row of rows){const key=evalExpr(spec._id,row);const sk=JSON.stringify(key);if(!groups.has(sk)){const g={_id:key};for(const [k,v] of Object.entries(spec))if(k!=='_id')g[k]=v.$sum===1?0:0;groups.set(sk,g);}const g=groups.get(sk);for(const [k,v] of Object.entries(spec))if(k!=='_id'&&v.$sum!==undefined)g[k]+=v.$sum===1?1:Number(row[String(v.$sum).replace('$','')]||0);}
  rows=[...groups.values()];}if(stage.$sort){const [k,d]=Object.entries(stage.$sort)[0];rows.sort((a,b)=>(a[k]>b[k]?1:-1)*d);}}
 return rows;}
}
function evalExpr(e,row){if(typeof e==='string'&&e.startsWith('$'))return row[e.slice(1)];if(e&&e.$dateToString){const d=new Date(row[e.$dateToString.date.slice(1)]);const fmt=e.$dateToString.format;return fmt==='%Y-%m'?d.toISOString().slice(0,7):fmt==='%Y-%m-%d'?d.toISOString().slice(0,10):d.toISOString();}if(e&&typeof e==='object'){const o={};for(const[k,v]of Object.entries(e))o[k]=evalExpr(v,row);return o;}return e;}
module.exports=Model;
