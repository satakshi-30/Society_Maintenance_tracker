
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 5000;
const ROOT = __dirname;
const DATA_FILE = path.join(ROOT, 'data', 'db.json');
const PUBLIC = path.join(ROOT, 'public');

function readDB(){ return JSON.parse(fs.readFileSync(DATA_FILE,'utf8')); }
function writeDB(db){ fs.writeFileSync(DATA_FILE, JSON.stringify(db,null,2)); }
function id(){ return crypto.randomUUID(); }
function hash(p){ return crypto.createHash('sha256').update(p).digest('hex'); }
function token(){ return crypto.randomBytes(24).toString('hex'); }
function send(res,status,data,type='application/json'){
  res.writeHead(status, {'Content-Type': type, 'Access-Control-Allow-Origin':'*',
    'Access-Control-Allow-Headers':'Content-Type, Authorization',
    'Access-Control-Allow-Methods':'GET,POST,PATCH,DELETE,OPTIONS'});
  res.end(type==='application/json'?JSON.stringify(data):data);
}
function body(req){ return new Promise((resolve,reject)=>{
  let d=''; req.on('data',c=>{d+=c;if(d.length>8e6) req.destroy();});
  req.on('end',()=>{try{resolve(d?JSON.parse(d):{})}catch(e){reject(e)}}); req.on('error',reject);
});}
function userFrom(req,db){
  const t=(req.headers.authorization||'').replace('Bearer ','');
  const s=db.sessions.find(x=>x.token===t); return s?db.users.find(u=>u.id===s.userId):null;
}
function publicUser(u){ return {id:u.id,name:u.name,email:u.email,role:u.role,flat:u.flat}; }
function overdue(c, days){ return c.status!=='Resolved' && (Date.now()-new Date(c.createdAt).getTime()) > days*86400000; }

const server=http.createServer(async(req,res)=>{
  if(req.method==='OPTIONS') return send(res,204,{});
  const url=new URL(req.url,`http://${req.headers.host}`);
  const p=url.pathname;
  try{
    let db=readDB();

    if(p==='/api/auth/login' && req.method==='POST'){
      const b=await body(req); const u=db.users.find(x=>x.email.toLowerCase()===String(b.email||'').toLowerCase() && x.password===hash(b.password||''));
      if(!u) return send(res,401,{message:'Invalid email or password'});
      const t=token(); db.sessions.push({token:t,userId:u.id,createdAt:new Date().toISOString()}); writeDB(db);
      return send(res,200,{token:t,user:publicUser(u)});
    }
    if(p==='/api/auth/register' && req.method==='POST'){
      const b=await body(req);
      if(!b.name||!b.email||!b.password) return send(res,400,{message:'Name, email and password required'});
      if(db.users.some(x=>x.email.toLowerCase()===b.email.toLowerCase())) return send(res,409,{message:'Email already registered'});
      const u={id:id(),name:b.name,email:b.email,password:hash(b.password),role:'resident',flat:b.flat||'',createdAt:new Date().toISOString()};
      db.users.push(u); writeDB(db); return send(res,201,{message:'Registered successfully'});
    }

    const user=userFrom(req,db);
    if(p.startsWith('/api/') && !user) return send(res,401,{message:'Unauthorized'});

    if(p==='/api/me' && req.method==='GET') return send(res,200,publicUser(user));

    if(p==='/api/complaints' && req.method==='GET'){
      let rows=user.role==='admin'?db.complaints:db.complaints.filter(c=>c.residentId===user.id);
      const status=url.searchParams.get('status'), category=url.searchParams.get('category');
      if(status) rows=rows.filter(c=>c.status===status); if(category) rows=rows.filter(c=>c.category===category);
      rows=rows.map(c=>({...c,isOverdue:overdue(c,db.settings.overdueDays)}))
        .sort((a,b)=>(b.isOverdue-a.isOverdue)||new Date(b.createdAt)-new Date(a.createdAt));
      return send(res,200,rows);
    }
    if(p==='/api/complaints' && req.method==='POST'){
      if(user.role!=='resident') return send(res,403,{message:'Residents only'});
      const b=await body(req); if(!b.category||!b.description) return send(res,400,{message:'Category and description required'});
      const now=new Date().toISOString();
      const c={id:id(),residentId:user.id,residentName:user.name,flat:user.flat,category:b.category,description:b.description,
        photo:b.photo||'',status:'Open',priority:'Medium',createdAt:now,updatedAt:now,
        history:[{status:'Open',timestamp:now,actor:user.name,note:'Complaint created'}]};
      db.complaints.push(c); writeDB(db); return send(res,201,c);
    }
    const cm=p.match(/^\/api\/complaints\/([^/]+)$/);
    if(cm && req.method==='PATCH'){
      if(user.role!=='admin') return send(res,403,{message:'Admin only'});
      const c=db.complaints.find(x=>x.id===cm[1]); if(!c)return send(res,404,{message:'Not found'});
      const b=await body(req); const now=new Date().toISOString();
      if(b.priority) c.priority=b.priority;
      if(b.status && b.status!==c.status){ c.status=b.status; c.history.push({status:b.status,timestamp:now,actor:user.name,note:b.note||''}); }
      c.updatedAt=now; writeDB(db); return send(res,200,c);
    }

    if(p==='/api/notices' && req.method==='GET'){
      return send(res,200,[...db.notices].sort((a,b)=>(b.important-a.important)||new Date(b.createdAt)-new Date(a.createdAt)));
    }
    if(p==='/api/notices' && req.method==='POST'){
      if(user.role!=='admin') return send(res,403,{message:'Admin only'});
      const b=await body(req); if(!b.title||!b.content)return send(res,400,{message:'Title and content required'});
      const n={id:id(),title:b.title,content:b.content,important:!!b.important,createdAt:new Date().toISOString(),author:user.name};
      db.notices.push(n); writeDB(db); return send(res,201,n);
    }
    if(p==='/api/dashboard' && req.method==='GET'){
      if(user.role!=='admin') return send(res,403,{message:'Admin only'});
      const byStatus={},byCategory={}; db.complaints.forEach(c=>{byStatus[c.status]=(byStatus[c.status]||0)+1;byCategory[c.category]=(byCategory[c.category]||0)+1});
      return send(res,200,{total:db.complaints.length,byStatus,byCategory,overdue:db.complaints.filter(c=>overdue(c,db.settings.overdueDays)).length,overdueDays:db.settings.overdueDays});
    }

    let filePath=p==='/'?path.join(PUBLIC,'index.html'):path.join(PUBLIC,p);
    if(filePath.startsWith(PUBLIC) && fs.existsSync(filePath) && fs.statSync(filePath).isFile()){
      const ext=path.extname(filePath); const types={'.html':'text/html','.css':'text/css','.js':'application/javascript','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg'};
      return send(res,200,fs.readFileSync(filePath),types[ext]||'application/octet-stream');
    }
    send(res,404,{message:'Not found'});
  }catch(e){ console.error(e); send(res,500,{message:'Server error: '+e.message}); }
});
server.listen(PORT,()=>console.log(`Society Maintenance Tracker running at http://localhost:${PORT}`));
