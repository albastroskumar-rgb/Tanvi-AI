const form=document.getElementById("form");
const box=document.getElementById("prompt");
const list=document.getElementById("messages");
const welcome=document.getElementById("welcome");
const send=document.getElementById("send");
let history=[];
const MEMORY_KEY="tanvi_ai_memory_v1";
const memoryBox=document.getElementById("memoryNotes");
const memoryStatus=document.getElementById("memoryStatus");
memoryBox.value=localStorage.getItem(MEMORY_KEY)||"";
document.getElementById("saveMemory").addEventListener("click",()=>{
  localStorage.setItem(MEMORY_KEY,memoryBox.value.trim());
  memoryStatus.textContent="Saved on this device ✓";
});
function add(role,text){
  const d=document.createElement("div");
  d.className="msg "+role;
  d.textContent=text;
  list.appendChild(d);
  d.scrollIntoView({behavior:"smooth",block:"end"});
}
async function sendMessage(text){
  text=String(text||"").trim();
  if(!text||send.disabled)return;
  box.value="";
  welcome.style.display="none";
  history.push({role:"user",content:text});
  add("user",text);
  send.disabled=true;
  const pending=document.createElement("div");
  pending.className="msg assistant";
  pending.textContent="Tanvi is thinking…";
  list.appendChild(pending);
  try{
    const r=await fetch("/api/chat",{
      method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({messages:history,memory:localStorage.getItem(MEMORY_KEY)||""})
    });
    const data=await r.json();
    if(!r.ok)throw new Error(data.error||"Request failed");
    pending.remove();
    history.push({role:"assistant",content:data.reply});
    add("assistant",data.reply);
  }catch(err){
    pending.remove();
    add("assistant","Sorry, I couldn't reply: "+err.message);
  }finally{send.disabled=false;box.focus();}
}
form.addEventListener("submit",e=>{e.preventDefault();sendMessage(box.value);});
box.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();form.requestSubmit();}});
document.querySelectorAll(".suggestion").forEach(button=>button.addEventListener("click",()=>sendMessage(button.dataset.prompt)));
document.getElementById("newChat").addEventListener("click",()=>{
  history=[];list.replaceChildren();welcome.style.display="";box.focus();
  document.getElementById("sidebar").classList.remove("open");
});
document.getElementById("clearChat").addEventListener("click",()=>{
  history=[];list.replaceChildren();welcome.style.display="";
});
document.getElementById("openSidebar").addEventListener("click",()=>document.getElementById("sidebar").classList.add("open"));
document.getElementById("closeSidebar").addEventListener("click",()=>document.getElementById("sidebar").classList.remove("open"));
document.addEventListener("keydown",e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){e.preventDefault();document.getElementById("newChat").click();}});


// Keep the animated welcome intro visible briefly, then reveal the chat app.
window.addEventListener("load",()=>{
  const splash=document.getElementById("bootSplash");
  if(!splash)return;
  window.setTimeout(()=>{splash.remove();},4800);
});


// Tanvi's pupils gently follow the pointer / finger position.
(()=>{
  const face=document.getElementById("tanviEyes");
  if(!face)return;
  const eyes=face.querySelectorAll(".eye i");
  const follow=(x,y)=>{
    const r=face.getBoundingClientRect();
    const dx=(x-(r.left+r.width/2))/(r.width/2);
    const dy=(y-(r.top+r.height/2))/(r.height/2);
    const px=Math.max(-5,Math.min(5,dx*5));
    const py=Math.max(-6,Math.min(6,dy*6));
    eyes.forEach(p=>{p.style.transform="translate("+px+"px,"+py+"px)";});
  };
  document.addEventListener("pointermove",e=>follow(e.clientX,e.clientY),{passive:true});
  document.addEventListener("pointerleave",()=>eyes.forEach(p=>p.style.transform="translate(0,0)"));
})();
