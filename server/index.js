import express from 'express';
const app=express(),port=process.env.PORT||3001;
app.use(express.json());
// Own API boundary. Authenticated account-scoped sync routes are intentionally future work.
app.get('/api/health',(_req,res)=>res.json({status:'ok',service:'daylight-api',mode:'prototype'}));
app.get('/api',(_req,res)=>res.status(501).json({error:'Account and sync endpoints are not configured in this prototype.'}));
app.listen(port,()=>console.log(`Daylight API listening on http://localhost:${port}`));
