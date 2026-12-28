/* SIVIKA CORE: baca CSV, validasi, Statistical Engine (tanpa DOM) */
const Core = (() => {
  const COLS={asesmen:['NIM','urutan_penilaian','Bobot','deadline_hari','date_submitted','status_kumpul','score','status_risiko','kehadiran_persen','rata_keaktifan_lms'],
              mingguan:['NIM','minggu_ke','keaktifan_lms','kehadiran_persen']};
  const TANGGAL_KOSONG=-1; // penanda tanggal pengumpulan tidak tercatat

  function parseCSV(text){
    text=text.replace(/^\uFEFF/,'');
    const head=text.split(/\r?\n/,1)[0];
    const delim=(head.match(/;/g)||[]).length>(head.match(/,/g)||[]).length?';':',';
    const rows=[];let row=[],cell='',q=false;
    for(let i=0;i<text.length;i++){const c=text[i];
      if(q){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++;}else q=false;}else cell+=c;}
      else if(c==='"')q=true;
      else if(c===delim){row.push(cell);cell='';}
      else if(c==='\n'){row.push(cell);rows.push(row);row=[];cell='';}
      else if(c!=='\r')cell+=c;}
    if(cell!==''||row.length){row.push(cell);rows.push(row);}
    const header=(rows.shift()||[]).map(h=>h.trim().toLowerCase());
    const type=header.includes('minggu_ke')?'mingguan':'asesmen';
    const data=rows.filter(r=>r.some(v=>v.trim()!=='')).map(r=>Object.fromEntries(COLS[type].map(c=>[c,(r[header.indexOf(c.toLowerCase())]??'').trim()])));
    return {type,data,missing:COLS[type].filter(c=>!header.includes(c.toLowerCase()))};
  }
  function num(v){
    if(v===null||v===undefined)return null;
    const s=String(v).trim(); if(s===''||/^(na|nan|null)$/i.test(s))return null;
    const t=/^-?\d+,\d+$/.test(s)?s.replace(',','.'):s;
    return /^-?(\d+(\.\d*)?|\.\d+)$/.test(t)?Number(t):NaN;
  }
  const isInt=(x,min,max=Infinity)=>Number.isInteger(x)&&x>=min&&x<=max;
  const risiko=s=>({aman:'Aman',berisiko:'Berisiko'})[String(s||'').trim().toLowerCase()]||null;

  function checkAsesmen(r){const e=[];
    if(!String(r.NIM??'').trim())e.push('NIM wajib diisi.');
    if(!isInt(num(r.urutan_penilaian),1))e.push('Urutan penilaian harus bilangan bulat minimal 1.');
    const s=num(r.score);if(s!==null&&!(s>=0&&s<=100))e.push('Score harus 0 sampai 100 (atau dikosongkan).');
    const b=num(r.Bobot);if(!(b!==null&&b>=0&&b<=100))e.push('Bobot harus 0 sampai 100.');
    const d=num(r.deadline_hari);if(!(d!==null&&d>=0))e.push('Deadline (hari) harus angka 0 atau lebih.');
    if(Number.isNaN(num(r.date_submitted)))e.push('Hari pengumpulan harus angka.');
    if(r.status_risiko&&!risiko(r.status_risiko))e.push('Status risiko harus Aman atau Berisiko.');
    return e;}
  function checkMingguan(r){const e=[];
    if(!String(r.NIM??'').trim())e.push('NIM wajib diisi.');
    if(!isInt(num(r.minggu_ke),1,53))e.push('Minggu harus bilangan bulat 1 sampai 53.');
    const k=num(r.keaktifan_lms);if(!(k!==null&&k>=0))e.push('Keaktifan LMS harus angka 0 atau lebih.');
    return e;}

  function validate(rawA,rawW){
    const issues=[],rows=[],weeks=[];
    const c={barisA:rawA.length,barisW:rawW.length,kosong:0,duplikat:0,ditolak:0,tanggalKosong:0,turunanBeda:0};
    const add=(file,i,nim,msg)=>issues.push({file,baris:i+2,nim,msg});
    let seen=new Set();
    rawW.forEach((r,i)=>{const e=checkMingguan(r);
      if(e.length){c.ditolak++;return add('mingguan',i,r.NIM,e.join(' ')+' Baris tidak dipakai.');}
      const key=r.NIM+'|'+num(r.minggu_ke);
      if(seen.has(key)){c.duplikat++;return add('mingguan',i,r.NIM,'Duplikat minggu '+r.minggu_ke+': hanya baris pertama dipakai.');}
      seen.add(key);weeks.push({nim:String(r.NIM).trim(),minggu:num(r.minggu_ke),klik:num(r.keaktifan_lms),file:num(r.kehadiran_persen),src:i});});
    seen=new Set();const labels={};
    rawA.forEach((r,i)=>{
      const nim=String(r.NIM??'').trim(),u=num(r.urutan_penilaian);
      if(!nim||!isInt(u,1)){c.ditolak++;return add('asesmen',i,nim,'NIM atau urutan tidak valid: baris tidak dipakai.');}
      const key=nim+'|'+u;
      if(seen.has(key)){c.duplikat++;return add('asesmen',i,nim,'Duplikat penilaian '+u+': hanya baris pertama dipakai.');}
      seen.add(key);
      let score=num(r.score);
      if(score===null)c.kosong++;else if(!(score>=0&&score<=100)){c.ditolak++;add('asesmen',i,nim,'Score "'+r.score+'" di luar 0–100: tidak dihitung.');score=null;}
      let bobot=num(r.Bobot);if(!(bobot!==null&&bobot>=0&&bobot<=100)){add('asesmen',i,nim,'Bobot tidak valid.');bobot=null;}
      let deadline=num(r.deadline_hari),submit=num(r.date_submitted);
      if(Number.isNaN(deadline))deadline=null;
      if(submit===TANGGAL_KOSONG){c.tanggalKosong++;submit=null;}else if(Number.isNaN(submit)){add('asesmen',i,nim,'Hari pengumpulan bukan angka.');submit=null;}
      const status=submit!==null&&deadline!==null?(submit>deadline?'Terlambat':'Tepat Waktu'):null;
      if(status&&r.status_kumpul&&status.toLowerCase()!==String(r.status_kumpul).toLowerCase())add('asesmen',i,nim,'status_kumpul di file tidak cocok dengan tanggal; dipakai hasil hitung: '+status+'.');
      const label=risiko(r.status_risiko);if(label)(labels[nim]??=new Set()).add(label);
      rows.push({nim,urutan:u,bobot,deadline,submit,status,score,label,fileHadir:num(r.kehadiran_persen),fileLms:num(r.rata_keaktifan_lms),src:i});});
    for(const [nim,s] of Object.entries(labels))if(s.size>1)add('asesmen',-1,nim,'status_risiko tidak konsisten antarbaris.');
    const totalMinggu=Math.max(0,...weeks.map(w=>w.minggu));
    const byW=group(weeks),byA=group(rows);
    for(const [nim,list] of byA){const l=lms(byW.get(nim)||[],totalMinggu),f=list[0];
      if((f.fileHadir!==null&&l.hadir!==null&&Math.abs(f.fileHadir-l.hadir)>0.011)||(f.fileLms!==null&&l.rata!==null&&Math.abs(f.fileLms-l.rata)>0.011)){c.turunanBeda++;add('asesmen',f.src,nim,'kehadiran_persen/rata LMS di file berbeda dengan hitungan data mingguan; dipakai hitungan.');}}
    return {rows,weeks,issues,totalMinggu,summary:{...c,dipakaiA:rows.length,dipakaiW:weeks.length,mahasiswa:byA.size}};
  }
  const group=list=>{const m=new Map();for(const r of list){if(!m.has(r.nim))m.set(r.nim,[]);m.get(r.nim).push(r);}return m;};
  const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
  const median=a=>{if(!a.length)return null;const s=[...a].sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2;};
  const sd=a=>{if(a.length<2)return null;const m=mean(a);return Math.sqrt(a.reduce((s,x)=>s+(x-m)**2,0)/(a.length-1));};
  const describe=a=>({n:a.length,rata:mean(a),median:median(a),min:a.length?Math.min(...a):null,max:a.length?Math.max(...a):null,sd:sd(a)});
  /* "kehadiran" = minggu aktif / total minggu; tidak pernah membagi dengan nol */
  const lms=(list,total)=>({aktif:list.filter(w=>w.klik>0).length,hadir:total>0?list.filter(w=>w.klik>0).length/total*100:null,rata:mean(list.filter(w=>w.klik>0).map(w=>w.klik))});
  function weighted(items){let s=0,w=0;for(const x of items)if(x.score!==null&&x.bobot!==null){s+=x.score*x.bobot;w+=x.bobot;}return {value:w>0?s/w:null,bobot:w};}
  function components(rows){const m=new Map();for(const r of rows)if(!m.has(r.urutan))m.set(r.urutan,{urutan:r.urutan,bobot:r.bobot,deadline:r.deadline});return [...m.values()].sort((a,b)=>a.urutan-b.urutan);}

  const DEFAULT_RULES={rataMin:60,turun:15,propTelat:0.5,hadirMin:40};
  function students(V,rules=DEFAULT_RULES){
    const byW=group(V.weeks);
    return [...group(V.rows)].map(([nim,list])=>{
      const items=[...list].sort((a,b)=>a.urutan-b.urutan),weeks=(byW.get(nim)||[]).slice().sort((a,b)=>a.minggu-b.minggu),l=lms(weeks,V.totalMinggu);
      const rata=mean(items.filter(r=>r.score!==null).map(r=>r.score));
      const besar=items.filter(r=>r.score!==null&&r.bobot>1); // perubahan: hanya asesmen berbobot > 1
      const delta=besar.length>1?besar.at(-1).score-besar.at(-2).score:null;
      const known=items.filter(r=>r.status),late=known.filter(r=>r.status==='Terlambat').length,prop=known.length?late/known.length:null;
      const alasan=[];
      if(rata!==null&&rata<rules.rataMin)alasan.push({k:'rata',t:`Rata-rata nilai ${fmt(rata)} di bawah ${rules.rataMin}`});
      if(delta!==null&&delta<=-rules.turun)alasan.push({k:'turun',t:`Nilai tugas utama turun ${fmt(-delta)} poin`});
      if(prop!==null&&late>=2&&prop>=rules.propTelat)alasan.push({k:'telat',t:`Terlambat ${late} dari ${known.length} pengumpulan`});
      if(l.hadir!==null&&l.hadir<rules.hadirMin)alasan.push({k:'hadir',t:`Hanya aktif ${l.aktif} dari ${V.totalMinggu} minggu (${fmt(l.hadir,0)}%)`});

      // Deteksi anomali Weekly Delta keaktifan LMS (> 40% anjlok dari minggu sebelumnya)
      const lastW=weeks.at(-1)?.klik??null;
      const prevW=weeks.at(-2)?.klik??null;
      const deltaLmsPct=(prevW!==null&&prevW>0&&lastW!==null)?((lastW-prevW)/prevW)*100:null;
      if(deltaLmsPct!==null&&deltaLmsPct<=-40){
        alasan.push({k:'anomali',t:`Penurunan keaktifan LMS mendadak (${fmt(deltaLmsPct,0)}% dari minggu sebelumnya)`});
      }

      const level=alasan.length>=2?'Kritis':alasan.length?'Waspada':'Aman';
      return {nim,items,weeks,rata,delta,deltaLmsPct,prop,late,hadir:l.hadir,aktif:l.aktif,lms:l.rata,berbobot:weighted(items),label:items.find(r=>r.label)?.label??null,alasan,level};
    });
  }
  const RANK={Kritis:0,Waspada:1,Aman:2};
  const prioritas=st=>[...st].sort((a,b)=>RANK[a.level]-RANK[b.level]||b.alasan.length-a.alasan.length||(a.rata??999)-(b.rata??999)||a.nim.localeCompare(b.nim));
  function rekomendasi(s){const has=k=>s.alasan.some(a=>a.k===k),o=[];
    if(has('rata'))o.push('Jadwalkan sesi remedial dan bahas materi pada asesmen bernilai rendah.');
    if(has('turun'))o.push('Tinjau kesulitan pada tugas utama terakhir dan beri umpan balik.');
    if(has('telat'))o.push('Kirim pengingat tenggat dan susun jadwal pengerjaan bertahap.');
    if(has('hadir'))o.push('Hubungi mahasiswa untuk menanyakan kendala akses LMS dan sepakati jadwal belajar mingguan.');
    if(has('anomali'))o.push('Cek kondisi mahasiswa: aktivitas LMS anjlok tajam minggu terakhir meskipun nilai mungkin masih aman.');
    return o.length?o:['Pemantauan rutin dan pertahankan pola belajar.'];}

  function pearson(p){
    if(p.length<2)return {r:null,n:p.length};
    const mx=mean(p.map(q=>q[0])),my=mean(p.map(q=>q[1]));let xy=0,xx=0,yy=0;
    for(const [x,y] of p){xy+=(x-mx)*(y-my);xx+=(x-mx)**2;yy+=(y-my)**2;}
    if(!xx||!yy)return {r:null,n:p.length};
    return {r:xy/Math.sqrt(xx*yy),n:p.length,slope:xy/xx,intercept:my-xy/xx*mx};
  }
  function solve(A,b){const n=b.length,M=A.map((r,i)=>[...r,b[i]]);
    for(let c=0;c<n;c++){let p=c;for(let r=c+1;r<n;r++)if(Math.abs(M[r][c])>Math.abs(M[p][c]))p=r;[M[c],M[p]]=[M[p],M[c]];
      if(Math.abs(M[c][c])<1e-12)return null;
      for(let r=0;r<n;r++)if(r!==c){const f=M[r][c]/M[c][c];for(let k=c;k<=n;k++)M[r][k]-=f*M[c][k];}}
    return M.map((r,i)=>r[n]/r[i]);}
  const VARS={rata:'Rata-rata nilai',hadir:'Minggu aktif (%)',lms:'Rata keaktifan LMS',prop:'Proporsi terlambat'};
  const korelasi=(st,x,y)=>{const p=st.filter(s=>s[x]!==null&&s[y]!==null).map(s=>[s[x],s[y]]);return {...pearson(p),pairs:p};};
  /* Regresi linear berganda: nilai rata-rata ~ minggu aktif + LMS + proporsi terlambat */
  function regresi(st){
    const d=st.filter(s=>[s.rata,s.hadir,s.lms,s.prop].every(v=>v!==null)),X=d.map(s=>[1,s.hadir,s.lms,s.prop]),y=d.map(s=>s.rata);
    if(d.length<5)return {ok:false};
    const A=[0,1,2,3].map(i=>[0,1,2,3].map(j=>X.reduce((t,x)=>t+x[i]*x[j],0))),b=[0,1,2,3].map(i=>X.reduce((t,x,k)=>t+x[i]*y[k],0));
    const w=solve(A,b);if(!w)return {ok:false};
    const my=mean(y),res=X.reduce((t,x,k)=>t+(y[k]-x.reduce((s,v,j)=>s+v*w[j],0))**2,0),tot=y.reduce((t,v)=>t+(v-my)**2,0);
    return {ok:true,n:d.length,w,r2:tot>0?1-res/tot:null};
  }
  function analyse(V,st){
    const scores=V.rows.filter(r=>r.score!==null).map(r=>r.score),pick=k=>st.map(s=>s[k]).filter(v=>v!==null);
    const trend=Array.from({length:V.totalMinggu},(_,i)=>{const at=V.weeks.filter(w=>w.minggu===i+1&&w.klik>0);return {minggu:i+1,aktif:at.length,persen:st.length?at.length/st.length*100:null,klik:mean(at.map(w=>w.klik))};});
    const urut=components(V.rows).map(c=>{const a=V.rows.filter(r=>r.urutan===c.urutan&&r.score!==null);return {urutan:c.urutan,bobot:c.bobot,n:a.length,rata:mean(a.map(r=>r.score)),telat:V.rows.filter(r=>r.urutan===c.urutan&&r.status==='Terlambat').length};});
    return {nilai:describe(scores),hadir:describe(pick('hadir')),lms:describe(pick('lms')),
      bins:Array.from({length:10},(_,i)=>scores.filter(v=>Math.min(9,Math.floor(v/10))===i).length),
      label:{Aman:st.filter(s=>s.label==='Aman').length,Berisiko:st.filter(s=>s.label==='Berisiko').length},trend,urut,regresi:regresi(st)};
  }

  /* ----- Klasifikasi status_risiko: regresi logistik (L2, lambda=1) ----- */
  const FEATURES=['minggu_aktif_pct','rata_klik','rata_nilai','jumlah_dikumpulkan','proporsi_terlambat'];
  function features(V,minggu){
    const hari=minggu*7,byW=group(V.weeks);
    return [...group(V.rows)].map(([nim,list])=>{
      const l=lms((byW.get(nim)||[]).filter(w=>w.minggu<=minggu),minggu);
      const a=list.filter(r=>r.deadline!==null&&r.deadline<=hari&&(r.submit===null||r.submit<=hari)),k=a.filter(r=>r.status);
      return {nim,label:list.find(r=>r.label)?.label,x:[l.hadir??0,l.rata??0,mean(a.filter(r=>r.score!==null).map(r=>r.score)),a.length,k.length?k.filter(r=>r.status==='Terlambat').length/k.length:0]};});
  }
  function hashId(s){let h=2166136261;for(const ch of String(s)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619)>>>0;}return h;}
  const sig=z=>1/(1+Math.exp(-z));
  function fit(X,y){
    const d=X[0].length+1;let w=Array(d).fill(0);
    const loss=w=>X.reduce((s,x,i)=>{const z=x.reduce((a,v,j)=>a+v*w[j+1],w[0]);return s+Math.max(z,0)-z*y[i]+Math.log1p(Math.exp(-Math.abs(z)));},0)+w.slice(1).reduce((s,v)=>s+v*v,0)/2;
    for(let it=0;it<100;it++){
      const g=Array(d).fill(0),H=Array.from({length:d},()=>Array(d).fill(0));
      X.forEach((x,i)=>{const v=[1,...x],p=sig(v.reduce((a,q,j)=>a+q*w[j],0));
        for(let a=0;a<d;a++){g[a]+=(p-y[i])*v[a];for(let b=0;b<d;b++)H[a][b]+=p*(1-p)*v[a]*v[b];}});
      for(let a=1;a<d;a++){g[a]+=w[a];H[a][a]+=1;}H[0][0]+=1e-8;
      const step=solve(H,g);if(!step)break;let t=1,nw;const L=loss(w);
      do{nw=w.map((v,j)=>v-t*step[j]);t/=2;}while(loss(nw)>L+1e-12&&t>1e-8);
      const move=Math.max(...nw.map((v,j)=>Math.abs(v-w[j])));w=nw;if(move<1e-10)break;}
    return w;
  }
  function model(V,minggu){
    const all=features(V,minggu),lab=all.filter(s=>s.label),train=[],test=[];
    for(const cls of [0,1]){const g=lab.filter(s=>(s.label==='Berisiko'?1:0)===cls).sort((a,b)=>hashId(a.nim)-hashId(b.nim)||(a.nim<b.nim?-1:1));
      const nt=Math.round(g.length*0.2);g.forEach((s,i)=>(i<nt?test:train).push({...s,y:cls}));}
    const n=(a,c)=>a.filter(s=>s.y===c).length;
    if(n(train,0)<5||n(train,1)<5||!n(test,0)||!n(test,1))return {ok:false,alasan:'Data berlabel Aman/Berisiko belum cukup untuk melatih dan menguji model.'};
    const fill=mean(train.map(s=>s.x[2]).filter(v=>v!==null))??0,imp=x=>x.map((v,j)=>j===2&&v===null?fill:v);
    const mu=FEATURES.map((_,j)=>mean(train.map(s=>imp(s.x)[j]))),sg=FEATURES.map((_,j)=>Math.sqrt(mean(train.map(s=>(imp(s.x)[j]-mu[j])**2)))||1);
    const z=x=>imp(x).map((v,j)=>(v-mu[j])/sg[j]),w=fit(train.map(s=>z(s.x)),train.map(s=>s.y));
    const prob=x=>sig(z(x).reduce((a,v,j)=>a+v*w[j+1],w[0]));
    let tp=0,tn=0,fp=0,fn=0;for(const s of test){const p=prob(s.x)>=0.5;if(p&&s.y)tp++;else if(p)fp++;else if(s.y)fn++;else tn++;}
    const maj=n(train,1)>n(train,0)?1:0;
    return {ok:true,minggu,nTrain:train.length,nTest:test.length,testIds:test.map(s=>s.nim).sort(),w,cm:{tp,tn,fp,fn},accuracy:(tp+tn)/test.length,
      precision:tp+fp?tp/(tp+fp):null,recall:tp+fn?tp/(tp+fn):null,f1:2*tp+fp+fn?2*tp/(2*tp+fp+fn):null,baseline:n(test,maj)/test.length,
      prob:Object.fromEntries(all.map(s=>[s.nim,prob(s.x)]))};
  }
  function fmt(x,d=2){return x===null||x===undefined||Number.isNaN(x)?'tidak tersedia':Number(x).toLocaleString('id-ID',{maximumFractionDigits:d});}
  function toCSV(data,cols){const q=v=>{let s=String(v??'');if(/^[=+@\t\r]/.test(s)||/^-(?!\d)/.test(s))s="'"+s;return /[",\n;]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};
    return [cols.join(','),...data.map(r=>cols.map(c=>q(r[c])).join(','))].join('\n');}
  return {COLS,VARS,FEATURES,DEFAULT_RULES,parseCSV,num,checkAsesmen,checkMingguan,validate,students,prioritas,rekomendasi,analyse,pearson,korelasi,model,weighted,components,lms,toCSV,fmt};
})();
if(typeof module!=='undefined')module.exports=Core;
/* ========== Aktifkan Tooltip Interaktif untuk Semua Grafik SVG ========== */
(() => {
  const tip = document.createElement('div');
  tip.className = 'svg-tip';
  document.body.appendChild(tip);

  function showTip(e) {
    const el = e.target.closest('svg rect, svg circle');
    if (!el) return;
    const t = el.querySelector('title');
    if (!t) return;

    // Pindahkan teks <title> ke data-tip agar tooltip bawaan browser tidak ikut muncul
    if (!el.dataset.tip) {
      el.dataset.tip = t.textContent;
      t.remove();
    }
    tip.textContent = el.dataset.tip;
    tip.style.left = (e.clientX) + 'px';
    tip.style.top = (e.clientY - 10) + 'px';
    tip.classList.add('show');
  }

  function hideTip() {
    tip.classList.remove('show');
  }

  document.addEventListener('pointerover', showTip);
  document.addEventListener('pointermove', (e) => {
    if (tip.classList.contains('show')) {
      tip.style.left = (e.clientX) + 'px';
      tip.style.top = (e.clientY - 10) + 'px';
    }
  });
  document.addEventListener('pointerout', (e) => {
    if (e.target.closest('svg rect, svg circle')) hideTip();
  });
  // Support layar sentuh (HP/tablet)
  document.addEventListener('touchstart', (e) => {
    const touch = e.touches[0];
    if (touch) showTip({ target: e.target, clientX: touch.clientX, clientY: touch.clientY });
  }, { passive: true });
})();