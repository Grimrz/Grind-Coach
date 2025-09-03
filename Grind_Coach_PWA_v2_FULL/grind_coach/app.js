
const $ = (sel, el=document) => el.querySelector(sel);
const $$ = (sel, el=document) => [...el.querySelectorAll(sel)];
const STORE_KEY = "grindcoach-state-v2";
const TODAY_KEY = () => new Date().toISOString().slice(0,10);

// ----- State -----
let STATE = {
  trickOfWeek: "",
  completion: {}, // { 'YYYY-MM-DD': { habitId: true } }
  weeks: {},      // { 'YYYY-WW': { trick: string, daysSkated: number, finalized: boolean, notes: {wins, struggles, gratitude}} }
  streak: 0       // consecutive finalized weeks (>=4 skate days)
};

// ----- Utils -----
async function loadConfig(){ const r = await fetch("schedule.json"); return r.json(); }
function loadState(){ try{ const raw = localStorage.getItem(STORE_KEY); if(raw) STATE = JSON.parse(raw);}catch(e){console.warn(e);} }
function saveState(){ localStorage.setItem(STORE_KEY, JSON.stringify(STATE)); }
function isoWeekKey(date=new Date()){
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(),0,1));
  const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1)/7);
  return `${d.getUTCFullYear()}-${String(weekNo).padStart(2,'0')}`;
}
function dowName(date=new Date()){ return date.toLocaleDateString(undefined, { weekday: "short" }); }
function isSaturday(date=new Date()){ return date.getDay() === 6; }
function isSunday(date=new Date()){ return date.getDay() === 0; }
function todaysSplit(cfg, date=new Date()){
  const name = date.toLocaleDateString(undefined,{weekday:"short"});
  if(cfg.weeklySplit.strengthDays.includes(name)) return "Strength";
  if(cfg.weeklySplit.conditioningDays.includes(name)) return "Conditioning";
  return "Rest";
}
function habitChecked(id, day=TODAY_KEY()){ return !!(STATE.completion[day] && STATE.completion[day][id]); }
function toggleHabit(id, day=TODAY_KEY()){
  if(!STATE.completion[day]) STATE.completion[day] = {};
  const newVal = !habitChecked(id, day);
  STATE.completion[day][id] = newVal;
  if(id.startsWith("skate") && newVal){
    const wk = isoWeekKey(new Date(day));
    if(!STATE.weeks[wk]) STATE.weeks[wk] = {trick: STATE.trickOfWeek || "", daysSkated: 0, finalized: false, notes: {wins:"", struggles:"", gratitude:""}};
    STATE.weeks[wk].daysSkated += 1;
  }
  saveState();
}

// ----- Rendering -----
function renderToday(cfg){
  const root = $("#view-today");
  root.innerHTML = "";

  const header = document.createElement("div");
  header.className = "card";
  const split = todaysSplit(cfg);
  const wk = isoWeekKey();
  const daysSkated = STATE.weeks[wk]?.daysSkated || 0;
  header.innerHTML = `
    <div class="row">
      <div>
        <div class="kicker">Today</div>
        <div class="title">Game Plan — <span class="tag">${dowName()}</span> <span class="tag">${split}</span></div>
        <div class="sub">Small wins chain into big change. <span class="tag">Week ${wk.split('-')[1]}</span> <span class="tag">Skate days: ${daysSkated}</span></div>
      </div>
    </div>
  `;
  root.appendChild(header);

  // Morning
  const morning = document.createElement("div");
  morning.className = "card";
  morning.innerHTML = `<div class="kicker">Morning (6:00–7:00)</div>`;
  const habits = document.createElement("div"); habits.className = "habits";
  window._CFG.blocks.morning.forEach(b => habits.appendChild(habitItem(b)));
  morning.appendChild(habits);
  root.appendChild(morning);

  // Work block (info only)
  const work = document.createElement("div");
  work.className = "card";
  let workRange = isSaturday() ? window._CFG.work.sat : window._CFG.work.mon_fri;
  work.innerHTML = `
    <div class="kicker">Day</div>
    <div class="title">Work Shift</div>
    <div class="sub">${workRange.start}–${workRange.end} • Journal at lunch (5–10m)</div>
  `;
  root.appendChild(work);

  // Midday
  const midday = document.createElement("div");
  midday.className = "card";
  midday.innerHTML = `<div class="kicker">Midday</div>`;
  const midHabits = document.createElement("div"); midHabits.className = "habits";
  window._CFG.blocks.midday.forEach(b => midHabits.appendChild(habitItem(b)));
  midday.appendChild(midHabits);
  root.appendChild(midday);

  // Evening
  const evening = document.createElement("div");
  evening.className = "card";
  if(isSunday()){
    evening.innerHTML = `<div class="kicker">Sunday</div>`;
    const eHabits = document.createElement("div"); eHabits.className = "habits";
    window._CFG.blocks.sunday.forEach(b => eHabits.appendChild(habitItem(b, true)));
    evening.appendChild(eHabits);
    root.appendChild(evening);
    renderWeeklyReview(root);
  } else if(isSaturday()){
    evening.innerHTML = `<div class="kicker">Evening (Saturday)</div>`;
    const eHabits = document.createElement("div"); eHabits.className = "habits";
    window._CFG.blocks.evening_sat.forEach(b => eHabits.appendChild(habitItem(b)));
    evening.appendChild(eHabits);
    root.appendChild(evening);
  } else {
    evening.innerHTML = `<div class="kicker">Evening</div>`;
    const eHabits = document.createElement("div"); eHabits.className = "habits";
    window._CFG.blocks.evening_weekday.forEach(b => eHabits.appendChild(habitItem(b)));
    evening.appendChild(eHabits);
    root.appendChild(evening);
  }
}

function habitItem(block, disabled=false){
  const row = document.createElement("label");
  row.className = "habit";
  row.htmlFor = block.id;

  const cb = document.createElement("input");
  cb.type = "checkbox"; cb.id = block.id; cb.disabled = disabled;
  cb.checked = habitChecked(block.id);
  cb.addEventListener("change", () => toggleHabit(block.id));

  const wrap = document.createElement("div");
  wrap.innerHTML = `
    <div class="row">
      <div class="title">${block.title}</div>
      <div class="time">${block.time}${block.duration ? ` • ${block.duration}`: ""}</div>
    </div>
    <div class="small">${block.details || ""}</div>
  `;

  row.appendChild(cb);
  row.appendChild(wrap);
  return row;
}

function sectionList(label, items){
  const card = document.createElement("div");
  card.className = "card";
  const body = [`<div class="kicker">${label}</div>`];
  for(const b of items){
    body.push(`
      <div class="row" style="margin:8px 0">
        <div><strong>${b.title}</strong><div class="small">${b.details || ""}</div></div>
        <div class="time">${b.time}${b.duration ? ` • ${b.duration}`: ""}</div>
      </div>
    `);
  }
  card.innerHTML = body.join("");
  return card;
}

function renderPlan(cfg){
  const root = $("#view-plan");
  root.innerHTML = "";
  const card = document.createElement("div");
  card.className = "card";
  card.innerHTML = `
    <div class="kicker">Full Day Breakdown</div>
    <div class="title">Exact Times & Blocks</div>
    <div class="small">This mirrors your weekly rotation and your leave time.</div>
    <hr/>
    <div class="grid" id="plan-grid"></div>
  `;
  root.appendChild(card);

  const grid = $("#plan-grid");
  grid.appendChild(sectionList("Morning", cfg.blocks.morning));
  const workRange = (new Date().getDay()===6) ? cfg.work.sat : cfg.work.mon_fri;
  grid.appendChild(sectionList("Work", [{time: `${workRange.start}–${workRange.end}`, title: "Work Shift", duration: "", details: "Journal at lunch (5–10m)"}]));
  grid.appendChild(sectionList("Midday", cfg.blocks.midday));
  const ev = (new Date().getDay()===0) ? cfg.blocks.sunday : ((new Date().getDay()===6) ? cfg.blocks.evening_sat : cfg.blocks.evening_weekday);
  grid.appendChild(sectionList("Evening", ev));
}

function renderSkating(cfg){
  const root = $("#view-skating");
  root.innerHTML = "";
  const wk = isoWeekKey();
  const daysSkated = STATE.weeks[wk]?.daysSkated || 0;
  const card = document.createElement("div");
  card.className = "card";
  card.innerHTML = `
    <div class="kicker">Skating</div>
    <div class="title">Structured Session</div>
    <div class="sub">Focus builds skill. <span class="tag">This week: ${STATE.trickOfWeek || "Set a trick below"}</span> <span class="tag">Days skated: ${daysSkated}</span></div>
    <hr/>
    <div class="kicker">Warm-up</div>
    <ul id="warmups"></ul>
    <div class="kicker">Drills</div>
    <ul id="drills"></ul>
    <hr/>
    <label class="small">Trick of the Week</label>
    <input type="text" id="trick" placeholder="e.g., kickflip to manual" value="${STATE.trickOfWeek||""}"/>
    <div class="note">Tip: keep the same trick all week. Streaks count when you log 4+ skate days and finalize on Sunday.</div>
    <hr/>
    <div class="row">
      <div><span class="tag">Current streak:</span> <strong>${STATE.streak}</strong> week(s)</div>
      <button class="cta" id="resetStreak" style="margin-left:auto;opacity:.8">Reset streak</button>
    </div>
  `;
  root.appendChild(card);
  $("#warmups").innerHTML = (cfg.skating.warmup||[]).map(x=>`<li>${x}</li>`).join("");
  $("#drills").innerHTML = (cfg.skating.drills||[]).map(x=>`<li>${x}</li>`).join("");
  $("#trick").addEventListener("input", (e)=>{ STATE.trickOfWeek = e.target.value; saveState(); });
  $("#resetStreak").addEventListener("click", ()=>{
    if(confirm("Reset your streak to 0?")){ STATE.streak = 0; saveState(); renderSkating(cfg); }
  });
}

function renderBible(cfg){
  const root = $("#view-bible");
  root.innerHTML = "";
  const card = document.createElement("div");
  card.className = "card";
  card.innerHTML = `
    <div class="kicker">Faith</div>
    <div class="title">Bible & Prayer Guide</div>
    <div class="sub">Short, clear, consistent. Use this when you want a quick prompt.</div>
    <hr/>
    <div class="kicker">Suggested Path</div>
    <ul>${cfg.biblePlan.suggestion.map(x=>`<li>${x}</li>`).join("")}</ul>
    <div class="note">Tip: use a study-Bible app or a short explainer video for context.</div>
  `;
  root.appendChild(card);
}

function renderWeeklyReview(root){
  const wk = isoWeekKey();
  if(!STATE.weeks[wk]) STATE.weeks[wk] = {trick: STATE.trickOfWeek || "", daysSkated: 0, finalized: false, notes: {wins:"", struggles:"", gratitude:""}};
  const week = STATE.weeks[wk];

  const card = document.createElement("div");
  card.className = "card";
  card.innerHTML = `
    <div class="kicker">Weekly Review</div>
    <div class="title">Lock the gains — ${wk}</div>
    <div class="sub">Finalize the week after your Sunday sessions. 4+ skate days = streak +1.</div>
    <hr/>
    <div class="grid" style="grid-template-columns:1fr">
      <label class="small">Wins</label>
      <textarea id="revWins" rows="3" placeholder="What went right?">${week.notes.wins||""}</textarea>
      <label class="small">Struggles</label>
      <textarea id="revStruggles" rows="3" placeholder="What needs work?">${week.notes.struggles||""}</textarea>
      <label class="small">Gratitude</label>
      <textarea id="revGratitude" rows="2" placeholder="Name people/moments">${week.notes.gratitude||""}</textarea>
    </div>
    <hr/>
    <div class="row">
      <div class="small">Trick of the Week: <strong>${STATE.trickOfWeek || "(not set)"}</strong> • Days skated: <strong>${week.daysSkated}</strong> • Finalized: <strong>${week.finalized ? "Yes" : "No"}</strong></div>
      <button class="cta" id="downloadSummary">Download</button>
    </div>
    <div class="row" style="margin-top:10px">
      <button class="cta" id="finalizeWeek" ${week.finalized?"disabled":""}>Finalize Week</button>
      <div class="small">Current streak: <strong>${STATE.streak}</strong> week(s)</div>
    </div>
  `;
  root.appendChild(card);

  $("#revWins").addEventListener("input",(e)=>{ week.notes.wins = e.target.value; saveState(); });
  $("#revStruggles").addEventListener("input",(e)=>{ week.notes.struggles = e.target.value; saveState(); });
  $("#revGratitude").addEventListener("input",(e)=>{ week.notes.gratitude = e.target.value; saveState(); });

  $("#downloadSummary").addEventListener("click", ()=>{
    const text = [
      `Week: ${wk}`,
      `Trick of the Week: ${STATE.trickOfWeek || "(not set)"}`,
      `Days Skated: ${week.daysSkated}`,
      `Wins: ${week.notes.wins||""}`,
      `Struggles: ${week.notes.struggles||""}`,
      `Gratitude: ${week.notes.gratitude||""}`,
      `Finalized: ${week.finalized ? "Yes" : "No"}`
    ].join("\n");
    const blob = new Blob([text], {type:"text/plain"});
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `GrindCoach_Review_${wk}.txt`; a.click();
    URL.revokeObjectURL(url);
  });

  $("#finalizeWeek").addEventListener("click", ()=>{
    if(week.finalized) return;
    week.finalized = true;
    if(week.daysSkated >= 4) STATE.streak += 1; else STATE.streak = 0;
    saveState();
    alert(`Week ${wk} finalized. ${week.daysSkated>=4 ? "Nice — streak +1!" : "Under 4 skate days — streak reset."}`);
    $("#view-today").innerHTML = ""; renderToday(window._CFG);
  });
}

function renderSettings(cfg){
  const root = $("#view-settings");
  root.innerHTML = "";
  const card = document.createElement("div");
  card.className = "card";
  card.innerHTML = `
    <div class="kicker">Settings</div>
    <div class="title">Personalize</div>
    <div class="small">Saved on your device.</div>
    <hr/>
    <label class="small">Leave for Work</label>
    <input type="time" id="leave" value="${cfg.leaveForWork}"/>
    <label class="small">Trick of the Week (display here too)</label>
    <input type="text" id="trick2" value="${STATE.trickOfWeek||""}"/>
    <hr/>
    <button class="cta" id="save">Save</button>
    <p class="note">Times in the schedule follow the plan we built; future versions can hook dynamic times.</p>
  `;
  root.appendChild(card);
  $("#save").addEventListener("click", ()=>{
    cfg.leaveForWork = $("#leave").value;
    STATE.trickOfWeek = $("#trick2").value;
    localStorage.setItem("grindcoach-config-override", JSON.stringify({leaveForWork: cfg.leaveForWork}));
    saveState();
    alert("Saved!");
  });
}

// ----- Nav -----
function mountNav(){
  $$(".nav button").forEach(btn=>{
    btn.addEventListener("click", ()=>{
      $$(".nav button").forEach(b=>b.classList.remove("active"));
      btn.classList.add("active");
      const target = btn.dataset.target;
      $$("section.view").forEach(v=> v.style.display = (v.id === target ? "block":"none"));
      if(target === "view-today") { loadState(); renderToday(window._CFG); }
      if(target === "view-skating") { renderSkating(window._CFG); }
    });
  });
}

// ----- Init -----
async function init(){
  loadState();
  const cfg = await loadConfig();
  window._CFG = cfg;
  try{
    const ovr = JSON.parse(localStorage.getItem("grindcoach-config-override")||"null");
    if(ovr){ cfg.leaveForWork = ovr.leaveForWork || cfg.leaveForWork; }
  }catch(_){}
  renderToday(cfg);
  renderPlan(cfg);
  renderSkating(cfg);
  renderBible(cfg);
  renderSettings(cfg);
  mountNav();
  if("serviceWorker" in navigator){
    try{ await navigator.serviceWorker.register("./service-worker.js"); } catch(e){ console.warn(e); }
  }
}
init();
