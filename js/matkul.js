// === PEMISAH DATA OTOMATIS PER MATA KULIAH & DOSEN ===
(function () {
  const origGet = localStorage.getItem.bind(localStorage);
  const origSet = localStorage.setItem.bind(localStorage);
  const origRem = localStorage.removeItem.bind(localStorage);

  const dosen = (sessionStorage.getItem('sivika_dosen') || 'pengajar').trim();
  const dosenLower = dosen.toLowerCase();

  let classes = [];
  try {
    classes = JSON.parse(origGet('sivika_classes') || '[]');
  } catch {
    classes = [];
  }

  // Ambil hanya kelas milik dosen yang SEDANG LOGIN
  const mine = classes.filter(c => (c.dosen || '').toLowerCase() === dosenLower);

  let activeId = sessionStorage.getItem('sivika_active_class');
  const isMine = mine.some(c => c.id === activeId);

  if (!isMine) {
    if (mine.length > 0) {
      activeId = mine[0].id;
    } else {
      activeId = 'default__' + dosenLower.replace(/[^a-z0-9]+/g, '_');
    }
    sessionStorage.setItem('sivika_active_class', activeId);
  }

  const PREFIX = 'sivika_cls__' + activeId + '__';
  const GLOBAL_KEYS = ['sivika_classes'];

  localStorage.getItem = function (key) {
    if (GLOBAL_KEYS.includes(key) || key.startsWith('sivika_cls__')) return origGet(key);
    return origGet(PREFIX + key);
  };

  localStorage.setItem = function (key, val) {
    if (GLOBAL_KEYS.includes(key) || key.startsWith('sivika_cls__')) return origSet(key, val);
    return origSet(PREFIX + key, val);
  };

  localStorage.removeItem = function (key) {
    if (GLOBAL_KEYS.includes(key) || key.startsWith('sivika_cls__')) return origRem(key);
    return origRem(PREFIX + key);
  };
})();

(function () {
  const KEY_CLASSES = 'sivika_classes';
  const dosen = sessionStorage.getItem('sivika_dosen') || 'Pengajar';

  function getClasses() {
    try {
      return JSON.parse(localStorage.getItem(KEY_CLASSES) || '[]');
    } catch {
      return [];
    }
  }

  function saveClasses(list) {
    localStorage.setItem(KEY_CLASSES, JSON.stringify(list));
  }

  function getDosenClasses() {
    return getClasses().filter(c => (c.dosen || '').toLowerCase() === dosen.toLowerCase());
  }

  function getActiveId() {
    let id = sessionStorage.getItem('sivika_active_class');
    const mine = getDosenClasses();
    if (!mine.some(c => c.id === id) && mine.length) {
      id = mine[0].id;
      sessionStorage.setItem('sivika_active_class', id);
    }
    return id;
  }

  // Modal Konfirmasi Modern (Reusable untuk Hapus Baris, Kosongkan Data, & Hapus Matkul)
  function openConfirmModal({ title, message, confirmText, onConfirm }) {
    if (document.getElementById('sivikaConfirmBackdrop')) return;

    const backdrop = document.createElement('div');
    backdrop.id = 'sivikaConfirmBackdrop';
    backdrop.style.cssText = `
      position: fixed; inset: 0; z-index: 9999;
      background: rgba(15, 23, 42, 0.55);
      backdrop-filter: blur(6px);
      display: flex; align-items: center; justify-content: center;
      padding: 16px; opacity: 0; transition: opacity 0.2s ease;
    `;

    backdrop.innerHTML = `
      <div id="sivikaConfirmCard" style="
        width: 100%; max-width: 390px;
        background: #ffffff; color: #0f172a;
        border-radius: 20px; padding: 24px;
        box-shadow: 0 24px 50px rgba(15, 23, 42, 0.28);
        border: 1px solid rgba(148, 163, 184, 0.25);
        transform: scale(0.95) translateY(8px);
        transition: transform 0.2s ease;
        font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
        text-align: center;
      ">
        <div style="width:48px; height:48px; margin:0 auto 14px; border-radius:14px; background:#fef2f2; color:#dc2626; display:flex; align-items:center; justify-content:center; font-size:22px; font-weight:800;">!</div>
        <h3 style="margin:0 0 8px; font-size:18px; font-weight:800; color:#0f172a;">${title}</h3>
        <p style="margin:0 0 20px; font-size:13px; line-height:1.5; color:#64748b;">${message}</p>
        <div style="display:flex; gap:10px; justify-content:center;">
          <button id="sivikaConfirmCancel" type="button" style="
            flex:1; height:40px; border-radius:10px;
            border:1px solid #cbd5e1; background:#ffffff; color:#475569;
            font-size:13px; font-weight:600; cursor:pointer;
          ">Batal</button>
          <button id="sivikaConfirmYes" type="button" style="
            flex:1; height:40px; border-radius:10px; border:none;
            background:linear-gradient(135deg, #ef4444, #dc2626); color:#ffffff;
            font-size:13px; font-weight:700; cursor:pointer;
            box-shadow:0 6px 16px rgba(220, 38, 38, 0.25);
          ">${confirmText}</button>
        </div>
      </div>
    `;

    document.body.appendChild(backdrop);
    requestAnimationFrame(() => {
      backdrop.style.opacity = '1';
      document.getElementById('sivikaConfirmCard').style.transform = 'scale(1) translateY(0)';
    });

    function close() {
      backdrop.style.opacity = '0';
      document.getElementById('sivikaConfirmCard').style.transform = 'scale(0.95) translateY(8px)';
      setTimeout(() => backdrop.remove(), 200);
      document.removeEventListener('keydown', onKey);
    }

    function onKey(e) {
      if (e.key === 'Escape') close();
    }
    document.addEventListener('keydown', onKey);

    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
    document.getElementById('sivikaConfirmCancel').addEventListener('click', close);
    document.getElementById('sivikaConfirmYes').addEventListener('click', () => {
      close();
      const origConfirm = window.confirm;
      window.confirm = () => true;
      onConfirm();
      setTimeout(() => { window.confirm = origConfirm; }, 80);
    });
  }

  // Intercept klik tombol "Hapus" dan "Kosongkan Data" agar memakai modal modern
  let bypassConfirm = false;
  document.addEventListener('click', (e) => {
    if (bypassConfirm) return;
    const btn = e.target.closest('button');
    if (!btn || btn.id === 'mkDelBtn') return;

    const text = btn.textContent.trim().toLowerCase();
    if (text === 'hapus') {
      e.preventDefault();
      e.stopImmediatePropagation();
      openConfirmModal({
        title: 'Hapus Baris Ini?',
        message: 'Data asesmen yang dihapus tidak dapat dikembalikan. Pastikan Anda yakin ingin menghapusnya.',
        confirmText: 'Ya, Hapus',
        onConfirm: () => {
          bypassConfirm = true;
          btn.click();
          bypassConfirm = false;
        }
      });
    } else if (text.includes('kosongkan data')) {
      e.preventDefault();
      e.stopImmediatePropagation();
      openConfirmModal({
        title: 'Kosongkan Semua Data?',
        message: 'Seluruh data asesmen dan LMS mingguan pada mata kuliah ini akan dihapus untuk mulai dari nol.',
        confirmText: 'Ya, Kosongkan',
        onConfirm: () => {
          bypassConfirm = true;
          btn.click();
          bypassConfirm = false;
        }
      });
    }
  }, true);

  // Modal Popup Modern untuk Tambah Mata Kuliah
  function openTambahMatkulModal() {
    if (document.getElementById('mkModalBackdrop')) return;

    const backdrop = document.createElement('div');
    backdrop.id = 'mkModalBackdrop';
    backdrop.style.cssText = `
      position: fixed; inset: 0; z-index: 9999;
      background: rgba(15, 23, 42, 0.55);
      backdrop-filter: blur(6px);
      display: flex; align-items: center; justify-content: center;
      padding: 16px; opacity: 0; transition: opacity 0.2s ease;
    `;

    backdrop.innerHTML = `
      <div id="mkModalCard" style="
        width: 100%; max-width: 420px;
        background: #ffffff; color: #0f172a;
        border-radius: 20px; padding: 24px;
        box-shadow: 0 24px 50px rgba(15, 23, 42, 0.28);
        border: 1px solid rgba(148, 163, 184, 0.25);
        transform: scale(0.95) translateY(8px);
        transition: transform 0.2s ease;
        font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
      ">
        <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:12px; margin-bottom:14px;">
          <div>
            <div style="font-size:11px; font-weight:700; letter-spacing:0.06em; text-transform:uppercase; color:#2563eb; margin-bottom:4px;">Manajemen Kelas</div>
            <h3 style="margin:0; font-size:18px; font-weight:800; color:#0f172a;">Tambah Mata Kuliah</h3>
          </div>
          <button id="mkModalClose" type="button" style="
            width:32px; height:32px; border-radius:10px; border:none;
            background:#f1f5f9; color:#475569; font-size:18px; line-height:1;
            cursor:pointer; display:flex; align-items:center; justify-content:center;
          ">×</button>
        </div>

        <p style="margin:0 0 14px; font-size:13px; line-height:1.5; color:#64748b;">
          Masukkan nama mata kuliah yang Anda ajar. Setiap kelas memiliki data dan pemantauan terpisah.
        </p>

        <form id="mkModalForm">
          <label style="display:block; font-size:12px; font-weight:700; color:#334155; margin-bottom:6px;">Nama Mata Kuliah</label>
          <input id="mkModalInput" type="text" placeholder="Contoh: Algoritma & Pemrograman" autocomplete="off" style="
            width:100%; box-sizing:border-box; height:44px; padding:0 14px;
            border-radius:12px; border:1.5px solid #cbd5e1; background:#f8fafc;
            font-size:13.5px; color:#0f172a; outline:none; transition:all 0.15s ease;
          ">
          <div id="mkModalErr" style="min-height:18px; margin-top:6px; font-size:12px; color:#dc2626;"></div>

          <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:12px;">
            <button id="mkModalCancel" type="button" style="
              height:40px; padding:0 16px; border-radius:10px;
              border:1px solid #cbd5e1; background:#ffffff; color:#475569;
              font-size:13px; font-weight:600; cursor:pointer;
            ">Batal</button>
            <button type="submit" style="
              height:40px; padding:0 18px; border-radius:10px; border:none;
              background:linear-gradient(135deg, #2563eb, #1d4ed8); color:#ffffff;
              font-size:13px; font-weight:700; cursor:pointer;
              box-shadow:0 6px 16px rgba(37, 99, 235, 0.25);
            ">Simpan Kelas</button>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(backdrop);

    requestAnimationFrame(() => {
      backdrop.style.opacity = '1';
      document.getElementById('mkModalCard').style.transform = 'scale(1) translateY(0)';
    });

    const input = document.getElementById('mkModalInput');
    const err = document.getElementById('mkModalErr');
    setTimeout(() => input.focus(), 50);

    input.addEventListener('focus', () => {
      input.style.borderColor = '#2563eb';
      input.style.background = '#ffffff';
      input.style.boxShadow = '0 0 0 3px rgba(37, 99, 235, 0.14)';
    });
    input.addEventListener('blur', () => {
      input.style.borderColor = '#cbd5e1';
      input.style.background = '#f8fafc';
      input.style.boxShadow = 'none';
    });

    function closeModal() {
      backdrop.style.opacity = '0';
      document.getElementById('mkModalCard').style.transform = 'scale(0.95) translateY(8px)';
      setTimeout(() => backdrop.remove(), 200);
      document.removeEventListener('keydown', onKey);
    }

    function onKey(e) {
      if (e.key === 'Escape') closeModal();
    }
    document.addEventListener('keydown', onKey);

    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) closeModal(); });
    document.getElementById('mkModalClose').addEventListener('click', closeModal);
    document.getElementById('mkModalCancel').addEventListener('click', closeModal);

    document.getElementById('mkModalForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const mk = input.value.trim();
      if (!mk) {
        err.textContent = 'Nama mata kuliah wajib diisi.';
        input.focus();
        return;
      }

      const id = (mk + '__' + dosen).toLowerCase().replace(/[^a-z0-9]+/g, '_');
      const all = getClasses();
      if (!all.some(c => c.id === id)) {
        all.push({ id, matkul: mk, dosen });
        saveClasses(all);
      }
      sessionStorage.setItem('sivika_active_class', id);
      closeModal();
      setTimeout(() => location.reload(), 180);
    });
  }

  // Hapus Mata Kuliah yang sedang aktif beserta seluruh data localStorage kelas tersebut
  function hapusMatkulAktif() {
    const activeId = getActiveId();
    const mine = getDosenClasses();
    const target = mine.find(c => c.id === activeId);
    if (!target) return;

    openConfirmModal({
      title: 'Hapus Mata Kuliah?',
      message: `Kelas <b>${target.matkul}</b> beserta seluruh data asesmen & LMS di dalamnya akan dihapus permanen.`,
      confirmText: 'Ya, Hapus Kelas',
      onConfirm: () => {
        // 1. Hapus dari daftar sivika_classes
        const remaining = getClasses().filter(c => c.id !== target.id);
        saveClasses(remaining);

        // 2. Bersihkan semua key data milik kelas tersebut di localStorage
        const prefix = 'sivika_cls__' + target.id + '__';
        const keysToRemove = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith(prefix)) keysToRemove.push(k);
        }
        keysToRemove.forEach(k => localStorage.removeItem(k));

        // 3. Pindah ke kelas lain milik dosen ini (jika ada)
        const nextMine = getDosenClasses();
        if (nextMine.length) {
          sessionStorage.setItem('sivika_active_class', nextMine[0].id);
        } else {
          sessionStorage.removeItem('sivika_active_class');
        }
        location.reload();
      }
    });
  }

  function renderWidget() {
    const aside = document.querySelector('.shell aside') || document.querySelector('aside');
    if (!aside) return;

    const whoB = aside.querySelector('.who b');
    if (whoB && whoB.textContent !== dosen) {
      whoB.textContent = dosen;
    }

    if (document.getElementById('mkWidget')) return;

    const box = document.createElement('div');
    box.id = 'mkWidget';
    const brand = aside.querySelector('.brand');
    if (brand) {
      brand.insertAdjacentElement('afterend', box);
    } else {
      aside.prepend(box);
    }

    const mine = getDosenClasses();
    const activeId = getActiveId();
    const options = mine.length
      ? mine.map(c => `<option value="${c.id}" ${c.id === activeId ? 'selected' : ''}>${c.matkul}</option>`).join('')
      : `<option value="">Belum ada matkul</option>`;

    box.innerHTML = `
      <div style="margin:12px 0 16px; padding:10px; background:rgba(255,255,255,0.06); border:1px solid rgba(255,255,255,0.1); border-radius:12px;">
        <div style="font-size:10px; text-transform:uppercase; letter-spacing:0.06em; color:#94a3b8; margin-bottom:6px; font-weight:700;">Mata Kuliah Aktif</div>
        <select id="mkSelect" style="width:100%; padding:7px 9px; border-radius:8px; border:1px solid rgba(255,255,255,0.18); background:#0f172a; color:#f8fafc; font-size:12.5px; margin-bottom:8px; outline:none;">
          ${options}
        </select>
        <div style="display:flex; gap:6px;">
          <button id="mkAddBtn" type="button" style="flex:1; padding:6px 8px; border-radius:8px; border:1px dashed #38bdf8; background:rgba(56,189,248,0.1); color:#7dd3fc; font-size:11.5px; font-weight:600; cursor:pointer;">
            + Tambah
          </button>
          ${mine.length ? `
          <button id="mkDelBtn" type="button" title="Hapus mata kuliah aktif" style="padding:6px 10px; border-radius:8px; border:1px solid rgba(248,113,113,0.4); background:rgba(239,68,68,0.12); color:#fca5a5; font-size:11.5px; font-weight:600; cursor:pointer;">
            Hapus
          </button>` : ''}
        </div>
      </div>
    `;

    document.getElementById('mkSelect').addEventListener('change', (e) => {
      if (e.target.value) {
        sessionStorage.setItem('sivika_active_class', e.target.value);
        location.reload();
      }
    });

    document.getElementById('mkAddBtn').addEventListener('click', openTambahMatkulModal);
    const delBtn = document.getElementById('mkDelBtn');
    if (delBtn) delBtn.addEventListener('click', hapusMatkulAktif);
  }

  function enhanceAsesmenForm() {
    const labels = document.querySelectorAll('label');
    labels.forEach((lbl) => {
      const text = lbl.textContent.trim().toLowerCase();

      let input = null;
      if (lbl.htmlFor) {
        input = document.getElementById(lbl.htmlFor);
      }
      if (!input && lbl.nextElementSibling && (lbl.nextElementSibling.tagName === 'INPUT' || lbl.nextElementSibling.tagName === 'SELECT')) {
        input = lbl.nextElementSibling;
      }
      if (!input) {
        const inside = lbl.querySelector('input, select');
        if (inside) input = inside;
      }

      if (!input || input.dataset.sivikaEnhanced) return;

      if (text === 'nim' || text.startsWith('nim ')) {
        input.type = 'text';
        input.dataset.sivikaEnhanced = '1';
      } else if (text.includes('urutan asesmen')) {
        input.type = 'number';
        input.step = '1';
        input.min = '1';
        input.dataset.sivikaEnhanced = '1';
      } else if (text.includes('bobot')) {
        input.type = 'number';
        input.step = '1';
        input.min = '0';
        input.max = '100';
        input.dataset.sivikaEnhanced = '1';
      } else if (text.includes('deadline')) {
        input.type = 'number';
        input.step = '1';
        input.min = '0';
        input.dataset.sivikaEnhanced = '1';
      } else if (text.includes('dikumpulkan')) {
        input.type = 'number';
        input.step = '1';
        input.min = '-1';
        input.dataset.sivikaEnhanced = '1';
      } else if (text.includes('score')) {
        input.type = 'number';
        input.step = '1';
        input.min = '0';
        input.max = '100';
        input.dataset.sivikaEnhanced = '1';
      } else if (text.includes('status risiko') && input.tagName === 'INPUT') {
        const select = document.createElement('select');
        select.id = input.id;
        select.name = input.name;
        select.className = input.className;
        select.style.cssText = input.style.cssText;
        select.style.width = '100%';
        select.style.height = input.offsetHeight ? input.offsetHeight + 'px' : '40px';
        select.style.padding = '0 10px';
        select.style.borderRadius = '8px';
        select.style.border = '1px solid #cbd5e1';
        select.style.background = '#ffffff';
        select.style.color = '#0f172a';
        select.style.cursor = 'pointer';
        select.dataset.sivikaEnhanced = '1';

        const currentVal = input.value.trim();
        select.innerHTML = `
          <option value="Aman" ${currentVal === 'Aman' ? 'selected' : ''}>Aman</option>
          <option value="Berisiko" ${currentVal === 'Berisiko' ? 'selected' : ''}>Berisiko</option>
        `;

        input.replaceWith(select);
      }
    });
  }

  // === FITUR TAMBAH KOMPONEN BOBOT MANUAL DI TAB "SKEMA BOBOT" ===
  function enhanceSkemaBobot() {
    const heading = Array.from(document.querySelectorAll('h2, h3, h4, div, p, span'))
      .find(el => el.children.length === 0 && el.textContent.trim().includes('Skema Bobot Penilaian Dinamis'));
    if (!heading) return;

    const card = heading.closest('div[class]') || heading.parentElement;
    if (!card || document.getElementById('sivikaManualBobotBox')) return;

    const STORAGE_KEY = 'sivika_manual_bobot';

    function loadBobot() {
      try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      } catch {
        return [];
      }
    }

    function saveBobot(list) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    }

    const box = document.createElement('div');
    box.id = 'sivikaManualBobotBox';
    box.style.cssText = `
      margin: 16px 0;
      padding: 18px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
    `;

    card.insertBefore(box, card.children[2] || null);

    function render() {
      const list = loadBobot();
      const total = list.reduce((sum, item) => sum + (Number(item.bobot) || 0), 0);
      const isPass = total === 100;

      const rowsHtml = list.length
        ? list.map((item, idx) => `
            <div style="display:flex; align-items:center; gap:10px; padding:8px 12px; background:#ffffff; border:1px solid #e2e8f0; border-radius:10px;">
              <input type="text" data-idx="${idx}" data-field="nama" value="${item.nama}" style="flex:1; height:36px; padding:0 10px; border:1px solid #cbd5e1; border-radius:8px; font-size:13px; color:#0f172a;">
              <div style="display:flex; align-items:center; gap:6px;">
                <input type="number" min="0" max="100" step="1" data-idx="${idx}" data-field="bobot" value="${item.bobot}" style="width:74px; height:36px; padding:0 8px; border:1px solid #cbd5e1; border-radius:8px; font-size:13px; text-align:center; color:#0f172a;">
                <span style="font-size:13px; font-weight:700; color:#475569;">%</span>
              </div>
              <button type="button" data-del="${idx}" style="height:34px; padding:0 10px; border:1px solid #fecaca; background:#fef2f2; color:#dc2626; border-radius:8px; font-size:12px; font-weight:600; cursor:pointer;">Hapus</button>
            </div>
          `).join('')
        : `<div style="padding:14px; text-align:center; font-size:13px; color:#64748b; background:#ffffff; border:1px dashed #cbd5e1; border-radius:10px;">
            Belum ada komponen bobot manual. Tambahkan satu per satu di bawah ini atau pakai tombol Preset.
          </div>`;

      box.innerHTML = `
        <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; margin-bottom:12px;">
          <div>
            <div style="font-size:13.5px; font-weight:800; color:#0f172a;">Atur Komponen Bobot Manual (Awal Semester)</div>
            <div style="font-size:12px; color:#64748b;">Tambahkan komponen penilaian satu per satu tanpa menunggu file CSV.</div>
          </div>
          <button type="button" id="mbPresetBtn" style="height:32px; padding:0 12px; border-radius:8px; border:1px solid #bfdbfe; background:#eff6ff; color:#1d4ed8; font-size:12px; font-weight:700; cursor:pointer;">
            + Isi Preset Standar (100%)
          </button>
        </div>

        <div style="display:flex; flex-direction:column; gap:8px; margin-bottom:12px;">
          ${rowsHtml}
        </div>

        <form id="mbAddForm" style="display:flex; flex-wrap:wrap; gap:8px; align-items:center; padding-top:10px; border-top:1px solid #e2e8f0;">
          <input id="mbNamaInput" type="text" placeholder="Nama komponen (mis. UTS, UAS, Tugas, UKA)" style="flex:1; min-width:180px; height:38px; padding:0 12px; border:1px solid #cbd5e1; border-radius:8px; font-size:13px; background:#ffffff; color:#0f172a;">
          <input id="mbBobotInput" type="number" min="1" max="100" step="1" placeholder="Bobot %" style="width:96px; height:38px; padding:0 10px; border:1px solid #cbd5e1; border-radius:8px; font-size:13px; background:#ffffff; color:#0f172a;">
          <button type="submit" style="height:38px; padding:0 16px; border:none; border-radius:8px; background:#1d4ed8; color:#ffffff; font-size:13px; font-weight:700; cursor:pointer;">
            + Tambah
          </button>
        </form>

        <div style="margin-top:12px; display:flex; align-items:center; justify-content:space-between; font-size:13px; font-weight:700;">
          <span style="color:${isPass ? '#059669' : '#dc2626'};">
            Total Bobot Manual: ${total}% ${isPass ? '✓ (Siap digunakan)' : '(Harus tepat 100%)'}
          </span>
        </div>
      `;

      box.querySelector('#mbAddForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const nama = box.querySelector('#mbNamaInput').value.trim();
        const bobot = Number(box.querySelector('#mbBobotInput').value);
        if (!nama || !bobot || bobot <= 0) return;

        const current = loadBobot();
        current.push({ nama, bobot });
        saveBobot(current);
        render();
      });

      box.querySelector('#mbPresetBtn').addEventListener('click', () => {
        saveBobot([
          { nama: 'Tugas', bobot: 20 },
          { nama: 'Kehadiran', bobot: 20 },
          { nama: 'UTS', bobot: 30 },
          { nama: 'UAS', bobot: 30 }
        ]);
        render();
      });

      box.querySelectorAll('input[data-idx]').forEach((inp) => {
        inp.addEventListener('change', (e) => {
          const idx = Number(e.target.dataset.idx);
          const field = e.target.dataset.field;
          const current = loadBobot();
          if (current[idx]) {
            current[idx][field] = field === 'bobot' ? Number(e.target.value) || 0 : e.target.value.trim();
            saveBobot(current);
            render();
          }
        });
      });

      box.querySelectorAll('button[data-del]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          const idx = Number(e.target.dataset.del);
          const current = loadBobot();
          current.splice(idx, 1);
          saveBobot(current);
          render();
        });
      });
    }

    render();
  }

  // === HAPUS MENU "PENGUJIAN PYTHON" DARI SIDEBAR PENGAJAR ===
  function removePengujianPythonMenu() {
    const aside = document.querySelector('.shell aside') || document.querySelector('aside');
    if (aside) {
      const items = aside.querySelectorAll('a, button, li');
      items.forEach((el) => {
        if (el.textContent.trim().toLowerCase() === 'pengujian python') {
          el.remove();
        }
      });
    }
  }

  const observer = new MutationObserver(() => {
    const aside = document.querySelector('.shell aside') || document.querySelector('aside');
    if (aside && (!document.getElementById('mkWidget') || (aside.querySelector('.who b') && aside.querySelector('.who b').textContent !== dosen))) {
      renderWidget();
    }
    enhanceAsesmenForm();
    enhanceSkemaBobot();
    removePengujianPythonMenu();
  });

  window.addEventListener('DOMContentLoaded', () => {
    renderWidget();
    enhanceAsesmenForm();
    enhanceSkemaBobot();
    removePengujianPythonMenu();
    observer.observe(document.body, { childList: true, subtree: true });
  });
})();