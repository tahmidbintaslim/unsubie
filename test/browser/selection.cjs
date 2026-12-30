const {chromium}=require(process.env.PLAYWRIGHT_MODULE || "playwright");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const checkout = require("node:path").resolve(__dirname, "../..");
const source=Object.fromEntries(["unsubscriber.js","content.js","popup.js","popup.html"].map(x=>[x,fs.readFileSync(checkout+"/"+x,"utf8")]));
const row=(id)=>`<div role="listitem"><a href="#search/from%3A${encodeURIComponent(id)}"><span>News</span><span>${id}</span></a><button aria-label="Unsubscribe from News" data-test-id="${id}">Unsubscribe</button></div>`;
const A="alpha@newsletter.example", B="beta@newsletter.example", C="gamma@newsletter.example";
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
 try{
 for(const mode of ["normal","undo","wrong-address","stop","account"]){
  const context=await browser.newContext({viewport:{width:320,height:800}});
  const log=[];
  const original="https://mail.google.com/mail/u/0/#sub";
  // Use the expected Gmail URL with every network request intercepted;
  // all content is local markup. No Google service or inbox is reached.
  await context.route("**/*",route=>{
   const u=new URL(route.request().url());
   if(u.host==="mail.google.com"&&u.pathname==="/mail/u/0/")return route.fulfill({contentType:"text/html",body:`<!doctype html><p aria-label="Google Account: qa@example.com">Fixture account</p><main><h2>Manage subscriptions</h2><div role="list">${row(A)}${row(B)}${row(C)}</div></main>`});
   if(u.origin==="https://popup.example"&&u.pathname==="/")return route.fulfill({contentType:"text/html",body:source["popup.html"]});
   if(u.origin==="https://popup.example"&&source[u.pathname.slice(1)])return route.fulfill({contentType:"text/javascript",body:source[u.pathname.slice(1)]});
   return route.abort();
  });
  const gmail=await context.newPage(), popup=await context.newPage();
  await gmail.exposeFunction("logClick",(type,id)=>log.push([type,id]));
  await gmail.goto(original);
  await gmail.evaluate(({mode,A})=>{
   document.querySelectorAll("[data-test-id]").forEach(button=>button.addEventListener("click",()=>{
    const id=button.dataset.testId;window.logClick("row",id);
    if(mode==="account")history.replaceState({}, "", "/mail/u/1/#sub");
    const open=()=>{
     const d=Object.assign(document.createElement("section"),{role:"dialog"});
     const title=Object.assign(document.createElement("h3"),{textContent:"Unsubscribe from "+(mode==="wrong-address"?A:id)+"?"});
     const cancel=Object.assign(document.createElement("button"),{textContent:"Cancel"});
     const confirm=Object.assign(document.createElement("button"),{textContent:"Unsubscribe"});
     confirm.addEventListener("click",()=>{window.logClick("confirm",id);d.remove();});
     cancel.addEventListener("click",()=>d.remove());
     d.append(title,cancel,confirm);document.body.append(d);
    };
    if(mode==="stop")setTimeout(open,800);else open();
   }));
  },{mode,A});
  await gmail.exposeFunction("toPopup",message=>popup.evaluate(message=>window.deliverProgress?.(message),message));
  await gmail.evaluate(()=>{
   window.chrome={runtime:{id:"fixture",onMessage:{addListener(listener){window.receive=listener;}},sendMessage:message=>window.toPopup(message)}};
   window.deliver=(message)=>{let val;window.receive?.(message,{id:"fixture"},v=>{val=v;});return val;};
  });
  await popup.exposeFunction("sendToGmail",message=>gmail.evaluate(message=>window.deliver?.(message),message));
  await popup.exposeFunction("injectIntoGmail",async files=>{for(const file of files)await gmail.addScriptTag({content:source[file]});});
  await popup.addInitScript(({original})=>{
   window.chrome={tabs:{query:async()=>[{id:7,url:original}],sendMessage:(_id,message)=>window.sendToGmail(message)},
    scripting:{executeScript:({files})=>window.injectIntoGmail(files)},
    runtime:{id:"fixture",onMessage:{addListener:(listener)=>{window.deliverProgress=(msg)=>listener(msg,{id:"fixture",tab:{id:7},frameId:0});}}}};
  },{original});
  await popup.goto("https://popup.example/");
  await popup.getByText("3 senders on this page").waitFor();
  assert.equal(await popup.locator('input:checked').count(),0);
  await popup.getByRole("checkbox",{name:new RegExp(B)}).check();
  await popup.getByRole("button",{name:"Review 1 selected"}).click();
  assert.match(await popup.locator("#reviewNames").textContent(),new RegExp(B));
  assert.equal(log.length,0);
  await popup.getByRole("button",{name:"Unsubscribe from 1"}).click();
  // Every run waits 10 seconds before the first request, and this is the way out.
  await popup.getByRole("button",{name:"Undo",exact:true}).waitFor();
  assert.equal(log.length,0);
  if(mode==="undo"){
   await popup.getByRole("button",{name:"Undo",exact:true}).click();
   await popup.getByText("Undone. Nothing was sent.").waitFor();
   await popup.waitForTimeout(11000);
   assert.deepEqual(log,[]);
   assert.equal(await popup.getByRole("button",{name:"Get a sender back"}).isVisible(),false);
  }else if(mode==="stop"){
   while(!log.length)await popup.waitForTimeout(50);
   await popup.getByRole("button",{name:"Stop",exact:true}).click();
   await popup.waitForTimeout(1000);
   assert.deepEqual(log,[["row",B]]);
  }else if(mode==="normal"){
   await popup.getByText("Request sent",{exact:true}).waitFor();
   assert.deepEqual(log,[["row",B],["confirm",B]]);
   // The list of senders you left survives closing the popup.
   await popup.reload();
   await popup.getByRole("button",{name:"Get a sender back"}).click();
   assert.match(await popup.locator("#left").textContent(),new RegExp(B));
  }else{
   await popup.getByText(/Stopped:/).waitFor();
   assert.deepEqual(log,[["row",B]]);
  }
  assert.equal(await popup.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  console.log("Browser popup + bridge + guarded DOM:",mode,"passed");
  await context.close();
 }
 } finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
