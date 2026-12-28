SIVIKA - Student Academic Performance & Early Warning System

CARA MENJALANKAN
1. Ekstrak ZIP ini.
2. Klik dua kali index.html (Chrome / Edge / Firefox).
Data asli sudah dimuat otomatis.

ISI FOLDER
index.html       halaman utama
css/style.css    tampilan
js/data.js       data bawaan (salinan isi folder data)
js/core.js       validasi dan analisis
js/app.js        dashboard pengajar, pelajar, pengujian
data/            dua file CSV asli
verifikasi.py    pembanding hasil dengan Python

PEMBANDING PYTHON
  pip install pandas numpy scikit-learn
  Di menu Pengujian, unduh data aktif dan hasil SIM, taruh di folder ini, lalu:
  python verifikasi.py asesmen_aktif.csv mingguan_aktif.csv sivika_hasil.json
