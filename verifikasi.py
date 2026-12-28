"""Pembanding independen hasil Sivika.
Pakai : python verifikasi.py asesmen.csv mingguan.csv sivika_hasil.json
Butuh : pip install pandas numpy scikit-learn"""
import sys, json
import numpy as np, pandas as pd
from sklearn.linear_model import LogisticRegression

a = pd.read_csv(sys.argv[1]).drop_duplicates(["NIM", "urutan_penilaian"])
w = pd.read_csv(sys.argv[2]).drop_duplicates(["NIM", "minggu_ke"])
H = json.load(open(sys.argv[3], encoding="utf-8"))
a["NIM"], w["NIM"] = a.NIM.astype(str), w.NIM.astype(str)
w = w[w.keaktifan_lms >= 0]
a.loc[~a.score.between(0, 100), "score"] = np.nan
a.loc[a.date_submitted == -1, "date_submitted"] = np.nan
a["telat"] = np.where(a.date_submitted.notna(), (a.date_submitted > a.deadline_hari).astype(float), np.nan)
total = int(w.minggu_ke.max())
aktif = w[w.keaktifan_lms > 0]

s = pd.DataFrame({"rata": a.groupby("NIM").score.mean(), "prop": a.groupby("NIM").telat.mean()})
s["hadir"] = (aktif.groupby("NIM").size() / total * 100).reindex(s.index).fillna(0)
s["lms"] = aktif.groupby("NIM").keaktifan_lms.mean().reindex(s.index)
x = a.dropna(subset=["score"])
s["berbobot"] = (x.score * x.Bobot).groupby(x.NIM).sum() / x.groupby("NIM").Bobot.sum().replace(0, np.nan)
s["label"] = a.groupby("NIM").status_risiko.first()

gagal = 0
def cek(nama, sim, py, tol=1e-6):
    global gagal
    kosong = py is None or pd.isna(py)
    ok = (sim is None and kosong) if (sim is None or kosong) else abs(float(sim) - float(py)) < tol
    gagal += not ok
    print(f"{'COCOK' if ok else 'BEDA ':5}  {nama:36} SIM={sim}  Python={py}")

v = a.score.dropna()
for k, val in [("n", len(v)), ("rata", v.mean()), ("median", v.median()), ("min", v.min()), ("max", v.max()), ("sd", v.std())]:
    cek("score " + k, H["nilai"][k], val)
for k in ["Aman", "Berisiko"]:
    cek("status_risiko " + k, H["label"][k], int((s.label == k).sum()))
for k in ["rata", "berbobot", "hadir", "lms", "prop"]:
    beda = 0
    for nim, row in s.iterrows():
        p, m = row[k], H["mahasiswa"][nim][k]
        beda += not ((m is None and pd.isna(p)) or (m is not None and abs(m - p) < 1e-6))
    cek(f"{k}: jumlah mahasiswa berbeda", 0, beda)
for k in ["hadir", "lms", "prop"]:
    d = s[[k, "rata"]].dropna()
    cek(f"korelasi {k} vs rata", H["korelasi"][k], d[k].corr(d.rata))
for t in H["tren"]:
    g = aktif[aktif.minggu_ke == t["minggu"]]
    cek(f"tren minggu {t['minggu']:>2} (rata klik)", t["klik"], g.keaktifan_lms.mean())
R = H["regresi"]
if R["ok"]:
    d = s.dropna(subset=["rata", "hadir", "lms", "prop"])
    X = np.c_[np.ones(len(d)), d[["hadir", "lms", "prop"]]]
    coef = np.linalg.lstsq(X, d.rata, rcond=None)[0]
    for i, nama in enumerate(["intersep", "minggu aktif", "keaktifan LMS", "prop terlambat"]):
        cek("regresi " + nama, R["w"][i], coef[i])
    cek("regresi R2", R["r2"], 1 - ((d.rata - X @ coef) ** 2).sum() / ((d.rata - d.rata.mean()) ** 2).sum())

M = H["model"]
if M:
    mg, hari = H["minggu"], H["minggu"] * 7
    def fitur(nim):
        g = a[a.NIM == nim]
        g = g[(g.deadline_hari <= hari) & (g.date_submitted.isna() | (g.date_submitted <= hari))]
        l = aktif[(aktif.NIM == nim) & (aktif.minggu_ke <= mg)]
        return [len(l) / mg * 100, l.keaktifan_lms.mean() if len(l) else 0, g.score.mean(), len(g),
                g.telat.mean() if g.telat.notna().any() else 0]
    F = {n: fitur(n) for n in s.index}
    uji = set(M["testIds"])
    latih = [n for n in s.index if n not in uji]
    Xtr, Xte = np.array([F[n] for n in latih], float), np.array([F[n] for n in M["testIds"]], float)
    isi = np.nanmean(Xtr[:, 2])
    for X in (Xtr, Xte):
        X[np.isnan(X[:, 2]), 2] = isi
    ytr = (s.label[latih] == "Berisiko").astype(int)
    yte = (s.label[M["testIds"]] == "Berisiko").astype(int).to_numpy()
    mu, sd = Xtr.mean(0), Xtr.std(0)
    sd[sd == 0] = 1
    lr = LogisticRegression(C=1.0, tol=1e-10, max_iter=10000).fit((Xtr - mu) / sd, ytr)
    pred = lr.predict((Xte - mu) / sd)
    koef = np.r_[lr.intercept_, lr.coef_[0]]
    cek("koefisien logistik (selisih maks)", 0, np.abs(koef - M["w"]).max(), 1e-3)
    for k, val in {"tp": (pred & yte).sum(), "tn": ((1 - pred) & (1 - yte)).sum(),
                   "fp": (pred & (1 - yte)).sum(), "fn": ((1 - pred) & yte).sum()}.items():
        cek("confusion " + k, M["cm"][k], int(val))
    cek("accuracy", M["accuracy"], (pred == yte).mean())

print("\nSEMUA COCOK" if not gagal else f"\n{gagal} perbandingan BEDA")
sys.exit(1 if gagal else 0)
