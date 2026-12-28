// === PEMISAH DATA OTOMATIS PER MATA KULIAH DI MODE PELAJAR ===
(function () {
  function getClasses() {
    try {
      return JSON.parse(localStorage.getItem('sivika_classes') || '[]');
    } catch {
      return [];
    }
  }

  const classes = getClasses();
  let activeId = sessionStorage.getItem('sivika_pelajar_class') || sessionStorage.getItem('sivika_active_class');

  if (!activeId && classes.length) {
    activeId = classes[classes.length - 1].id;
    sessionStorage.setItem('sivika_pelajar_class', activeId);
  }

  if (activeId) {
    const PREFIX = 'sivika_cls__' + activeId + '__';
    const GLOBAL_KEYS = ['sivika_classes'];

    const origGet = localStorage.getItem.bind(localStorage);
    const origSet = localStorage.setItem.bind(localStorage);
    const origRem = localStorage.removeItem.bind(localStorage);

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
  }
})();

(function () {
  function getClasses() {
    try {
      return JSON.parse(localStorage.getItem('sivika_classes') || '[]');
    } catch {
      return [];
    }
  }

  function renderInfoPelajar() {
    const classes = getClasses();
    if (!classes.length) return;

    const activeId = sessionStorage.getItem('sivika_pelajar_class') || sessionStorage.getItem('sivika_active_class') || classes[classes.length - 1].id;
    const info = classes.find(c => c.id === activeId) || classes[0];

    const aside = document.querySelector('.shell aside') || document.querySelector('aside');
    if (!aside) return;

    // 1. Dropdown Pilih Mata Kuliah & Dosen di sidebar kiri
    if (!document.getElementById('pelajarMkBox')) {
      const box = document.createElement('div');
      box.id = 'pelajarMkBox';

      const options = classes.map(c =>
        `<option value="${c.id}" ${c.id === info.id ? 'selected' : ''}>${c.matkul} — ${c.dosen}</option>`
      ).join('');

      box.innerHTML = `
        <div style="margin:12px 0 16px; padding:10px 12px; background:rgba(255,255,255,0.06); border:1px solid rgba(255,255,255,0.12); border-radius:12px;">
          <div style="font-size:10px; text-transform:uppercase; letter-spacing:0.06em; color:#94a3b8; font-weight:700; margin-bottom:6px;">Pilih Mata Kuliah</div>
          <select id="pelajarMkSelect" style="width:100%; padding:7px 9px; border-radius:8px; border:1px solid rgba(255,255,255,0.18); background:#0f172a; color:#f8fafc; font-size:12px; outline:none; cursor:pointer;">
            ${options}
          </select>
          <div style="font-size:11px; color:#5eead4; margin-top:6px;">Dosen: ${info.dosen}</div>
        </div>
      `;

      const brand = aside.querySelector('.brand');
      if (brand) {
        brand.insertAdjacentElement('afterend', box);
      } else {
        aside.prepend(box);
      }

      document.getElementById('pelajarMkSelect').addEventListener('change', (e) => {
        if (e.target.value) {
          sessionStorage.setItem('sivika_pelajar_class', e.target.value);
          location.reload();
        }
      });
    }

    // 2. Ganti tulisan "Data Terdaftar di Kelas" di pojok kiri bawah
    const who = aside.querySelector('.who');
    if (who && who.innerHTML.includes('Data Terdaftar di Kelas')) {
      who.innerHTML = who.innerHTML.replace('Data Terdaftar di Kelas', `${info.matkul} · ${info.dosen}`);
    }
  }

  // === SULAP KOTAK "PERINGATAN DINI DARI PENGAJAR" JADI BANNER MERAH ===
  function stylePeringatanDini() {
    const headings = Array.from(document.querySelectorAll('h1, h2, h3, h4, div, p, b, strong'))
      .filter(el => el.children.length === 0 && el.textContent.trim().toLowerCase().includes('peringatan dini dari pengajar'));

    headings.forEach((heading) => {
      const card = heading.closest('.card') || heading.parentElement;
      if (!card || card.dataset.sivikaAlertStyled) return;
      card.dataset.sivikaAlertStyled = '1';

      card.style.background = 'linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%)';
      card.style.border = '1.5px solid #fca5a5';
      card.style.borderLeft = '6px solid #dc2626';
      card.style.boxShadow = '0 10px 25px rgba(220, 38, 38, 0.12)';
      card.style.borderRadius = '14px';
      card.style.padding = '18px 20px';

      heading.style.color = '#991b1b';
      heading.style.fontWeight = '800';
      heading.style.display = 'flex';
      heading.style.alignItems = 'center';
      heading.style.gap = '8px';
      heading.innerHTML = `
        <span style="
          display:inline-flex; align-items:center; justify-content:center;
          width:24px; height:24px; border-radius:999px;
          background:#dc2626; color:#ffffff; font-size:14px; font-weight:900;
          flex-shrink:0;
        ">!</span>
        <span>${heading.textContent.trim()}</span>
      `;

      card.querySelectorAll('p, div, span').forEach((el) => {
        if (el === heading || heading.contains(el)) return;
        const txt = el.textContent.trim().toLowerCase();
        if (txt.includes('status:') || txt.includes('pengajar (')) {
          el.style.color = '#b91c1c';
          el.style.opacity = '0.9';
        } else if (el.children.length === 0 && el.textContent.trim().length > 0) {
          el.style.color = '#7f1d1d';
          el.style.fontWeight = '500';
        }
      });
    });
  }

  // Pantau terus DOM supaya tidak hilang saat pindah menu di halaman Pelajar
  const observer = new MutationObserver(() => {
    renderInfoPelajar();
    stylePeringatanDini();
  });

  window.addEventListener('DOMContentLoaded', () => {
    renderInfoPelajar();
    stylePeringatanDini();
    observer.observe(document.body, { childList: true, subtree: true });
  });
})();