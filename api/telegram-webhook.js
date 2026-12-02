// AVTOCAR - Vercel Server: Telegram bot + Supabase
const BOT_TOKEN = process.env.BOT_TOKEN;
const ADMIN_CHAT_ID = process.env.ADMIN_CHAT_ID;
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_KEY;

async function tgSend(text){
  if(!BOT_TOKEN || !ADMIN_CHAT_ID) return;
  await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`,{
    method:"POST", headers:{"Content-Type":"application/json"},
    body: JSON.stringify({chat_id: ADMIN_CHAT_ID, text})
  }).catch(()=>{});
}
async function sb(table, method, body){
  if(!SUPABASE_URL || !SUPABASE_KEY) return null;
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${table}`,{
    method, headers:{"apikey":SUPABASE_KEY,"Authorization":"Bearer "+SUPABASE_KEY,"Content-Type":"application/json","Prefer":"return=representation"},
    body: body ? JSON.stringify(body) : undefined
  }).catch(()=>null);
  if(!r) return null;
  try{ return await r.json(); }catch(e){ return null; }
}

export default async function handler(req, res){
  res.setHeader("Access-Control-Allow-Origin","*");
  res.setHeader("Access-Control-Allow-Methods","GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers","Content-Type");
  if(req.method==="OPTIONS") return res.status(200).end();

  if(req.method==="GET" && req.query.action==="replies"){
    const rows = await sb("messages","GET");
    const replies = Array.isArray(rows) ? rows.filter(r=>r.reply).map(r=>({client_no:r.client_no, reply:r.reply})) : [];
    return res.status(200).json({ok:true, replies});
  }

  if(req.method!=="POST") return res.status(200).json({ok:true});

  const body = typeof req.body==="string" ? JSON.parse(req.body||"{}") : (req.body||{});

  if(body.action==="send"){
    const n = body.client_no || 1;
    const kind = body.kind==="ARIZA" ? "YANGI ARIZA (Mashina sotish)" : "YANGI XABAR (Aloqa)";
    const text = `🚗 AVTOCAR ANDIJON — ${kind}\n\n№ ${n}-MIJOZ\nIsm: ${body.name||""}\nTelefon: ${body.phone||""}${body.model?`\nMashina: ${body.model}`:""}${body.price?`\nNarx: ${body.price}`:""}${body.topic?`\nMavzu: ${body.topic}`:""}${body.message?`\nXabar: ${body.message}`:""}${body.createdLabel?`\nVaqt: ${body.createdLabel}`:""}`;
    await sb("messages","POST",[{client_no:n, name:body.name||"", phone:body.phone||"", message:body.message||body.model||"", reply:""}]);
    await tgSend(text);
    return res.status(200).json({ok:true});
  }

  const msg = body.message || body.edited_message;
  if(msg && msg.text){
    const text = msg.text.trim();
    const m = text.match(/^(\d+)\s*[:\-\.]\s*(.+)$/s);
    if(m){
      const n = parseInt(m[1],10);
      const reply = m[2];
      const rows = await sb(`messages?client_no=eq.${n}&order=id.desc&limit=1`,"GET");
      if(Array.isArray(rows) && rows[0]){
        await fetch(`${SUPABASE_URL}/rest/v1/messages?id=eq.${rows[0].id}`,{
          method:"PATCH", headers:{"apikey":SUPABASE_KEY,"Authorization":"Bearer "+SUPABASE_KEY,"Content-Type":"application/json"},
          body: JSON.stringify({reply})
        }).catch(()=>{});
      } else {
        await sb("messages","POST",[{client_no:n, name:"", phone:"", message:"", reply}]);
      }
      await tgSend(`✅ ${n}-MIJOZ'ga javob saqlandi: ${reply}`);
    } else if(String(msg.chat?.id)===String(ADMIN_CHAT_ID)){
      await tgSend(`Javob yozish uchun format: RAQAM: matn\nMasalan: 1: Salom, arizangiz qabul qilindi`);
    }
    return res.status(200).json({ok:true});
  }
  return res.status(200).json({ok:true});
}
