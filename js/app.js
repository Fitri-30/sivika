(() => {
const C=Core,$=s=>document.querySelector(s),f=C.fmt;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const store={get(k){try{return JSON.parse(localStorage.getItem('sivika2:'+k))||{}}catch{return {}}},set(k,v){try{localStorage.setItem('sivika2:'+k,JSON.stringify(v))}catch{}}};
const S={raw:{asesmen:[],mingguan:[]},sumber:{},role:null,me:null,tab:0,sub:{},msg:'',err:'',fil:'',filL:'',sel:{asesmen:null,mingguan:null},minggu:8,vx:'hadir',vy:'rata',
  rules:{...C.DEFAULT_RULES},rulesOpen:false,sim:{},tests:null,notes:store.get('notes'),plans:store.get('plans')};
let V,D;
function loadAwal(){for(const k of ['asesmen','mingguan']){S.raw[k]=C.parseCSV(DATA_AWAL[k]).data;S.sumber[k]=k==='asesmen'?'sivika_asesmen_lengkap.csv (bawaan)':'sivika_tren_lms_mingguan.csv (bawaan)';}S.sel={asesmen:null,mingguan:null};recompute();}
function recompute(){
  V=C.validate(S.raw.asesmen,S.raw.mingguan);
  const st=C.students(V,S.rules),comps=C.components(V.rows);
  S.minggu=Math.max(1,Math.min(S.minggu,V.totalMinggu||1));
  D={st,comps,total:comps.reduce((t,c)=>t+(c.bobot??0),0),a:C.analyse(V,st),m:C.model(V,S.minggu),at:new Date()};
}

/* ---------- komponen UI ---------- */
const badge=l=>`<span class="badge ${esc(l.split(' ')[0])}">${esc(l)}</span>`;
const kpi=a=>`<div class="kpi">${a.map(([l,v])=>`<div><b>${v}</b><span>${l}</span></div>`).join('')}</div>`;
const table=(h,rows)=>rows.length?`<table><thead><tr>${h.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`:'<p class="mut">Tidak ada data.</p>';
const card=(t,b)=>`<div class="card">${t?`<h3>${t}</h3>`:''}${b}</div>`;
const tabs=(key,names)=>{const cur=S.sub[key]||0;return `<div class="tabs">${names.map((n,i)=>`<button data-act="sub" data-key="${key}" data-i="${i}" class="${i===cur?'on':''}">${n}</button>`).join('')}</div>`;};
const W=520,H=260,P=44;
const yy=(v,max)=>H-P-(v/max)*(H-P-16);
const axis=max=>[0,.25,.5,.75,1].map(t=>`<line x1="${P}" x2="${W-8}" y1="${yy(t*max,max)}" y2="${yy(t*max,max)}" stroke="#e2e8f0"/><text x="${P-6}" y="${yy(t*max,max)+4}" text-anchor="end">${f(t*max,0)}</text>`).join('');
const svg=(b,label)=>`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}">${b}</svg>`;
function bars(labels,vals,label,colors){
  const max=Math.max(1,...vals.map(v=>v??0)),w=(W-P-8)/Math.max(1,labels.length);
  return svg(axis(max)+vals.map((v,i)=>{const x=P+i*w+w*.15,y=yy(v??0,max);return `<rect x="${x}" y="${y}" width="${w*.7}" height="${H-P-y}" rx="3" fill="${colors?.[i]||'#2563eb'}"><title>${esc(labels[i])}: ${f(v)}</title></rect><text x="${x+w*.35}" y="${y-4}" text-anchor="middle">${v===null?'–':f(v,0)}</text><text x="${x+w*.35}" y="${H-P+16}" text-anchor="middle">${esc(labels[i])}</text>`;}).join(''),label);
}
function lines(labels,series,label,max){
  max=max||Math.max(1,...series.flatMap(s=>s.v).map(v=>v??0));
  const x=i=>labels.length<2?W/2:P+10+i*(W-P-24)/(labels.length-1),step=Math.ceil(labels.length/12);
  return svg(axis(max)+labels.map((l,i)=>i%step?'':`<text x="${x(i)}" y="${H-P+16}" text-anchor="middle">${esc(l)}</text>`).join('')+series.map((s,j)=>{
    const pts=s.v.map((v,i)=>v===null?null:[x(i),yy(v,max),v,i]).filter(Boolean);
    return `<polyline fill="none" stroke="${s.c}" stroke-width="2" points="${pts.map(p=>p[0]+','+p[1]).join(' ')}"/>`+pts.map(p=>`<circle cx="${p[0]}" cy="${p[1]}" r="3.5" fill="${s.c}"><title>${esc(s.n)} ${esc(labels[p[3]])}: ${f(p[2])}</title></circle>`).join('')+`<circle cx="${P+10+j*130}" cy="${H-8}" r="5" fill="${s.c}"/><text x="${P+20+j*130}" y="${H-4}">${esc(s.n)}</text>`;}).join(''),label);
}
function scatter(k,xl,yl){
  if(!k.pairs.length)return '<p class="mut">Tidak ada pasangan data.</p>';
  const xs=k.pairs.map(p=>p[0]),ys=k.pairs.map(p=>p[1]),a=Math.min(...xs),b=Math.max(...xs),my=Math.max(1,...ys),x=v=>P+8+(v-a)/((b-a)||1)*(W-P-24);
  let s=axis(my)+[0,.25,.5,.75,1].map(t=>`<text x="${x(a+t*(b-a))}" y="${H-P+16}" text-anchor="middle">${f(a+t*(b-a),1)}</text>`).join('')+`<text x="${W/2}" y="${H-6}" text-anchor="middle">${esc(xl)} (sumbu datar) · ${esc(yl)} (sumbu tegak)</text>`;
  s+=k.pairs.map(p=>`<circle cx="${x(p[0])}" cy="${yy(p[1],my)}" r="3.5" fill="#2563eb" opacity=".45"/>`).join('');
  if(k.slope!==undefined){const cl=v=>Math.max(0,Math.min(my,v));s+=`<line x1="${x(a)}" x2="${x(b)}" y1="${yy(cl(k.intercept+k.slope*a),my)}" y2="${yy(cl(k.intercept+k.slope*b),my)}" stroke="#f59e0b" stroke-width="2.5"/>`;}
  return svg(s,'Diagram pencar');
}
const kuat=r=>r===null?'tidak tersedia':(Math.abs(r)<.2?'sangat lemah':Math.abs(r)<.4?'lemah':Math.abs(r)<.6?'sedang':Math.abs(r)<.8?'kuat':'sangat kuat')+(r<0?', arah negatif':', arah positif');
const cnt=l=>D.st.filter(s=>s.level===l).length;

/* ---------- pengajar: Menu 1 Pusat Data & Bobot ---------- */
const FORM={asesmen:[['NIM','NIM'],['urutan_penilaian','Urutan asesmen'],['Bobot','Bobot (%)'],['deadline_hari','Deadline (hari ke-)'],['date_submitted','Dikumpulkan (hari ke-, -1 = tidak tercatat)'],['score','Score (0–100)'],['status_risiko','Status risiko (Aman/Berisiko)']],
  mingguan:[['NIM','NIM'],['minggu_ke','Minggu ke-'],['keaktifan_lms','Keaktifan LMS (klik)']]};
function formBox(t){
  const i=S.sel[t],r=i===null?{}:S.raw[t][i];
  return card(`${i===null?'Tambah':'Ubah'} data ${t==='asesmen'?'asesmen':'LMS mingguan'}`,`<div class="fields">${FORM[t].map(([k,l])=>`<label>${l}<input data-form="${t}" name="${k}" value="${esc(r[k]??'')}"></label>`).join('')}</div>
  <div class="row"><button class="p" data-act="save" data-t="${t}">${i===null?'Tambah data':'Simpan perubahan'}</button>${i===null?'':`<button data-act="cancel" data-t="${t}">Batal</button>`}</div><div id="err-${t}" class="err"></div>`);
}
function listBox(t){
  const q=S.fil.trim(),list=S.raw[t].map((r,i)=>[r,i]).filter(([r])=>!q||String(r.NIM).includes(q));
  const cols=t==='asesmen'?['NIM','urutan_penilaian','Bobot','deadline_hari','date_submitted','score','status_risiko']:['NIM','minggu_ke','keaktifan_lms'];
  return card(`Daftar data (${list.length} baris${list.length>60?', ditampilkan 60':''})`,`<div class="scroll">${table([...cols,''],list.slice(0,60).map(([r,i])=>[...cols.map(c=>r[c]===''?'<i>kosong</i>':esc(r[c])),`<button data-act="edit" data-t="${t}" data-i="${i}">Ubah</button> <button data-act="del" data-t="${t}" data-i="${i}">Hapus</button>`]))}</div>`);
}
function tData(){
  const u=S.sub.data||0,s=V.summary;
  let b='';
  if(u===0)b=card('Unggah file CSV',`<div class="row"><label>Pilih file asesmen dan/atau LMS mingguan<input type="file" id="file" accept=".csv,text/csv" multiple></label><button data-act="reset">Kembalikan data bawaan</button></div>
    ${table(['Data','Sumber aktif','Baris'],[['Asesmen',esc(S.sumber.asesmen),s.barisA],['LMS mingguan',esc(S.sumber.mingguan),s.barisW]])}<p class="mut">Jenis file dikenali otomatis dari nama kolomnya. Terakhir diperbarui ${D.at.toLocaleString('id-ID')}.</p>`)
    +kpi([['Mahasiswa',s.mahasiswa],['Baris asesmen dipakai',s.dipakaiA],['Catatan mingguan dipakai',s.dipakaiW],['Score kosong',s.kosong],['Duplikat',s.duplikat],['Baris ditolak',s.ditolak],['Tanggal tidak tercatat (-1)',s.tanggalKosong]])
    +card('Catatan validasi',`<p class="mut">${s.tanggalKosong} baris berisi date_submitted = -1: nilainya tetap dihitung, tetapi tidak masuk analisis keterlambatan. kehadiran_persen dan rata_keaktifan_lms dihitung ulang dari data mingguan (${V.totalMinggu} minggu).</p>${V.issues.length?`<div class="scroll">${table(['File','Baris','NIM','Masalah'],V.issues.slice(0,200).map(i=>[i.file,i.baris>1?i.baris:'–',esc(i.nim),esc(i.msg)]))}</div>`:'<p class="okt">Tidak ada masalah lain: tanpa duplikat, nilai di luar rentang, atau ketidakcocokan antarfile.</p>'}`);
  else if(u===3){
    const validTotal=Math.abs(D.total-100)<1e-6;
    b=card(`Skema Bobot Penilaian Dinamis · Total: ${f(D.total)}%`,
      `<p class="mut">Ubah persentase bobot komponen penilaian mata kuliah. Sistem memvalidasi agar total tepat berjumlah 100%.</p>
      ${table(['Urutan Komponen','Bobot (%)','Deadline (hari ke-)'],D.comps.map(c=>[
        `Komponen ${c.urutan}`,
        `<input type="number" step="0.5" min="0" max="100" data-bobot="${c.urutan}" value="${c.bobot??0}" style="width:90px"> %`,
        f(c.deadline)
      ]))}
      <div class="row" style="margin-top:12px">
        <button class="p" data-act="saveBobot">Simpan & Terapkan Bobot</button>
        ${validTotal?'<span class="okt">Total bobot sudah tepat 100%.</span>':`<span class="err">Peringatan: total saat ini ${f(D.total)}%, harus tepat 100%.</span>`}
      </div>`);
  }
  else{const t=u===1?'asesmen':'mingguan';b=(S.msg?`<p class="note">${esc(S.msg)}</p>`:'')+formBox(t)+card('',`<div class="row"><label>Cari NIM<input data-ch="fil" value="${esc(S.fil)}"></label><button data-act="exportData">Unduh kedua data aktif (CSV)</button></div>`)+listBox(t);}
  return `<h2>Menu 1: Pusat Data & Bobot</h2>${tabs('data',['Impor & Validasi','Input Asesmen','Input LMS Mingguan','Skema Bobot'])}${u===0&&S.err?`<p class="note err">${esc(S.err)}</p>`:''}${u===0&&S.msg?`<p class="note">${esc(S.msg)}</p>`:''}${b}`;
}

/* ---------- pengajar: Menu 2 Radar Kesehatan Kelas ---------- */
function rekKelas(){
  const c=k=>D.st.filter(s=>s.alasan.some(a=>a.k===k)).length,o=[];
  if(cnt('Kritis'))o.push(`Dahulukan pendampingan untuk <b>${cnt('Kritis')} mahasiswa Kritis</b> (menu Watchlist Prioritas).`);
  if(c('hadir'))o.push(`${c('hadir')} mahasiswa jarang aktif di LMS: hubungi dan cek kendala akses.`);
  if(c('turun'))o.push(`${c('turun')} mahasiswa nilai tugas utamanya turun: tinjau materi terkait.`);
  if(c('telat'))o.push(`${c('telat')} mahasiswa berulang terlambat: kirim pengingat tenggat.`);
  if(c('rata'))o.push(`${c('rata')} mahasiswa rata-rata nilainya rendah: siapkan sesi remedial.`);
  return o.length?o:['Pemantauan rutin.'];
}
function tRingkasan(){
  const a=D.a,m=D.m,tot=D.st.length||1;
  return `<h2>Menu 2: Radar Kesehatan Kelas</h2>
  ${kpi([
    ['Aman ('+f(cnt('Aman')/tot*100,1)+'%)',`<span style="color:#16a34a">${cnt('Aman')}</span>`],
    ['Waspada ('+f(cnt('Waspada')/tot*100,1)+'%)',`<span style="color:#f59e0b">${cnt('Waspada')}</span>`],
    ['Kritis ('+f(cnt('Kritis')/tot*100,1)+'%)',`<span style="color:#e11d48">${cnt('Kritis')}</span>`],
    ['Akurasi Model',m.ok?f(m.accuracy*100,1)+'%':'–'],
    ['Rata-rata Score',f(a.nilai.rata)],
    ['Rata Minggu Aktif',f(a.hadir.rata,1)+'%']
  ])}
  <div class="grid">
    ${card('Distribusi Kesehatan Kelas',bars(['Aman','Waspada','Kritis'],['Aman','Waspada','Kritis'].map(cnt),'Kategori peringatan',['#16a34a','#f59e0b','#e11d48']))}
    ${card('Evaluasi Akurasi Model (Confusion Matrix)',m.ok?
      `<p class="mut">Model Regresi Logistik (minggu ke-${m.minggu}, pembagian 80% latih / 20% uji):</p>
      ${table(['','Prediksi Berisiko','Prediksi Aman'],[['<b>Aktual Berisiko</b>',m.cm.tp,m.cm.fn],['<b>Aktual Aman</b>',m.cm.fp,m.cm.tn]])}
      <p class="mut">Accuracy: <b>${f(m.accuracy*100,1)}%</b> · Precision: <b>${f((m.precision??0)*100,1)}%</b> · Recall: <b>${f((m.recall??0)*100,1)}%</b></p>`
      :`<p class="err">${esc(m.alasan)}</p>`)}
    ${card('Distribusi Score Asesmen',bars(a.bins.map((_,i)=>i<9?`${i*10}+`:'90+'),a.bins,'Distribusi score'))}
    ${card('Statistik Deskriptif',table(['Ukuran','Score','Minggu aktif (%)','Keaktifan LMS'],[['n','n'],['Rata-rata','rata'],['Median','median'],['Minimum','min'],['Maksimum','max'],['Simpangan baku','sd']].map(([l,k])=>[l,f(a.nilai[k]),f(a.hadir[k]),f(a.lms[k])])))}
  </div>
  ${card('Rekomendasi Tindakan Kelas',`<ul>${rekKelas().map(x=>`<li>${x}</li>`).join('')}</ul>`)}`;
}

/* ---------- pengajar: Menu 3 Analitik Tren & Pola ---------- */
function tAnalitik(){
  const u=S.sub.ana||0,a=D.a,m=D.m,t=a.trend;let b='';
  if(u===0)b=`<div class="grid">${card('Mahasiswa aktif di LMS per minggu (%)',lines(t.map(x=>x.minggu),[{n:'% mahasiswa aktif',c:'#2563eb',v:t.map(x=>x.persen)}],'Tren mahasiswa aktif',100))}
    ${card('Rata-rata klik per mahasiswa aktif',lines(t.map(x=>x.minggu),[{n:'Rata klik',c:'#0ea5e9',v:t.map(x=>x.klik)}],'Tren klik'))}</div>
    ${card('Tabel tren mingguan',`<div class="scroll">${table(['Minggu','Mahasiswa aktif','Persen','Rata klik'],t.map(x=>[x.minggu,x.aktif,f(x.persen,1)+'%',f(x.klik,1)]))}</div>`)}`;
  if(u===1)b=`<div class="grid">${card('Rata-rata score per asesmen',bars(a.urut.map(x=>x.urutan),a.urut.map(x=>x.rata),'Score per asesmen'))}${card('Jumlah terlambat per asesmen',bars(a.urut.map(x=>x.urutan),a.urut.map(x=>x.telat),'Terlambat per asesmen',a.urut.map(()=>'#f59e0b')))}</div>
    ${card('Rincian',table(['Urutan','Bobot','Mengumpulkan','Rata score','Terlambat'],a.urut.map(x=>[x.urutan,f(x.bobot)+'%',x.n,f(x.rata),x.telat])))}`;
  if(u===2){const k=C.korelasi(D.st,S.vx,S.vy),opt=v=>Object.entries(C.VARS).map(([key,l])=>`<option value="${key}" ${key===v?'selected':''}>${l}</option>`).join('');
    const keys=Object.keys(C.VARS);
    b=card('Korelasi Pearson (per mahasiswa)',`<div class="row"><label>Variabel X<select data-ch="vx">${opt(S.vx)}</select></label><label>Variabel Y<select data-ch="vy">${opt(S.vy)}</select></label></div>${scatter(k,C.VARS[S.vx],C.VARS[S.vy])}<p class="note"><b>Kesimpulan Otomatis:</b> Hubungan antara ${C.VARS[S.vx]} dan ${C.VARS[S.vy]} tergolong <b>${kuat(k.r)}</b> (r = ${f(k.r,3)}, n = ${k.n}). Korelasi tidak membuktikan sebab-akibat.</p>`)
     +card('Matriks korelasi',table(['',...keys.map(x=>C.VARS[x])],keys.map(x=>[`<b>${C.VARS[x]}</b>`,...keys.map(y=>f(C.korelasi(D.st,x,y).r,3))])));}
  if(u===3){const r=a.regresi;b=card('Regresi linear berganda: rata-rata score',r.ok?`<p>rata_score = ${f(r.w[0],3)} + (${f(r.w[1],4)} × minggu aktif %) + (${f(r.w[2],4)} × rata keaktifan LMS) + (${f(r.w[3],3)} × proporsi terlambat)</p>${kpi([['R²',f(r.r2,4)],['Jumlah mahasiswa',r.n]])}<p class="note">R² ${f(r.r2,2)} berarti model ini menjelaskan sekitar ${f(r.r2*100,0)}% variasi nilai.</p>`:'<p class="err">Data belum cukup untuk regresi.</p>');}
  if(u===4)b=card('Prediksi status_risiko (regresi logistik)',`<div class="row"><label>Pakai data sampai minggu ke-<select data-ch="minggu">${Array.from({length:V.totalMinggu},(_,i)=>`<option ${i+1===S.minggu?'selected':''}>${i+1}</option>`).join('')}</select></label></div>
    ${m.ok?`<div class="grid"><div>${table(['','Prediksi Berisiko','Prediksi Aman'],[['<b>Aktual Berisiko</b>',m.cm.tp,m.cm.fn],['<b>Aktual Aman</b>',m.cm.fp,m.cm.tn]])}</div><div>${table(['Metrik','Nilai'],[['Accuracy',f(m.accuracy,4)],['Precision',f(m.precision,4)],['Recall',f(m.recall,4)],['F1',f(m.f1,4)],['Baseline',f(m.baseline,4)],['Data latih / uji',m.nTrain+' / '+m.nTest]])}</div></div>`:`<p class="err">${esc(m.alasan)}</p>`}`);
  return `<h2>Menu 3: Analitik Tren & Pola</h2>${tabs('ana',['Tren Mingguan','Per Asesmen','Korelasi','Regresi','Evaluasi Model'])}${b}`;
}

/* ---------- pengajar: Menu 4 Watchlist Prioritas ---------- */
function tWatch(){
  const R=S.rules,list=C.prioritas(D.st).filter(s=>(!S.fil||s.nim.includes(S.fil.trim()))&&(!S.filL||s.level===S.filL));
  return `<h2>Menu 4: Watchlist Prioritas</h2>${kpi(['Kritis','Waspada','Aman'].map(l=>[badge(l),cnt(l)]))}
  <div class="card"><details id="rules" ${S.rulesOpen?'open':''}><summary>Aturan batas kategori risiko</summary><div class="row">${[['rataMin','Rata-rata score <'],['turun','Tugas utama turun ≥'],['propTelat','Proporsi terlambat ≥ (min. 2x)'],['hadirMin','Minggu aktif (%) <']].map(([k,l])=>`<label>${l}<input type="number" step="any" data-rule="${k}" value="${R[k]}"></label>`).join('')}</div></details></div>
  ${card('Tabel Peringkat Urgensi Pendampingan',`<div class="row"><label>Cari NIM<input data-ch="fil" value="${esc(S.fil)}"></label><label>Kategori<select data-ch="filL"><option value="">Semua</option>${['Kritis','Waspada','Aman'].map(l=>`<option ${l===S.filL?'selected':''}>${l}</option>`).join('')}</select></label></div>
  ${table(['#','Mahasiswa','Rata Score','Minggu Aktif','P(risiko)','Kendala Pelajar','Penyebab Utama & Aksi'],list.map((s,i)=>{
    const kd=S.plans[s.nim]?.kendala;
    return [i+1,`<b>${esc(s.nim)}</b><br>${badge(s.level)}`,f(s.rata),f(s.hadir,0)+'%',D.m.ok?f(D.m.prob[s.nim]*100,0)+'%':'–',kd?badge(kd):'<span class="mut">Belum lapor</span>',`<div class="reason">${s.alasan.map(a=>esc(a.t)).join('<br>')||'–'}</div><button class="sm" data-act="follow" data-id="${esc(s.nim)}">Tindak lanjut</button>`];
  }))}`)}`;
}

/* ---------- pengajar: Menu 5 Pusat Intervensi ---------- */
const riwayat=id=>table(['Tanggal','Pengajar','Status','Catatan'],[...(S.notes[id]||[])].reverse().map(n=>[esc(n.tanggal),esc(n.pengajar),badge(n.status),esc(n.catatan)]));
function tTindak(){
  const list=C.prioritas(D.st);if(!list.length)return '<h2>Belum ada data</h2>';
  const s=list.find(x=>x.nim===S.me)||list[0];S.me=s.nim;const p=S.plans[s.nim];
  return `<h2>Menu 5: Pusat Intervensi</h2>
  <div class="row"><label>Pilih Mahasiswa<select data-ch="me">${list.map(x=>`<option value="${esc(x.nim)}" ${x.nim===s.nim?'selected':''}>${esc(x.nim)} — ${x.level}</option>`).join('')}</select></label>${badge(s.level)}
  <button class="p" data-act="quickWarn" data-id="${esc(s.nim)}">⚡ Kirim Peringatan Dini (1-Klik)</button></div>
  ${S.msg?`<p class="note">${esc(S.msg)}</p>`:''}
  <div class="grid">${card('Saran Pendampingan Otomatis',`<ul>${C.rekomendasi(s).map(x=>`<li>${x}</li>`).join('')}</ul><p class="mut">${s.alasan.map(a=>esc(a.t)).join('; ')||'Tidak ada indikator perhatian.'}</p>`)}
  ${card('Laporan Kendala & Target Pelajar',p?`<p><b>Kendala:</b> ${esc(p.kendala||'–')}<br><b>Target:</b> ${esc(p.target||'–')}<br><b>Komitmen:</b> ${p.agreed?'<span class="okt">Target Disepakati</span>':'Menunggu Respons'}</p>`:'<p class="mut">Pelajar belum melaporkan kendala.</p>')}</div>
  ${card('Catat Tindak Lanjut Bimbingan',`<div class="row"><label>Nama pengajar<input id="nPengajar" value="Pengajar"></label><label>Status Pemulihan<select id="nStatus"><option>Menunggu Respons</option><option>Target Disepakati</option><option>Dalam Pemulihan</option><option>Selesai</option></select></label></div><textarea id="nText" rows="3" style="width:100%" placeholder="Arahan bimbingan atau pengingat..."></textarea><div class="row"><button class="p" data-act="note">Simpan Catatan</button></div><div id="noteErr" class="err"></div>`)}
  ${card('Riwayat Pelacakan Status Pemulihan',riwayat(s.nim))}`;
}

/* ---------- pelajar: 5 Menu Sesuai Laporan ---------- */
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
function pStatus(s){
  const msgs=S.notes[s.nim]||[],last=msgs.at(-1);
  return `<h2>Menu 1: Radar Studi Saya</h2>
  ${s.isNew?`<div class="card" style="border-left:4px solid #2563eb;background:#eff6ff"><h3>👋 Selamat Datang, NIM ${esc(s.nim)}</h3><p>Akun Anda belum memiliki catatan nilai atau aktivitas LMS di kelas ini (mulai dari nol). Pengajar dapat mengunggah data nilai Anda melalui menu <b>Pusat Data & Bobot</b>, atau Anda bisa mencoba simulasi target di menu <b>Simulator What-If</b>.</p></div>`:''}
  ${last?`<div class="card" style="border-left:4px solid #e11d48;background:#fff1f2"><h3>📢 Peringatan Dini dari Pengajar</h3><p>${esc(last.catatan)}</p><p class="mut">${esc(last.pengajar)} · ${esc(last.tanggal)} · Status: <b>${esc(last.status)}</b></p></div>`:''}
  ${kpi([['Status Risiko',badge(s.level)],['Rata-rata Nilai',f(s.rata)],['Kehadiran (LMS)',f(s.hadir,0)+'%'],['Rata Keaktifan LMS',f(s.lms,1)],['Tugas Terlambat',s.late]])}
  ${card('Penyebab Status Studi Saat Ini',s.alasan.length?`<ul>${s.alasan.map(a=>`<li>${esc(a.t)}</li>`).join('')}</ul>`:'<p class="okt">Tidak ada indikator perhatian saat ini. Pertahankan pola belajarmu!</p>')}
  ${card('Rekomendasi Sistem',`<ul>${C.rekomendasi(s).map(x=>`<li>${x}</li>`).join('')}</ul>`)}`;
}
function pMetrik(s){
  const by=new Map(s.items.map(r=>[r.urutan,r])),byW=new Map(s.weeks.map(w=>[w.minggu,w.klik])),m=D.a.trend.map(t=>t.minggu);
  return `<h2>Menu 2: Metrik Performa</h2>
  ${card('Perbandingan 3 Indikator vs Batas Aman Minimal',bars(
    ['Kehadiran (%)','Rata Nilai','Batas Aman (Nilai/Hadir)'],
    [s.hadir??0,s.rata??0,S.rules.rataMin],
    'Perbandingan 3 indikator',
    [(s.hadir??0)>=S.rules.hadirMin?'#16a34a':'#e11d48',(s.rata??0)>=S.rules.rataMin?'#16a34a':'#e11d48','#64748b']
  ))}
  <div class="grid">
    ${card('Score per Asesmen',lines(D.comps.map(c=>c.urutan),[{n:'Nilai saya',c:'#2563eb',v:D.comps.map(c=>by.get(c.urutan)?.score??null)},{n:'Rata kelas',c:'#94a3b8',v:D.a.urut.map(x=>x.rata)}],'Nilai saya',100))}
    ${card('Aktivitas LMS Mingguan',lines(m,[{n:'Saya',c:'#2563eb',v:m.map(x=>byW.get(x)??0)},{n:'Rata kelas',c:'#94a3b8',v:D.a.trend.map(t=>t.klik)}],'Aktivitas mingguan'))}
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
  ${card('Rincian Komponen Tersisa',sisa.length?table(['Komponen','Bobot'],sisa.map(c=>[`Asesmen ${c.urutan}`,f(c.bobot)+'%'])):'<p class="okt">Seluruh komponen penilaian sudah keluar.</p>')}`;
}
function pSim(s){
  const done=new Set(s.items.filter(r=>r.score!==null).map(r=>r.urutan)),sisa=D.comps.filter(c=>!done.has(c.urutan)),def=Math.round(s.berbobot.value??60);
  return `<h2>Menu 4: Simulator What-If</h2>${Math.abs(D.total-100)>1e-9?`<p class="note">Total bobot ${f(D.total)}%, bukan 100%: hasil hanya estimasi.</p>`:''}
  ${kpi([['Nilai berbobot saat ini',f(s.berbobot.value)],['Bobot sudah dinilai',f(s.berbobot.bobot)+'%'],['Proyeksi Nilai Akhir','<span id="proj"></span>'],['Minimum di sisa komponen','<span id="need"></span>']])}
  ${card('Geser Slider untuk Simulasi Sisa Nilai',`<div class="row"><label>Target nilai akhir<input type="number" id="target" min="0" max="100" value="${S.sim.target??60}"></label><span id="stat"></span></div>${sisa.length?table(['Asesmen','Bobot','Perkiraan score'],sisa.map(c=>[c.urutan,f(c.bobot)+'%',`<input type="range" min="0" max="100" data-sim="${c.urutan}" value="${S.sim[c.urutan]??def}"> <output>${S.sim[c.urutan]??def}</output>`])):'<p>Semua komponen sudah dinilai.</p>'}`)}`;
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
  ${p.agreed?`<div class="card" style="border-left:4px solid #16a34a;background:#f0fdf4"><h3>🏅 Lencana Aktif: Dalam Pemulihan</h3><p>Kamu telah menyepakati target perbaikan (${esc(p.kendala||'Umum')}). Konsisten jaga kehadiran dan tugas ya!</p></div>`:''}
  ${card('1. Pilih Alasan Kendala (1-Klik)',`<div class="row">${opts.map(o=>`<button class="${p.kendala===o?'p':''}" data-act="pickKendala" data-val="${esc(o)}">${esc(o)}</button>`).join('')}</div>`)}
  ${card('2. Komitmen & Target Perbaikan',`<div class="row"><label>Target Pribadi<input id="pTarget" value="${esc(p.target??'Nilai ≥ 70 & aktif LMS tiap minggu')}" style="width:280px"></label></div><textarea id="pRencana" rows="3" style="width:100%" placeholder="Langkah konkret minggu ini...">${esc(p.rencana??'')}</textarea><div class="row"><button class="p" data-act="agreePlan">✅ Sepakati Target Perbaikan</button></div>${S.msg?`<p class="okt">${esc(S.msg)}</p>`:''}`)}`;
}

/* ---------- pengujian ---------- */
function tUji(){
  return `<h2>Pengujian Sistem</h2><div class="flow"><span><b>Input</b> Form / CSV</span>→<span><b>Validasi</b> Cek data</span>→<span><b>Statistical Engine</b></span>→<span><b>Dashboard</b> Grafik & rekomendasi</span></div>
  ${card('Bandingkan dengan Python',`<ol><li>Unduh data aktif dan hasil SIM.</li><li>Letakkan ketiga file di folder yang sama dengan <code>verifikasi.py</code>.</li><li>Jalankan <code>python verifikasi.py asesmen_aktif.csv mingguan_aktif.csv sivika_hasil.json</code></li></ol><div class="row"><button data-act="exportData">Unduh data aktif (2 CSV)</button><button data-act="exportJson">Unduh hasil SIM (JSON)</button></div>`)}`;
}
function exportResult(){
  const st={};for(const s of D.st)st[s.nim]={rata:s.rata,berbobot:s.berbobot.value,hadir:s.hadir,lms:s.lms,prop:s.prop};
  const k={};for(const x of ['hadir','lms','prop'])k[x]=C.korelasi(D.st,x,'rata').r;
  return {minggu:S.minggu,nilai:D.a.nilai,label:D.a.label,korelasi:k,regresi:D.a.regresi,tren:D.a.trend,mahasiswa:st,model:D.m.ok?{testIds:D.m.testIds,w:D.m.w,cm:D.m.cm,accuracy:D.m.accuracy}:null};
}

/* ---------- kerangka navigasi (10 menu utama) ---------- */
const MENU={
  pengajar:[
    ['1. Pusat Data & Bobot',tData],
    ['2. Radar Kesehatan',tRingkasan],
    ['3. Analitik Tren',tAnalitik],
    ['4. Watchlist Prioritas',tWatch],
    ['5. Pusat Intervensi',tTindak],
    ['Pengujian Python',tUji]
  ],
  pelajar:[
    ['1. Radar Studi Saya',pStatus],
    ['2. Metrik Performa',pMetrik],
    ['3. Strategi Kejar Lulus',pStrategi],
    ['4. Simulator What-If',pSim],
    ['5. Misi Pemulihan',pRencana]
  ]
};
function render(){
  if(!S.role){$('#app').innerHTML=`<div class="login"><div class="brand">Sivika<small>Sivitas Akademika · Early Warning System</small></div><div class="grid">
    ${card('Pengajar (Dosen / Guru)','<p>Kelola bobot, impor data kelas, pantau tren, dan lakukan intervensi.</p><button class="p" data-act="loginT">Masuk sebagai Pengajar</button>')}
    ${card('Pelajar (Mahasiswa / Siswa)',`<p>Masukkan NIM Anda untuk melihat posisi risiko dan simulasi target.</p><div class="row"><input id="sid" placeholder="Contoh: ${esc(D.st[0]?.nim??'220101001')}"><button class="p" data-act="loginS">Masuk sebagai Pelajar</button></div><div id="loginErr" class="err"></div>`)}</div>
    <p class="mut">Data referensi aktif: ${D.st.length} mahasiswa · ${V.totalMinggu} minggu.</p></div>`;return;}
  const menu=MENU[S.role],s=S.role==='pelajar'?mine():null;
  $('#app').innerHTML=`<div class="shell"><aside><div class="brand">Sivika<small>Early Warning System</small></div>
  <nav>${menu.map(([n],i)=>`<button data-act="tab" data-i="${i}" class="${i===S.tab?'on':''}">${n}</button>`).join('')}</nav>
  <div class="who"><b>${S.role==='pengajar'?'Pengajar':'NIM '+esc(S.me)}</b>${D.st.length} mahasiswa · ${V.totalMinggu} minggu<button data-act="logout">Keluar</button></div></aside>
  <main>${menu[S.tab][1](s)}</main></div>`;
  updSim();
}
function download(name,text,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}

const ACT={
  loginT(){S.role='pengajar';S.tab=1;S.me=null;},
  loginS(){
    const id=$('#sid').value.trim();
    if(!id){$('#loginErr').textContent='Masukkan NIM atau ID Anda.';return false;}
    S.role='pelajar';S.me=id;S.tab=0;S.sim={};
  },
  logout(){S.role=null;S.me=null;S.fil=S.filL=S.msg=S.err='';S.sel={asesmen:null,mingguan:null};},
  tab(b){S.tab=+b.dataset.i;S.fil=S.filL=S.msg=S.err='';},
  sub(b){S.sub[b.dataset.key]=+b.dataset.i;S.fil=S.msg=S.err='';S.sel={asesmen:null,mingguan:null};},
  reset(){loadAwal();S.err='';S.msg='Data bawaan dimuat kembali.';},
  edit(b){S.sel[b.dataset.t]=+b.dataset.i;S.msg='';},
  cancel(b){S.sel[b.dataset.t]=null;},
  del(b){if(!confirm('Hapus baris ini?'))return false;const t=b.dataset.t;S.raw[t].splice(+b.dataset.i,1);S.sel[t]=null;recompute();S.msg='Baris dihapus.';},
  saveBobot(){
    let sum=0;const map={};
    document.querySelectorAll('[data-bobot]').forEach(el=>{const v=Number(el.value)||0;map[el.dataset.bobot]=v;sum+=v;});
    S.raw.asesmen.forEach(r=>{if(map[r.urutan_penilaian]!==undefined)r.Bobot=String(map[r.urutan_penilaian]);});
    recompute();
    S.msg=Math.abs(sum-100)<1e-6?'Bobot penilaian berhasil disimpan (100%) dan seluruh analisis diperbarui.':'Bobot diperbarui, namun total saat ini '+f(sum)+'% (sebaiknya tepat 100%).';
  },
  save(b){
    const t=b.dataset.t,i=S.sel[t],r=i===null?{}:{...S.raw[t][i]};
    document.querySelectorAll(`[data-form="${t}"]`).forEach(x=>r[x.name]=x.value.trim());
    const err=t==='asesmen'?C.checkAsesmen(r):C.checkMingguan(r),key=t==='asesmen'?'urutan_penilaian':'minggu_ke';
    if(S.raw[t].some((x,j)=>j!==i&&x.NIM===r.NIM&&C.num(x[key])===C.num(r[key])))err.push('Data duplikat.');
    if(err.length){$('#err-'+t).innerHTML=err.map(esc).join('<br>');return false;}
    if(i===null)S.raw[t].push(r);else S.raw[t][i]=r;
    S.sel[t]=null;recompute();S.msg='Data tersimpan dan analisis diperbarui.';
  },
  follow(b){S.me=b.dataset.id;S.tab=4;},
  quickWarn(b){
    const id=b.dataset.id,s=D.st.find(x=>x.nim===id);
    (S.notes[id]??=[]).push({tanggal:new Date().toLocaleString('id-ID'),pengajar:'Pengajar (Sistem)',status:'Menunggu Respons',catatan:`Peringatan dini: Status Anda berada di zona ${s?.level||'Waspada'}. Mohon segera cek menu Misi Pemulihan dan laporkan kendala belajar Anda.`});
    store.set('notes',S.notes);S.msg='Peringatan dini 1-klik terkirim ke NIM '+id+'.';
  },
  note(){const p=$('#nPengajar').value.trim(),c=$('#nText').value.trim();if(!p||!c){$('#noteErr').textContent='Nama pengajar dan catatan wajib diisi.';return false;}
    (S.notes[S.me]??=[]).push({tanggal:new Date().toLocaleString('id-ID'),pengajar:p,status:$('#nStatus').value,catatan:c});store.set('notes',S.notes);S.msg='Catatan tersimpan.';},
  pickKendala(b){S.plans[S.me]={...(S.plans[S.me]||{}),kendala:b.dataset.val};store.set('plans',S.plans);S.msg='Kendala "'+b.dataset.val+'" dipilih.';},
  agreePlan(){
    S.plans[S.me]={...(S.plans[S.me]||{}),target:$('#pTarget').value,rencana:$('#pRencana').value,agreed:true};
    store.set('plans',S.plans);S.msg='Target perbaikan disepakati! Lencana Dalam Pemulihan aktif.';
  },
  exportData(){download('asesmen_aktif.csv',C.toCSV(S.raw.asesmen,C.COLS.asesmen),'text/csv');setTimeout(()=>download('mingguan_aktif.csv',C.toCSV(S.raw.mingguan,C.COLS.mingguan),'text/csv'),300);return false;},
  exportJson(){download('sivika_hasil.json',JSON.stringify(exportResult()),'application/json');return false;},
};
async function upload(files){
  const next={raw:{...S.raw},sumber:{...S.sumber}},ok=[];
  for(const file of files){
    if(!/\.csv$/i.test(file.name)){S.err=`Ditolak: ${file.name} bukan file .csv.`;return render();}
    const p=C.parseCSV(await file.text());
    if(p.missing.length){S.err=`Ditolak: ${file.name}, kolom wajib hilang: ${p.missing.join(', ')}.`;return render();}
    if(!p.data.length){S.err=`Ditolak: ${file.name} kosong.`;return render();}
    next.raw[p.type]=p.data;next.sumber[p.type]=file.name;ok.push(`${file.name} (${p.data.length} baris)`);
  }
  Object.assign(S,next);S.sel={asesmen:null,mingguan:null};recompute();S.msg='File diterima: '+ok.join(', ')+'.';render();
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b)return;if(ACT[b.dataset.act](b)!==false)render();});
document.addEventListener('toggle',e=>{if(e.target.id==='rules')S.rulesOpen=e.target.open;},true);
document.addEventListener('change',e=>{const t=e.target,d=t.dataset;
  if(t.id==='file'){S.msg=S.err='';if(t.files.length)upload([...t.files]);return;}
  if(d.ch){S[d.ch]=d.ch==='minggu'?+t.value:t.value;if(d.ch==='minggu')recompute();}
  else if(d.rule){const v=C.num(t.value);if(v!==null&&v>=0)S.rules[d.rule]=v;recompute();}
  else return;
  render();});
document.addEventListener('input',e=>{const t=e.target;if(t.dataset.sim!==undefined){S.sim[t.dataset.sim]=+t.value;t.nextElementSibling.value=t.value;updSim();}else if(t.id==='target'){S.sim.target=+t.value;updSim();}});
loadAwal();render();
})();