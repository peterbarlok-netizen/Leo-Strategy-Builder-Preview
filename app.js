"use strict";

const AREAS={
  buy:{label:"BUY",title:"Kaufregeln",kicker:"ENTRY CONDITIONS",description:"Lege fest, unter welchen Bedingungen ein Einstiegssignal entsteht."},
  sell:{label:"SELL",title:"Verkaufsregeln",kicker:"EXIT CONDITIONS",description:"Lege fest, wann eine offene Position geschlossen werden soll."},
  stop:{label:"STOP-LOSS",title:"Stop-Loss",kicker:"RISK PROTECTION",description:"Definiere Regeln zur Begrenzung möglicher Verluste."},
  take:{label:"TAKE-PROFIT",title:"Take-Profit",kicker:"PROFIT TARGET",description:"Definiere Regeln zum Sichern von Gewinnen."}
};
const INTERVALS=[["1m","1 Minute"],["5m","5 Minuten"],["15m","15 Minuten"],["30m","30 Minuten"],["1h","1 Stunde"],["2h","2 Stunden"],["4h","4 Stunden"],["1d","1 Tag"],["1w","1 Woche"]];
const INDICATORS=["RSI","EMA","SMA","MACD","Bollinger Bands","ATR","Stochastic RSI","ADX","VWAP","OBV","MFI","ROC"];
const SOURCES=[["open","Open"],["high","High"],["low","Low"],["close","Close"],["hl2","HL2 (H+L)/2"],["hlc3","HLC3 (H+L+C)/3"],["ohlc4","OHLC4 (O+H+L+C)/4"],["hlcc4","HLCC4 (H+L+C+C)/4"],["volume","Volume"]];
const OPERATORS=[["gt",">","größer als"],["gte",">=","größer oder gleich"],["lt","<","kleiner als"],["lte","<=","kleiner oder gleich"],["eq","=","gleich"]];
const STORAGE={draft:"leo-strategy-builder-draft-v4",strategies:"leo-saved-strategies-v4",groups:"leo-saved-groups-v4",lab:"leo-imported-indicators-v4"};
const $=id=>document.getElementById(id);
let activeArea="buy",activeView="builder",nextId=1,selected=new Set(),previewSnapshot=null,previewDirty=true;
const state={buy:{items:[]},sell:{items:[]},stop:{items:[]},take:{items:[]}};
let importedIndicators=readJson(STORAGE.lab,[]);
let savedStrategies=readJson(STORAGE.strategies,[]);
let savedGroups=readJson(STORAGE.groups,[]);

function readJson(key,fallback){try{const v=JSON.parse(localStorage.getItem(key));return Array.isArray(v)?v:fallback;}catch{return fallback;}}
function writeJson(key,value){localStorage.setItem(key,JSON.stringify(value));}
function clone(value){return JSON.parse(JSON.stringify(value));}
function id(){return "n"+(nextId++);}
function escapeHtml(value){return String(value??"").replace(/[&<>\"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]));}
function intervalLabel(value){const x=INTERVALS.find(x=>x[0]===value);return x?x[1]:value;}
function operatorSymbol(value){const x=OPERATORS.find(x=>x[0]===value);return x?x[1]:value;}
function operatorName(value){const x=OPERATORS.find(x=>x[0]===value);return x?x[2]:value;}
function makeIndicator(type,length,interval,source){return{type:type||"RSI",length:Math.max(1,Number(length)||14),interval:interval||"15m",source:String(source||"close").toLowerCase()};}
function makeCondition(left,operator,right,join){return{id:id(),type:"condition",kind:"indicator",left:left,operator:operator||"gt",right:right||{kind:"number",value:30},join:join||null};}
function makeGroup(items,join,name){return{id:id(),type:"group",name:name||"Neue Gruppe",items:items||[],join:join||null};}
function countConditions(items){return(items||[]).reduce((n,x)=>n+(x.type==="group"?countConditions(x.items):1),0);}
function countGroups(items){return(items||[]).reduce((n,x)=>n+(x.type==="group"?1+countGroups(x.items):0),0);}
function allEmpty(){return Object.keys(state).every(k=>state[k].items.length===0);}
function formatIndicator(value){if(!value)return"Unvollständiger Indikator";return value.type+" ("+value.length+") · "+value.interval+" · "+(SOURCES.find(x=>x[0]===value.source)?.[1]||value.source);}
function formatRight(right){if(!right)return"—";if(right.kind==="number")return String(right.value)+(right.unit||"");return formatIndicator(right.indicator);}
function conditionDescription(item){if(item.kind==="market")return (item.label||item.metric)+" · "+item.interval+" "+operatorSymbol(item.operator)+" "+formatRight(item.right);return formatIndicator(item.left)+" "+operatorSymbol(item.operator)+" "+formatRight(item.right);}
function toast(message){const el=$("toast");if(!el)return;el.textContent=message;el.classList.add("show");window.clearTimeout(toast.timer);toast.timer=window.setTimeout(()=>el.classList.remove("show"),2400);}
function markPreviewDirty(){previewDirty=true;const el=$("previewStatus");if(el)el.textContent="Änderungen noch nicht übernommen";}

function render(){
  renderBuilder();
  renderSummary();
  renderLibraries();
  renderNavigation();
  if(previewSnapshot===null)renderPreview();
}
function renderBuilder(){
  const area=AREAS[activeArea];
  $("areaTitle").textContent=area.title;
  $("areaKicker").textContent=area.kicker;
  $("areaDescription").textContent=area.description;
  $("conditionTree").innerHTML=state[activeArea].items.map((item,index)=>itemMarkup(item,index)).join("")||'<div class="empty-state"><span class="empty-icon">＋</span><b>Noch keine '+escapeHtml(area.label)+'-Regeln</b><p>Lege deine erste Bedingung an oder importiere eine gespeicherte Gruppe.</p><button class="btn primary" data-empty-add="1">＋ Erste Bedingung erstellen</button></div>';
  Object.keys(AREAS).forEach(key=>{$("count-"+key).textContent=countConditions(state[key].items);});
  $("ruleCount").textContent="4 Regelbereiche";
  $("selectionCount").textContent=selected.size?selected.size+" ausgewählt":"Bedingungen markieren";
  $("groupSelectedBtn").disabled=selected.size<2;
  $("clearSelectionBtn").disabled=selected.size===0;
  $("addGroup").disabled=selected.size<2;
  $("validationText").innerHTML=validateRules(state[activeArea].items);
  $("previewStatus").textContent=previewDirty?"Änderungen noch nicht übernommen":"Vorschau aktuell";
}
function renderSummary(){
  const name=$("strategyName").value.trim();
  const market=$("market").value;
  $("summaryName").textContent=name||"Unbenannte Strategie";
  $("summaryMarket").textContent=market||"Kein Markt festgelegt";
  $("summaryConditions").textContent=Object.values(state).reduce((n,x)=>n+countConditions(x.items),0);
  $("summaryGroups").textContent=Object.values(state).reduce((n,x)=>n+countGroups(x.items),0);
  $("summaryCompleted").textContent=Object.keys(state).filter(k=>countConditions(state[k].items)>0).length+" / 4";
}
function validateRules(items){
  const count=countConditions(items);
  if(!count)return'<span class="status-dot neutral"></span> Noch keine Regeln angelegt';
  let errors=0;
  function walk(nodes){nodes.forEach(x=>{if(x.type==="group"){if(!x.items.length)errors++;walk(x.items);}else if((x.kind==="market"?!x.metric:!x.left)||!x.operator||!x.right)errors++;});}
  walk(items);
  return errors?'<span class="status-dot warning"></span> '+errors+' unvollständige Bausteine':'<span class="status-dot"></span> Regelstruktur ist gültig';
}
function connectorMarkup(item){return'<div class="join-row"><span>VERKNÜPFUNG</span><div class="join-switch"><button type="button" data-join="'+escapeHtml(item.id)+'" data-value="and" class="'+(item.join==="and"?"selected":"")+'">UND</button><button type="button" data-join="'+escapeHtml(item.id)+'" data-value="or" class="'+(item.join==="or"?"selected":"")+'">ODER</button></div></div>';}
function itemMarkup(item,index){
  const connector=index?connectorMarkup(item):"";
  return connector+(item.type==="group"?groupMarkup(item):conditionMarkup(item,index));
}
function conditionMarkup(item,index){
  const subtitle=item.kind==="market"?"Allgemeine Marktbedingung":"Indikator · eigenes Intervall";
  return'<article class="condition-row" data-id="'+escapeHtml(item.id)+'"><label class="select-node" title="Baustein markieren"><input type="checkbox" data-select="'+escapeHtml(item.id)+'" '+(selected.has(item.id)?"checked":"")+'><span></span></label><div class="node-index">'+(index+1)+'</div><button type="button" class="condition-summary" data-edit="'+escapeHtml(item.id)+'"><b>'+escapeHtml(conditionDescription(item))+'</b><small>'+subtitle+'</small></button><button type="button" class="btn small ghost edit-condition" data-edit="'+escapeHtml(item.id)+'">Bearbeiten</button><button type="button" class="remove-btn" data-remove="'+escapeHtml(item.id)+'" title="Bedingung entfernen">×</button></article>';
}
function groupMarkup(item){
  return'<section class="nested-group" data-group="'+escapeHtml(item.id)+'"><div class="nested-head"><label class="select-node group-select" title="Gruppe markieren"><input type="checkbox" data-select="'+escapeHtml(item.id)+'" '+(selected.has(item.id)?"checked":"")+'><span></span></label><div class="group-title"><b>BEDINGUNGSGRUPPE</b><input aria-label="Gruppenname" data-group-name="'+escapeHtml(item.id)+'" value="'+escapeHtml(item.name)+'"></div><span class="group-count">'+countConditions(item.items)+' Regeln</span><button type="button" class="btn small ghost save-group-btn" data-save-group="'+escapeHtml(item.id)+'">Gruppe speichern</button><button type="button" class="btn small ghost ungroup-btn" data-ungroup="'+escapeHtml(item.id)+'" title="Gruppe auflösen">Gruppe auflösen</button><button type="button" class="remove-btn" data-remove="'+escapeHtml(item.id)+'" title="Gruppe löschen">×</button></div><div class="nested-items">'+(item.items||[]).map((child,index)=>itemMarkup(child,index)).join("")+'</div><div class="group-actions"><button type="button" class="nested-add" data-add-nested="'+escapeHtml(item.id)+'">＋ Bedingung in dieser Gruppe</button><button type="button" class="nested-add" data-add-subgroup="'+escapeHtml(item.id)+'">＋ Untergruppe</button></div></section>';
}
function renderPreview(){
  const host=$("logicPreview");
  const source=previewSnapshot||{buy:{items:[]},sell:{items:[]},stop:{items:[]},take:{items:[]}};
  host.innerHTML=Object.keys(AREAS).map(key=>'<section class="logic-area"><div class="logic-area-head"><b>'+AREAS[key].label+'</b><span>'+countConditions(source[key].items)+' REGELN</span></div><div class="logic-flow">'+(source[key].items.length?source[key].items.map((item,index)=>previewItemMarkup(item,index,key)).join(""):'<div class="logic-empty">Noch keine Bedingungen</div>')+'</div></section>').join("");
  $("previewStatus").textContent=previewDirty?"Änderungen noch nicht übernommen":"Vorschau aktualisiert";
}
function previewItemMarkup(item,index,area){
  const connector=index?'<div class="logic-connector"><span>'+(item.join==="or"?"ODER":"UND")+'</span></div>':"";
  if(item.type==="group"){
    return connector+'<div class="logic-group"><button type="button" class="logic-group-head" data-preview-group="'+escapeHtml(item.id)+'" data-preview-area="'+area+'"><span class="logic-group-icon">▦</span><span><b>'+escapeHtml(item.name||"Bedingungsgruppe")+'</b><small>'+countConditions(item.items)+' Bedingungen · anklicken für Details</small></span><span class="logic-chevron">›</span></button><div class="logic-children">'+(item.items||[]).map((child,i)=>previewItemMarkup(child,i,area)).join("")+'</div></div>';
  }
  return connector+'<button type="button" class="logic-node" data-preview-condition="'+escapeHtml(item.id)+'" data-preview-area="'+area+'"><span class="logic-node-title">'+escapeHtml(item.kind==="market"?(item.label||item.metric):item.left.type+" ("+item.left.length+") · "+item.left.interval)+'</span><span class="logic-node-rule">'+escapeHtml(operatorSymbol(item.operator))+' '+escapeHtml(formatRight(item.right))+'</span><small>Anklicken für Einstellungen</small></button>';
}
function refreshRuleOverview(){
  previewSnapshot=clone(state);
  previewDirty=false;
  renderPreview();
  toast("Regelübersicht wurde aktualisiert");
  $("logicPreview").scrollIntoView({behavior:"smooth",block:"nearest"});
}
function findItem(items,targetId){
  for(let i=0;i<items.length;i++){
    const item=items[i];
    if(String(item.id)===String(targetId))return{items:items,index:i,item:item};
    if(item.type==="group"){const found=findItem(item.items||[],targetId);if(found)return found;}
  }
  return null;
}
function findParentForSelection(ids){
  let found=null;
  function walk(items){
    if(ids.every(selectedId=>items.some(item=>String(item.id)===String(selectedId)))){found=items;return true;}
    for(const item of items)if(item.type==="group"&&walk(item.items||[]))return true;
    return false;
  }
  for(const key of Object.keys(state))if(walk(state[key].items))return found;
  return null;
}
function createGroupFromSelection(){
  const ids=Array.from(selected);
  if(ids.length<2){toast("Bitte mindestens zwei Bausteine markieren.");return;}
  const parent=findParentForSelection(ids);
  if(!parent){toast("Bitte Bausteine derselben Ebene markieren.");return;}
  const indexes=ids.map(x=>parent.findIndex(item=>String(item.id)===String(x))).sort((a,b)=>a-b);
  if(indexes[indexes.length-1]-indexes[0]+1!==indexes.length){toast("Bitte zusammenhängende Bausteine auswählen.");return;}
  const start=indexes[0],items=parent.slice(start,indexes[indexes.length-1]+1);
  if(items.some(item=>!selected.has(String(item.id)))){toast("Bitte eine zusammenhängende Auswahl treffen.");return;}
  const newGroup=makeGroup(items.map((item,index)=>{const copy=clone(item);if(index===0)copy.join=null;return copy;}),items[0].join||null,"Neue Gruppe");
  parent.splice(start,items.length,newGroup);
  selected.clear();markPreviewDirty();render();toast("Gruppe erstellt");
}
function addCondition(target){
  const list=target||state[activeArea].items;
  const item=makeCondition(makeIndicator("RSI",14,"15m","close"),"gt",{kind:"number",value:30,unit:""},list.length?"and":null);
  list.push(item);markPreviewDirty();render();openConditionEditor(item.id);
}
function addSubgroup(targetId){
  const found=findItem(state[activeArea].items,targetId);if(!found||found.item.type!=="group")return;
  found.item.items.push(makeGroup([],found.item.items.length?"and":null,"Neue Untergruppe"));
  markPreviewDirty();render();
}
function removeItem(targetId){
  const found=findItem(state[activeArea].items,targetId);if(!found)return;
  found.items.splice(found.index,1);selected.delete(String(targetId));markPreviewDirty();render();
}
function ungroup(targetId){
  const found=findItem(state[activeArea].items,targetId);if(!found||found.item.type!=="group")return;
  const children=found.item.items.map((item,index)=>{const copy=clone(item);if(index===0)copy.join=found.item.join||null;return copy;});
  found.items.splice(found.index,1,...children);markPreviewDirty();render();toast("Gruppe wurde aufgelöst");
}
function saveGroup(targetId){
  const found=findItem(state[activeArea].items,targetId);if(!found||found.item.type!=="group")return;
  const name=(found.item.name||"").trim();if(!name){toast("Bitte der Gruppe zuerst einen Namen geben.");return;}
  const entry={id:"saved-group-"+Date.now(),name:name,group:clone(found.item),savedAt:new Date().toISOString()};
  savedGroups=savedGroups.filter(x=>x.name.toLowerCase()!==name.toLowerCase());
  savedGroups.unshift(entry);writeJson(STORAGE.groups,savedGroups);renderLibraries();toast("Gruppe in der Gruppenbibliothek gespeichert");
}
function importGroup(savedId){
  const entry=savedGroups.find(x=>x.id===savedId);if(!entry)return;
  const copy=remapItems([entry.group])[0];copy.join=state[activeArea].items.length?"and":null;
  state[activeArea].items.push(copy);markPreviewDirty();setView("builder");render();toast("Unabhängige Gruppenkopie eingefügt");
}
function openGroupImport(){
  if(!savedGroups.length){toast("Noch keine gespeicherten Gruppen vorhanden.");setView("groups");return;}
  const options=savedGroups.map(x=>'<option value="'+escapeHtml(x.id)+'">'+escapeHtml(x.name)+'</option>').join("");
  openDialog("groupImportDialog","Gespeicherte Gruppe importieren",'<div class="form-row"><label for="savedGroupSelect">Gruppe auswählen</label><select id="savedGroupSelect">'+options+'</select></div><p class="dialog-hint">Die Gruppe wird als unabhängige Kopie mit neuen IDs eingefügt. Die gespeicherte Vorlage bleibt unverändert.</p>','Gruppe importieren',()=>importGroup($("savedGroupSelect").value));
}
function parseLabIndicator(raw){
  const parsed=JSON.parse(raw);
  const obj=Array.isArray(parsed)?parsed[0]:parsed;
  if(!obj||typeof obj!=="object")throw new Error("Keine Indikator-Konfiguration gefunden.");
  const params=obj.parameters||obj.params||obj.config||{};
  const type=obj.name||obj.indicator||obj.type||obj.definitionId||obj.indicatorId||"RSI";
  const length=obj.length||obj.period||params.length||params.period||params.rsiLength||14;
  const interval=obj.interval||obj.timeframe||obj.timeFrame||params.interval||params.timeframe||"15m";
  const source=obj.source||params.source||params.inputSource||"close";
  const typeText=String(type).trim();
  const normalType=INDICATORS.find(x=>x.toLowerCase()===typeText.toLowerCase())||INDICATORS.find(x=>typeText.toLowerCase().includes(x.toLowerCase()))||(typeText.toLowerCase().includes("rsi")?"RSI":null);
  if(!normalType)throw new Error("Der Indikatortyp wird in diesem Prototyp noch nicht unterstützt.");
  return makeIndicator(normalType,length,String(interval),String(source).toLowerCase());
}
function openLabImport(){
  openDialog("labImportDialog","Indikator aus dem Indikator-Labor übernehmen",'<p class="dialog-hint">Füge die exportierte JSON-Konfiguration aus dem Indikator-Labor ein. Länge, Intervall und Quelle werden übernommen.</p><label class="stack-label" for="labJson">Indikator-Konfiguration (JSON)</label><textarea id="labJson" rows="7" placeholder=\'{"name":"RSI","length":14,"interval":"15m","source":"close"}\'></textarea>','Indikator übernehmen',()=>{
    try{
      const indicator=parseLabIndicator($("labJson").value);
      const entry={id:"lab-"+Date.now(),indicator:indicator,importedAt:new Date().toISOString()};
      importedIndicators.unshift(entry);writeJson(STORAGE.lab,importedIndicators);
      const condition=makeCondition(indicator,"gt",{kind:"number",value:30,unit:""},state[activeArea].items.length?"and":null);
      state[activeArea].items.push(condition);markPreviewDirty();setView("builder");render();openConditionEditor(condition.id);toast("Indikator-Konfiguration übernommen");
    }catch(error){toast(error.message||"Import fehlgeschlagen");}
  });
}
function openDialog(dialogId,title,body,submitLabel,onSubmit){
  $("genericDialog")?.remove();
  const html='<dialog id="genericDialog" class="condition-dialog"><form id="genericDialogForm"><div class="dialog-head"><div><div class="eyebrow">LEO BIBLIOTHEK</div><h2>'+escapeHtml(title)+'</h2></div><button type="button" class="remove-btn" id="genericClose">×</button></div>'+body+'<div class="dialog-actions"><button type="button" class="btn ghost" id="genericCancel">Abbrechen</button><button type="submit" class="btn primary">'+escapeHtml(submitLabel)+'</button></div></form></dialog>';
  document.body.insertAdjacentHTML("beforeend",html);
  $("genericClose").onclick=$("genericCancel").onclick=()=>$("genericDialog").close();
  $("genericDialogForm").onsubmit=e=>{e.preventDefault();onSubmit();if($("genericDialog")?.open)$("genericDialog").close();};
  $("genericDialog").showModal();
}
function sourceOptionsHtml(selectedValue){
  return SOURCES.map(x=>'<option value="'+x[0]+'" '+(x[0]===selectedValue?"selected":"")+'>'+x[1]+'</option>').join("");
}
function intervalOptionsHtml(selectedValue){
  return INTERVALS.map(x=>'<option value="'+x[0]+'" '+(x[0]===selectedValue?"selected":"")+'>'+x[1]+'</option>').join("");
}
function indicatorOptionsHtml(selectedValue){
  const all=INDICATORS.slice();
  importedIndicators.forEach(x=>{if(x.indicator&&!all.includes(x.indicator.type))all.push(x.indicator.type);});
  return all.map(x=>'<option '+(x===selectedValue?"selected":"")+'>'+escapeHtml(x)+'</option>').join("");
}
function openConditionEditor(targetId){
  const found=targetId?findItem(state[activeArea].items,targetId):null;
  const current=found?found.item:null;
  const defaults={kind:"indicator",left:makeIndicator("RSI",14,"15m","close"),operator:"gt",right:{kind:"number",value:30,unit:""}};
  const item=current||defaults;
  const left=item.left&&typeof item.left==="object"?item.left:makeIndicator("RSI",14,"15m","close");
  const right=item.right||{kind:"number",value:30,unit:""};
  $("conditionDialog")?.remove();
  const marketMetrics=[["price-change","Kursänderung (%)"],["price-jump","Kurssprung (%)"],["volume-change","Volumenänderung (%)"],["price-level","Kursniveau"]];
  const marketOpts=marketMetrics.map(x=>'<option value="'+x[0]+'">'+x[1]+'</option>').join("");
  const html='<dialog id="conditionDialog" class="condition-dialog"><form id="conditionForm">'+
  '<div class="dialog-head"><div><div class="eyebrow">BEDINGUNG BEARBEITEN</div><h2>Neue Bedingung</h2></div><button type="button" class="remove-btn" id="conditionClose">×</button></div>'+
  '<div class="form-row"><label for="conditionKind">Bedingungstyp</label><select id="conditionKind"><option value="indicator">Indikator</option><option value="market">Allgemeine Marktbedingung</option></select></div>'+
  '<div id="indicatorFields">'+
    '<div class="form-row"><label for="leftType">Indikator</label><select id="leftType">'+indicatorOptionsHtml(left.type)+'</select></div>'+
    '<div class="form-row"><label for="leftLength">Länge</label><input id="leftLength" type="number" min="1" value="'+left.length+'"></div>'+
    '<div class="form-row"><label for="leftInterval">Intervall</label><select id="leftInterval">'+intervalOptionsHtml(left.interval)+'</select></div>'+
    '<div class="form-row"><label for="leftSource">Quelle</label><select id="leftSource">'+sourceOptionsHtml(left.source)+'</select></div>'+
    '<div class="form-divider"></div>'+
    '<div class="form-row"><label for="rightKind">Vergleich mit</label><select id="rightKind"><option value="number">Festem Basiswert</option><option value="indicator">Anderem Indikator</option></select></div>'+
    '<div id="rightIndicatorFields">'+
      '<div class="form-row"><label for="rightType">Vergleichsindikator</label><select id="rightType">'+indicatorOptionsHtml(right.kind==="indicator"?right.indicator.type:"SMA")+'</select></div>'+
      '<div class="form-row"><label for="rightLength">Länge</label><input id="rightLength" type="number" min="1" value="'+(right.kind==="indicator"?right.indicator.length:14)+'"></div>'+
      '<div class="form-row"><label for="rightInterval">Intervall</label><select id="rightInterval">'+intervalOptionsHtml(right.kind==="indicator"?right.indicator.interval:left.interval)+'</select></div>'+
      '<div class="form-row"><label for="rightSource">Quelle</label><select id="rightSource">'+sourceOptionsHtml(right.kind==="indicator"?right.indicator.source:"close")+'</select></div>'+
    '</div>'+
    '<div class="form-row" id="numberField"><label for="rightNumber">Basiswert</label><input id="rightNumber" type="number" step="any" value="'+(right.kind==="number"?right.value:30)+'"></div>'+
  '</div>'+
  '<div id="marketFields" hidden><div class="form-row"><label for="marketMetric">Marktmerkmal</label><select id="marketMetric">'+marketOpts+'</select></div><div class="form-row"><label for="marketInterval">Intervall</label><select id="marketInterval">'+intervalOptionsHtml("5m")+'</select></div><div class="form-row"><label for="marketWindow">Betrachtungsfenster</label><input id="marketWindow" type="number" min="1" value="1"></div><div class="form-row"><label for="marketSource">Quelle</label><select id="marketSource">'+sourceOptionsHtml("close")+'</select></div><div class="form-row"><label for="marketValue" id="marketValueLabel">Basiswert (%)</label><input id="marketValue" type="number" step="any" value="2"></div></div>'+
  '<div class="form-row"><label for="conditionOperator">Bedingung</label><select id="conditionOperator">'+OPERATORS.map(x=>'<option value="'+x[0]+'" '+(x[0]===(item.operator||"gt")?"selected":"")+'>'+x[1]+' '+x[2]+'</option>').join("")+'</select></div>'+
  '<p class="dialog-hint">Die Bedingung wird als Zustand ausgewertet. Ein Signalereignis entsteht, wenn sie von FALSCH auf WAHR wechselt. Bei RSI &gt; RSI-SMA entspricht das einer Kreuzung nach oben.</p>'+
  '<div class="dialog-actions"><button type="button" class="btn ghost" id="conditionCancel">Abbrechen</button><button type="submit" class="btn primary">Bedingung übernehmen</button></div></form></dialog>';
  document.body.insertAdjacentHTML("beforeend",html);
  $("conditionKind").value=item.kind||"indicator";
  if(item.kind==="market"){$("marketMetric").value=item.metric||"price-change";$("marketInterval").value=item.interval||"5m";$("marketWindow").value=item.window||1;$("marketSource").value=item.source||"close";$("marketValue").value=right.value??2;$("marketValueLabel").textContent=item.metric==="price-level"?"Basiswert":"Basiswert (%)";}
  $("rightKind").value=right.kind==="indicator"?"indicator":"number";
  function updateFields(){
    const kind=$("conditionKind").value;
    $("indicatorFields").hidden=kind!=="indicator";
    $("marketFields").hidden=kind!=="market";
    if(kind==="indicator"){$("rightIndicatorFields").hidden=$("rightKind").value!=="indicator";$("numberField").hidden=$("rightKind").value!=="number";}
  }
  $("conditionKind").onchange=updateFields;
  $("rightKind").onchange=updateFields;
  $("marketMetric").onchange=()=>{$("marketValueLabel").textContent=$("marketMetric").value==="price-level"?"Basiswert":"Basiswert (%)";};
  $("conditionClose").onclick=$("conditionCancel").onclick=()=>$("conditionDialog").close();
  updateFields();
  $("conditionForm").onsubmit=e=>{
    e.preventDefault();
    let newItem;
    const operator=$("conditionOperator").value;
    if($("conditionKind").value==="market"){
      newItem={id:current?current.id:id(),type:"condition",kind:"market",metric:$("marketMetric").value,interval:$("marketInterval").value,window:Math.max(1,Number($("marketWindow").value)||1),source:$("marketSource").value,operator:operator,right:{kind:"number",value:Number($("marketValue").value),unit:$("marketMetric").value==="price-level"?"":"%"},join:current?current.join:(state[activeArea].items.length?"and":null)};
      newItem.label=marketMetrics.find(x=>x[0]===newItem.metric)?.[1]||newItem.metric;
    }else{
      const left=makeIndicator($("leftType").value,$("leftLength").value,$("leftInterval").value,$("leftSource").value);
      const compare=$("rightKind").value==="number"?{kind:"number",value:Number($("rightNumber").value),unit:""}:{kind:"indicator",indicator:makeIndicator($("rightType").value,$("rightLength").value,$("rightInterval").value,$("rightSource").value)};
      if(compare.kind==="number"&&!Number.isFinite(compare.value)){toast("Bitte einen gültigen Basiswert eingeben.");return;}
      newItem={id:current?current.id:id(),type:"condition",kind:"indicator",left:left,operator:operator,right:compare,join:current?current.join:(state[activeArea].items.length?"and":null)};
    }
    if(current){found.item=newItem;}else state[activeArea].items.push(newItem);
    $("conditionDialog").close();markPreviewDirty();render();toast("Bedingung übernommen");
  };
  $("conditionDialog").showModal();
}
function openGroupDetails(groupId,area){
  const found=findItem(state[area].items,groupId);if(!found)return;
  const group=found.item;
  openDialog("groupDetailsDialog","Gruppendetails",'<div class="form-row"><label>Gruppenname</label><input id="detailGroupName" value="'+escapeHtml(group.name)+'"></div><p class="dialog-hint">'+countConditions(group.items)+' Bedingungen in dieser Gruppe. Die Reihenfolge und die UND-/ODER-Verknüpfungen bleiben erhalten.</p>','Änderungen übernehmen',()=>{group.name=$("detailGroupName").value.trim()||"Bedingungsgruppe";markPreviewDirty();render();});
}
function saveDraft(){writeJson(STORAGE.draft,{version:"0.4.1",name:$("strategyName").value,market:$("market").value,rules:clone(state)});toast("Entwurf lokal gespeichert");}
function saveStrategy(){
  const name=$("strategyName").value.trim();
  if(!name){toast("Bitte zuerst einen Strategienamen vergeben.");$("strategyName").focus();return;}
  const entry={id:"strategy-"+Date.now(),name:name,market:$("market").value,rules:clone(state),savedAt:new Date().toISOString(),version:"0.4.1"};
  savedStrategies=savedStrategies.filter(x=>x.name.toLowerCase()!==name.toLowerCase());
  savedStrategies.unshift(entry);writeJson(STORAGE.strategies,savedStrategies);renderLibraries();toast("Strategie in der Strategiebibliothek gespeichert");
}
function loadStrategy(savedId){
  const entry=savedStrategies.find(x=>x.id===savedId);if(!entry)return;
  $("strategyName").value=entry.name||"";$("market").value=entry.market||"";
  Object.keys(state).forEach(key=>state[key].items=remapItems((entry.rules[key]||{}).items||[]));
  selected.clear();previewSnapshot=null;markPreviewDirty();setView("builder");render();toast("Strategie geladen");
}
function remapItems(items){return(items||[]).map(item=>{const copy=clone(item);copy.id=id();if(copy.type==="group")copy.items=remapItems(copy.items);return copy;});}
function deleteStrategy(savedId){savedStrategies=savedStrategies.filter(x=>x.id!==savedId);writeJson(STORAGE.strategies,savedStrategies);renderLibraries();}
function deleteSavedGroup(savedId){savedGroups=savedGroups.filter(x=>x.id!==savedId);writeJson(STORAGE.groups,savedGroups);renderLibraries();}
function renderLibraries(){
  $("savedStrategiesList").innerHTML=savedStrategies.length?savedStrategies.map(x=>'<article class="library-item"><div><b>'+escapeHtml(x.name)+'</b><small>'+escapeHtml(x.market||"Kein Markt")+' · '+Object.values(x.rules).reduce((n,v)=>n+countConditions(v.items),0)+' Bedingungen</small></div><div class="library-actions"><button class="btn small primary" data-load-strategy="'+escapeHtml(x.id)+'">Öffnen</button><button class="remove-btn" data-delete-strategy="'+escapeHtml(x.id)+'" title="Strategie löschen">×</button></div></article>').join(""):'<div class="empty-state"><b>Noch keine gespeicherten Strategien</b><p>Speichere eine selbst erstellte Strategie, um sie hier wiederzufinden.</p></div>';
  $("savedGroupsList").innerHTML=savedGroups.length?savedGroups.map(x=>'<article class="library-item"><div><b>'+escapeHtml(x.name)+'</b><small>'+countConditions(x.group.items)+' Bedingungen · unabhängige Vorlage</small></div><div class="library-actions"><button class="btn small primary" data-import-group="'+escapeHtml(x.id)+'">In '+AREAS[activeArea].label+' einfügen</button><button class="remove-btn" data-delete-group="'+escapeHtml(x.id)+'" title="Gruppe löschen">×</button></div></article>').join(""):'<div class="empty-state"><b>Noch keine gespeicherten Gruppen</b><p>Speichere eine benannte Gruppe direkt im Regelwerk. Sie erscheint dann hier.</p></div>';
}
function renderNavigation(){
  document.querySelectorAll("[data-view]").forEach(button=>button.classList.toggle("active",button.dataset.view===activeView));
  document.querySelectorAll(".app-view").forEach(view=>view.hidden=view.id!==activeView+"View");
}
function setView(view){
  activeView=view;renderNavigation();
  if(view==="strategies"||view==="groups")renderLibraries();
  window.scrollTo({top:0,behavior:"smooth"});
}
function exportStrategy(){
  const data={prototype:"LEO Strategy Builder 0.4.1",schemaVersion:4,metadata:{name:$("strategyName").value,market:$("market").value},evaluation:{live:{usesGlobalAppSamplingSetting:true},historical:{usesSameConditionLogic:true,mode:"chronological-candle-replay"}},rules:clone(state)};
  const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download="leo-strategy.json";a.click();URL.revokeObjectURL(url);
}
function attachEvents(){
  $("ruleTabs").addEventListener("click",e=>{const button=e.target.closest("[data-area]");if(!button)return;activeArea=button.dataset.area;selected.clear();renderBuilder();});
  document.querySelector(".sidebar-nav").addEventListener("click",e=>{const button=e.target.closest("[data-view]");if(button)setView(button.dataset.view);});
  $("conditionTree").addEventListener("change",e=>{
    const checkbox=e.target.closest("[data-select]");
    if(checkbox){checkbox.checked?selected.add(checkbox.dataset.select):selected.delete(checkbox.dataset.select);renderBuilder();return;}
    const name=e.target.closest("[data-group-name]");
    if(name){const found=findItem(state[activeArea].items,name.dataset.groupName);if(found){found.item.name=name.value;markPreviewDirty();}}
  });
  $("conditionTree").addEventListener("click",e=>{
    const emptyAdd=e.target.closest("[data-empty-add]");if(emptyAdd){addCondition();return;}
    const edit=e.target.closest("[data-edit]");if(edit){openConditionEditor(edit.dataset.edit);return;}
    const join=e.target.closest("[data-join]");if(join){const found=findItem(state[activeArea].items,join.dataset.join);if(found){found.item.join=join.dataset.value;markPreviewDirty();render();}return;}
    const ungroupButton=e.target.closest("[data-ungroup]");if(ungroupButton){ungroup(ungroupButton.dataset.ungroup);return;}
    const saveGroupButton=e.target.closest("[data-save-group]");if(saveGroupButton){saveGroup(saveGroupButton.dataset.saveGroup);return;}
    const remove=e.target.closest("[data-remove]");if(remove){removeItem(remove.dataset.remove);return;}
    const nested=e.target.closest("[data-add-nested]");if(nested){const found=findItem(state[activeArea].items,nested.dataset.addNested);if(found)addCondition(found.item.items);return;}
    const subgroup=e.target.closest("[data-add-subgroup]");if(subgroup){addSubgroup(subgroup.dataset.addSubgroup);return;}
  });
  $("logicPreview").addEventListener("click",e=>{
    const condition=e.target.closest("[data-preview-condition]");
    if(condition){const area=condition.dataset.previewArea;activeArea=area;setView("builder");renderBuilder();openConditionEditor(condition.dataset.previewCondition);return;}
    const group=e.target.closest("[data-preview-group]");
    if(group)openGroupDetails(group.dataset.previewGroup,group.dataset.previewArea);
  });
  $("savedStrategiesList").addEventListener("click",e=>{const load=e.target.closest("[data-load-strategy]");if(load){loadStrategy(load.dataset.loadStrategy);return;}const remove=e.target.closest("[data-delete-strategy]");if(remove)deleteStrategy(remove.dataset.deleteStrategy);});
  $("savedGroupsList").addEventListener("click",e=>{const insert=e.target.closest("[data-import-group]");if(insert){importGroup(insert.dataset.importGroup);return;}const remove=e.target.closest("[data-delete-group]");if(remove)deleteSavedGroup(remove.dataset.deleteGroup);});
  $("addCondition").onclick=()=>addCondition();
  $("importGroupBtn").onclick=openGroupImport;
  $("importLabBtn").onclick=openLabImport;
  $("groupSelectedBtn").onclick=createGroupFromSelection;
  $("addGroup").onclick=createGroupFromSelection;
  $("clearSelectionBtn").onclick=()=>{selected.clear();renderBuilder();};
  $("previewBtn").onclick=refreshRuleOverview;
  $("saveDraftBtn").onclick=saveDraft;
  $("saveStrategyBtn").onclick=saveStrategy;
  $("exportBtn").onclick=exportStrategy;
  $("strategyName").addEventListener("input",renderSummary);
  $("market").addEventListener("change",renderSummary);
}
function loadDraft(){
  const draft=readObject(STORAGE.draft);
  if(!draft||!draft.rules)return;
  $("strategyName").value=draft.name||"";
  $("market").value=draft.market||"";
  Object.keys(state).forEach(key=>state[key].items=remapItems((draft.rules[key]||{}).items||[]));
}
function readObject(key){try{return JSON.parse(localStorage.getItem(key));}catch{return null;}}
function init(){
  attachEvents();
  loadDraft();
  render();
  previewSnapshot=clone(state);
  previewDirty=true;
  renderPreview();
}
init();
