(() => {
const C=Core,$=s=>document.querySelector(s),f=C.fmt;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const store={get(k){try{return JSON.parse(localStorage.getItem('sivika2:'+k))||{}}catch{return {}}},set(k,v){try{localStorage.setItem('sivika2:'+k,JSON.stringify(v))}catch{}}};

// Ambil NIM dari URL (?nim=...) atau sessionStorage
const params=new URLSearchParams(location.search);
const nimAktif=(params.get('nim')||sessionStorage.getItem('sivika_nim')||'').trim();
if(!nimAktif){location.href='index.html';return;}
sessionStorage.setItem('sivika_nim',nimAktif);

const S={raw:{asesmen:[],mingguan:[]},me:nimAktif,tab:0,msg:'',sim:{},rules:{...C.DEFAULT_RULES},notes:store.get('notes'),plans:store.get('plans')};
let V,D;

function initData(){
  // Ambil aturan batas risiko dari Pengajar jika ada
  const savedRules=store.get('rules');
  if(savedRules&&savedRules.rataMin!==undefined)S.rules={...C.DEFAULT_RULES,...savedRules};

  // Ambil data nilai & LMS dari Pengajar (localStorage), jika belum ada mulai kosong
  const savedRaw=store.get('raw');
  if(savedRaw&&Array.isArray(savedRaw.asesmen)&&Array.isArray(savedRaw.mingguan)){
    S.raw=savedRaw;
  }else{
    S.raw={asesmen:[],mingguan:[]};
  }

  V=C.validate(S.raw.asesmen,S.raw.mingguan);
  const st=C.students(V,S.rules),comps=C.components(V.rows);
  D={st,comps,total:comps.reduce((t,c)=>t+(c.bobot??0),0),a:C.analyse(V,st)};
}

/* ---------- komponen UI ---------- */
const badge=l=>`<span class="badge ${esc(l.split(' ')[0])}">${esc(l)}</span>`;
const kpi=a=>`<div class="kpi">${a.map(([l,v])=>`<div><b>${v}</b><span>${l}</span></div>`).join('')}</div>`;
const table=(h,rows)=>rows.length?`<table><thead><tr>${h.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`:'<p class="mut">Tidak ada data.</p>';
const card=(t,b)=>`<div class="card">${t?`<h3>${t}</h3>`:''}${b}</div>`;
const empty=msg=>`<div style="padding:28px 16px;text-align:center;border:1px dashed rgba(15,23,42,0.14);border-radius:14px;background:rgba(248,250,252,0.55);color:var(--mut);font-size:13px;">${msg}</div>`;
const W=520,H=260,P=44;
const yy=(v,max)=>H-P-(v/max)*(H-P-16);
const axis=max=>[0,.25,.5,.75,1].map(t=>`<line x1="${P}" x2="${W-8}" y1="${yy(t*max,max)}" y2="${yy(t*max,max)}" stroke="#eef2f6" stroke-dasharray="3 3"/><text x="${P-6}" y="${yy(t*max,max)+4}" text-anchor="end">${f(t*max,0)}</text>`).join('');
const svg=(b,label)=>`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}">${b}</svg>`;
function bars(labels,vals,label,colors){
  const max=Math.max(1,...vals.map(v=>v??0)),w=(W-P-8)/Math.max(1,labels.length);
  return svg(axis(max)+vals.map((v,i)=>{const x=P+i*w+w*.15,y=yy(v??0,max);return `<rect x="${x}" y="${y}" width="${w*.7}" height="${H-P-y}" rx="8" fill="${colors?.[i]||'#0f766e'}" opacity="0.9"><title>${esc(labels[i])}: ${f(v)}</title></rect><text x="${x+w*.35}" y="${y-6}" text-anchor="middle" font-weight="600">${v===null?'–':f(v,0)}</text><text x="${x+w*.35}" y="${H-P+16}" text-anchor="middle">${esc(labels[i])}</text>`;}).join(''),label);
}
function lines(labels,series,label,max){
  max=max||Math.max(1,...series.flatMap(s=>s.v).map(v=>v??0));
  const x=i=>labels.length<2?W/2:P+10+i*(W-P-24)/(labels.length-1),step=Math.ceil(labels.length/12);
  return svg(axis(max)+labels.map((l,i)=>i%step?'':`<text x="${x(i)}" y="${H-P+16}" text-anchor="middle">${esc(l)}</text>`).join('')+series.map((s,j)=>{
    const pts=s.v.map((v,i)=>v===null?null:[x(i),yy(v,max),v,i]).filter(Boolean);
    return `<polyline fill="none" stroke="${s.c}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" points="${pts.map(p=>p[0]+','+p[1]).join(' ')}"/>`+pts.map(p=>`<circle cx="${p[0]}" cy="${p[1]}" r="3" fill="#fff" stroke="${s.c}" stroke-width="2"><title>${esc(s.n)} ${esc(labels[p[3]])}: ${f(p[2])}</title></circle>`).join('')+`<circle cx="${P+10+j*140}" cy="${H-8}" r="5" fill="${s.c}"/><text x="${P+20+j*140}" y="${H-4}">${esc(s.n)}</text>`;}).join(''),label);
}

/* ---------- profil pelajar (fleksibel: mulai dari nol jika NIM baru) ---------- */
const mine=()=>{
  const found=D.st.find(s=>s.nim===S.me);
  if(found)return found;
  return {
    nim:S.me, items:[], weeks:[], rata:null, delta:null, deltaLmsPct:null,
    prop:null, late:0, hadir:0, aktif:0, lms:0,
    berbobot:{value:null,bobot:0}, label:null,
    alasan:[], level:'Aman', isNew:true
  };
};

/* ---------- 5 Menu Pelajar ---------- */
function pStatus(s){
  const msgs=S.notes[s.nim]||[],last=msgs.at(-1);
  const gapHadir=Math.max(0,S.rules.hadirMin-(s.hadir??0));
  const gapNilai=s.rata===null?0:Math.max(0,S.rules.rataMin-s.rata);
  let ringkas='';
  if(!s.isNew){
    if(s.level==='Aman')ringkas=`<p class="note" style="margin-bottom:16px;"><b>Kesimpulan Mudah:</b> Performa belajarmu saat ini berada di zona <b>Aman</b>. Pertahankan kehadiran di LMS dan ketepatan pengumpulan tugas.</p>`;
    else{
      const kurang=[];
      if(gapHadir>0)kurang.push(`<b>+${f(gapHadir,0)}% kehadiran</b>`);
      if(gapNilai>0)kurang.push(`<b>+${f(gapNilai,1)} poin nilai</b>`);
      ringkas=`<p class="note" style="margin-bottom:16px;"><b>Kesimpulan Mudah:</b> Statusmu saat ini <b>${esc(s.level)}</b>${kurang.length?`. Untuk masuk zona Aman, kamu perlu menambah sekitar ${kurang.join(' dan ')}.`:'. Segera cek rekomendasi di bawah untuk memulihkan progres.'}</p>`;
    }
  }
  return `<h2>Menu 1: Radar Studi Saya</h2>
  ${s.isNew?`<div class="card" style="border-left:4px solid #0f766e;background:rgba(15,118,110,0.06)"><h3>Selamat Datang, NIM ${esc(s.nim)}</h3><p style="margin:0;">Akun Anda belum memiliki catatan nilai atau aktivitas LMS di kelas ini (mulai dari nol). Anda tetap bisa mencoba simulasi target di <b>Simulator What-If</b> dan menyusun komitmen di <b>Misi Pemulihan</b>.</p></div>`:''}
  ${last?`<div class="card" style="border-left:4px solid #f43f5e;background:rgba(244,63,94,0.06)"><h3>Peringatan Dini dari Pengajar</h3><p>${esc(last.catatan)}</p><p class="mut" style="margin-bottom:0;">${esc(last.pengajar)} · ${esc(last.tanggal)} · Status: <b>${esc(last.status)}</b></p></div>`:''}
  ${ringkas}
  ${kpi([['Status Risiko',badge(s.level)],['Rata-rata Nilai',f(s.rata)],['Kehadiran (LMS)',f(s.hadir,0)+'%'],['Rata Keaktifan LMS',f(s.lms,1)],['Tugas Terlambat',s.late]])}
  ${card('Penyebab Status Studi Saat Ini',s.alasan.length?`<ul>${s.alasan.map(a=>`<li>${esc(a.t)}</li>`).join('')}</ul>`:'<p class="okt">Tidak ada indikator perhatian saat ini. Pertahankan pola belajarmu!</p>')}
  ${card('Rekomendasi Sistem',`<ul>${C.rekomendasi(s).map(x=>`<li>${x}</li>`).join('')}</ul>`)}`;
}
function pMetrik(s){
  const by=new Map(s.items.map(r=>[r.urutan,r])),byW=new Map(s.weeks.map(w=>[w.minggu,w.klik])),m=D.a.trend.map(t=>t.minggu);
  const gapHadir=Math.max(0,S.rules.hadirMin-(s.hadir??0));
  const gapNilai=Math.max(0,S.rules.rataMin-(s.rata??0));
  const statusRingkas=s.isNew
    ? `<p class="mut">Catatan: Garis abu-abu adalah rata-rata kelas aktif sebagai pembanding. Data pribadi Anda saat ini masih 0.</p>`
    : (gapHadir===0 && gapNilai===0
        ? `<p class="note" style="margin-bottom:16px;"><b>Artinya :</b> Kedua indikator utamamu (kehadiran & rata-rata nilai) sudah memenuhi batas aman minimal <b>${f(S.rules.rataMin,0)}</b>.</p>`
        : `<p class="note" style="margin-bottom:16px;"><b>Artinya :</b> Dibandingkan batas aman <b>${f(S.rules.rataMin,0)}</b>, kamu masih membutuhkan sekitar <b>+${f(gapHadir,0)}% kehadiran</b> dan <b>+${f(gapNilai,1)} poin rata-rata nilai</b> lagi untuk masuk zona Aman.</p>`);
  return `<h2>Menu 2: Metrik Performa</h2>
  ${statusRingkas}
  ${card('Perbandingan 3 Indikator vs Batas Aman Minimal',
    (s.isNew && !D.st.length)
      ? empty('Belum ada data nilai maupun kehadiran yang tercatat di kelas.')
      : bars(
          ['Kehadiran (%)','Rata Nilai','Batas Aman (Nilai/Hadir)'],
          [s.hadir??0,s.rata??0,S.rules.rataMin],
          'Perbandingan 3 indikator',
          [(s.hadir??0)>=S.rules.hadirMin?'#10b981':'#f43f5e',(s.rata??0)>=S.rules.rataMin?'#10b981':'#f43f5e','#475569']
        )
  )}
  <div class="grid">
    ${card('Score per Asesmen',D.comps.length?lines(D.comps.map(c=>c.urutan),[{n:'Nilai saya',c:'#0f766e',v:D.comps.map(c=>by.get(c.urutan)?.score??null)},{n:'Rata kelas',c:'#94a3b8',v:D.a.urut.map(x=>x.rata)}],'Nilai saya',100):empty('Belum ada data asesmen untuk ditampilkan.'))}
    ${card('Aktivitas LMS Mingguan',m.length?lines(m,[{n:'Saya',c:'#0f766e',v:m.map(x=>byW.get(x)??0)},{n:'Rata kelas',c:'#94a3b8',v:D.a.trend.map(t=>t.klik)}],'Aktivitas mingguan'):empty('Belum ada data aktivitas LMS mingguan.'))}
  </div>`;
}
function pStrategi(s){
  const done=s.items.filter(r=>r.score!==null),ids=new Set(done.map(r=>r.urutan)),sisa=D.comps.filter(c=>!ids.has(c.urutan));
  const wr=sisa.reduce((t,c)=>t+(c.bobot??0),0),sum=done.reduce((t,r)=>t+r.score*(r.bobot??0),0),totW=s.berbobot.bobot+wr;
  const need=t=>wr>0?(t*totW-sum)/wr:null;
  const fmtNeed=v=>v===null?'Sudah selesai':v>100?'Tidak terjangkau':v<=0?'Sudah Aman':`Target rata-rata ≥ ${f(v)}`;
  return `<h2>Menu 3: Strategi Kejar Lulus</h2>
  <p class="mut">Tiga pilihan jalur penyelamatan otomatis dihitung dari sisa bobot penilaian (${f(wr)}%) yang belum keluar:</p>
  <div class="grid">
    ${card('1. Jalur Batas Selamat (Target 60)',`<p><b>${fmtNeed(need(60))}</b></p><p class="mut">Fokus menyentuh batas aman minimal kelulusan (${f(60)}).</p>`)}
    ${card('2. Jalur Konsisten (Target 70)',`<p><b>${fmtNeed(need(70))}</b></p><p class="mut">Pembagian target merata di semua sisa komponen agar hasil stabil.</p>`)}
    ${card('3. Jalur Kebut Ujian (Target 80)',`<p><b>${fmtNeed(need(80))}</b></p><p class="mut">Fokus mengejar skor tinggi pada sisa evaluasi berbobot besar (UTS/UAS).</p>`)}
  </div>
  ${card('Rincian Komponen Tersisa',sisa.length?table(['Komponen','Bobot'],sisa.map(c=>[`Asesmen ${c.urutan}`,f(c.bobot)+'%'])):empty('Seluruh komponen penilaian sudah keluar.'))}`;
}
function pSim(s){
  const done=new Set(s.items.filter(r=>r.score!==null).map(r=>r.urutan)),sisa=D.comps.filter(c=>!done.has(c.urutan)),def=Math.round(s.berbobot.value??60);
  return `<h2>Menu 4: Simulator What-If</h2>${Math.abs(D.total-100)>1e-9?`<p class="note">Total bobot ${f(D.total)}%, bukan 100%: hasil hanya estimasi.</p>`:''}
  ${kpi([['Nilai berbobot saat ini',f(s.berbobot.value)],['Bobot sudah dinilai',f(s.berbobot.bobot)+'%'],['Proyeksi Nilai Akhir','<span id="proj"></span>'],['Minimum di sisa komponen','<span id="need"></span>']])}
  ${card('Geser Slider untuk Simulasi Sisa Nilai',`<div class="row"><label>Target nilai akhir<input type="number" id="target" min="0" max="100" value="${S.sim.target??60}"></label><span id="stat"></span></div>${sisa.length?table(['Asesmen','Bobot','Perkiraan score'],sisa.map(c=>[c.urutan,f(c.bobot)+'%',`<input type="range" min="0" max="100" data-sim="${c.urutan}" value="${S.sim[c.urutan]??def}"> <output>${S.sim[c.urutan]??def}</output>`])):empty('Semua komponen sudah dinilai.')}`)}`;
}
function updSim(){
  if(!$('#proj'))return;const s=mine(),done=s.items.filter(r=>r.score!==null),ids=new Set(done.map(r=>r.urutan)),sisa=D.comps.filter(c=>!ids.has(c.urutan));
  const sim=sisa.map(c=>({score:Number($(`[data-sim="${c.urutan}"]`)?.value??0),bobot:c.bobot})),p=C.weighted([...done,...sim]).value,target=Number($('#target').value);
  const wr=sisa.reduce((t,c)=>t+(c.bobot??0),0),sum=done.reduce((t,r)=>t+r.score*(r.bobot??0),0),need=wr>0?(target*(s.berbobot.bobot+wr)-sum)/wr:null;
  $('#proj').textContent=f(p);$('#need').textContent=need===null?'–':need>100?'tidak mungkin':need<=0?'sudah aman':f(need);
  $('#stat').innerHTML=p===null?'':badge(p>=target?'LULUS target tercapai':'GAGAL target belum tercapai');
}
function pRencana(s){
  const p=S.plans[s.nim]||{};
  const opts=['Sulit Paham Materi','Kendala Waktu/Pekerjaan','Masalah Kesehatan/Perangkat'];
  return `<h2>Menu 5: Misi Pemulihan</h2>
  ${p.agreed?`<div class="card" style="border-left:4px solid #10b981;background:rgba(16,185,129,0.08)"><h3>Lencana Aktif: Dalam Pemulihan</h3><p style="margin:0;">Kamu telah menyepakati target perbaikan (${esc(p.kendala||'Umum')}). Konsisten jaga kehadiran dan tugas ya!</p></div>`:''}
  ${card('1. Pilih Alasan Kendala (1-Klik)',`<div class="row">${opts.map(o=>`<button class="${p.kendala===o?'p':''}" data-act="pickKendala" data-val="${esc(o)}">${esc(o)}</button>`).join('')}</div>`)}
  ${card('2. Komitmen & Target Perbaikan',`<div class="row"><label>Target Pribadi<input id="pTarget" value="${esc(p.target??'Nilai ≥ 70 & aktif LMS tiap minggu')}" style="width:280px"></label></div><textarea id="pRencana" rows="3" style="width:100%" placeholder="Langkah konkret minggu ini...">${esc(p.rencana??'')}</textarea><div class="row"><button class="p" data-act="agreePlan">Sepakati Target Perbaikan</button></div>${S.msg?`<p class="okt">${esc(S.msg)}</p>`:''}`)}`;
}

const MENU=[
  ['1. Radar Studi Saya',pStatus],
  ['2. Metrik Performa',pMetrik],
  ['3. Strategi Kejar Lulus',pStrategi],
  ['4. Simulator What-If',pSim],
  ['5. Misi Pemulihan',pRencana]
];
function render(){
  const s=mine();
  $('#app').innerHTML=`<div class="shell"><aside><div class="brand">
  <img src="logo-sivika.png" alt="Sivika" class="brand-logo-img">
  <div class="brand-text">
    <strong>SIVIKA</strong>
    <small>Early-Warning · Pelajar</small>
  </div>
</div>
  <nav>${MENU.map(([n],i)=>`<button data-act="tab" data-i="${i}" class="${i===S.tab?'on':''}">${n}</button>`).join('')}</nav>
  <div class="who"><b>NIM ${esc(S.me)}</b>${s.isNew?'Akun Baru (Mulai dari 0)':'Data Terdaftar di Kelas'}<a href="index.html" style="display:block;margin-top:8px;text-align:center;padding:8px;border:1px solid #cbd5e1;border-radius:8px;text-decoration:none;color:inherit">Keluar / Ganti Akun</a></div></aside>
  <main>${MENU[S.tab][1](s)}</main></div>`;
  updSim();
}

const ACT={
  tab(b){S.tab=+b.dataset.i;S.msg='';},
  pickKendala(b){S.plans[S.me]={...(S.plans[S.me]||{}),kendala:b.dataset.val};store.set('plans',S.plans);S.msg='Kendala "'+b.dataset.val+'" dipilih.';},
  agreePlan(){
    S.plans[S.me]={...(S.plans[S.me]||{}),target:$('#pTarget').value,rencana:$('#pRencana').value,agreed:true};
    store.set('plans',S.plans);S.msg='Target perbaikan disepakati! Lencana Dalam Pemulihan aktif.';
  }
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b)return;if(ACT[b.dataset.act](b)!==false)render();});
document.addEventListener('input',e=>{const t=e.target;if(t.dataset.sim!==undefined){S.sim[t.dataset.sim]=+t.value;t.nextElementSibling.value=t.value;updSim();}else if(t.id==='target'){S.sim.target=+t.value;updSim();}});
initData();render();
})();