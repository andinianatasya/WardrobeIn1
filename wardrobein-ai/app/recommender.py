"""Rekomendasi outfit: skor warna dari fungsi database evaluate_color_harmony (aturan_warna + tone pengguna),
ditambah kecocokan gaya (pakaian.id_style). Diadaptasi dari is_compatible/smart_filter_match/match_specific."""
import asyncio
import random
from itertools import product

from . import db
from .errors import ApiError

STYLE_NAMA = {1: "minimalist", 2: "casual", 3: "formal", 4: "streetwear"}   # sesuai isi tabel style
_AFINITAS = {
    ("formal", "formal"): 1.0, ("formal", "minimalist"): 0.8, ("formal", "casual"): 0.4, ("formal", "streetwear"): 0.0,
    ("minimalist", "minimalist"): 1.0, ("casual", "minimalist"): 0.8, ("minimalist", "streetwear"): 0.7,
    ("casual", "casual"): 1.0, ("casual", "streetwear"): 0.8, ("streetwear", "streetwear"): 1.0,
}
NETRAL = 0.6          # bila gaya salah satu pakaian belum diisi
BOBOT_WARNA = 0.75    # skor_total = 0.75*warna + 0.25*gaya


def afinitas(sa, sb) -> float:
    a, b = STYLE_NAMA.get(sa), STYLE_NAMA.get(sb)
    if not a or not b:
        return NETRAL
    return _AFINITAS.get((a, b), _AFINITAS.get((b, a), NETRAL))


def _normal(row: dict) -> dict:
    kat = row.get("kategori") or {}
    d = {k: row.get(k) for k in ("id_pakaian", "nama_item", "warna_dominan", "kelompok_warna", "url_foto", "id_style")}
    d["tipe"] = kat.get("tipe")
    return d


def _lolos(i: dict, kelompok, id_style) -> bool:
    if kelompok and i["kelompok_warna"] != kelompok:
        return False
    if id_style is not None and i["id_style"] not in (None, id_style):
        return False
    return True


async def _harmoni(token: str, pasangan) -> dict:
    async def satu(p):
        try:
            return p, await db.rpc(token, "evaluate_color_harmony", {"p_kelompok_atasan": p[0], "p_kelompok_bawahan": p[1]})
        except ApiError:
            return p, "err"
    return dict(await asyncio.gather(*(satu(p) for p in pasangan)))


def _alasan(t, b, sw, label, tone, sg) -> str:
    nama = lambda i: i["nama_item"] or "pakaian"
    s = [f"{nama(t)} ({t['kelompok_warna'] or '-'}) dipadukan dengan {nama(b)} ({b['kelompok_warna'] or '-'})."]
    if sw is None:
        s.append("Rekomendasi warna nonaktif (tone: None), kombinasi dipilih dari kecocokan gaya.")
    else:
        s.append(f"Keserasian warna {label or 'terhitung'} {round(sw * 100)}% untuk tone {tone or '-'}.")
    if t["id_style"] and b["id_style"]:
        s.append(f"Gaya {STYLE_NAMA.get(t['id_style'], '-')} dan {STYLE_NAMA.get(b['id_style'], '-')} "
                 f"{'selaras' if sg >= 0.7 else 'kurang selaras'}.")
    return " ".join(s)


async def buat_rekomendasi(user, req) -> dict:
    u = await db.rest_get(user.token, "users", {"select": "id_user", "auth_id": f"eq.{user.id}"})
    if not u:
        raise ApiError(404, "Akun tidak ditemukan.")
    rows = await db.rest_get(user.token, "pakaian", {
        "select": "id_pakaian,nama_item,warna_dominan,kelompok_warna,url_foto,id_style,kategori(tipe)",
        "id_user": f"eq.{u[0]['id_user']}", "status": "eq.closet"})
    items = [_normal(r) for r in rows]
    tops = [i for i in items if i["tipe"] == "atasan"]
    bottoms = [i for i in items if i["tipe"] == "bawahan"]
    n_atasan, n_bawahan = len(tops), len(bottoms)

    sisi_jangkar = None
    if req.id_jangkar is not None:
        if any(i["id_pakaian"] == req.id_jangkar for i in tops):
            tops, sisi_jangkar = [i for i in tops if i["id_pakaian"] == req.id_jangkar], "atasan"
        elif any(i["id_pakaian"] == req.id_jangkar for i in bottoms):
            bottoms, sisi_jangkar = [i for i in bottoms if i["id_pakaian"] == req.id_jangkar], "bawahan"
        else:
            raise ApiError(404, "Pakaian jangkar tidak ada di lemari aktif.")
    if sisi_jangkar != "atasan":
        tops = [i for i in tops if _lolos(i, req.kelompok_atasan, req.id_style)]
    if sisi_jangkar != "bawahan":
        bottoms = [i for i in bottoms if _lolos(i, req.kelompok_bawahan, req.id_style)]

    hasil = {"tone": None, "tone_none": False, "jumlah_atasan": n_atasan, "jumlah_bawahan": n_bawahan, "rekomendasi": []}
    if not tops or not bottoms:
        return hasil

    pasangan = {(t["kelompok_warna"], b["kelompok_warna"]) for t in tops for b in bottoms
                if t["kelompok_warna"] and b["kelompok_warna"]}
    harm = await _harmoni(user.token, pasangan) if pasangan else {}
    tone_none = any(v is None for v in harm.values())          # null = tone None → rekomendasi warna nonaktif
    tone = next((v.get("nama_tone") for v in harm.values() if isinstance(v, dict)), None)
    hasil["tone"], hasil["tone_none"] = tone, tone_none

    rng = random.Random(req.seed)
    noise = 0.12 if req.variasi else 0.02
    combos = []
    for t, b in product(tops, bottoms):
        h = harm.get((t["kelompok_warna"], b["kelompok_warna"]))
        sw = float(h["skor"]) if isinstance(h, dict) and h.get("skor") is not None else (None if tone_none else 0.0)
        label = h.get("label") if isinstance(h, dict) else None
        sg = afinitas(t["id_style"], b["id_style"])
        total = sg if sw is None else BOBOT_WARNA * sw + (1 - BOBOT_WARNA) * sg
        combos.append({"rank": total + rng.random() * noise, "t": t, "b": b, "sw": sw, "label": label, "sg": sg, "total": total})
    combos.sort(key=lambda c: c["rank"], reverse=True)

    pilih = []
    for c in combos:   # utamakan pakaian yang berbeda-beda
        if len(pilih) >= req.jumlah:
            break
        if not any(p["t"] is c["t"] or p["b"] is c["b"] for p in pilih):
            pilih.append(c)
    for c in combos:   # lengkapi bila masih kurang
        if len(pilih) >= req.jumlah:
            break
        if c not in pilih:
            pilih.append(c)

    hasil["rekomendasi"] = [{
        "atasan": c["t"], "bawahan": c["b"],
        "skor_total": round(c["total"], 4), "skor_warna": c["sw"], "skor_gaya": c["sg"], "label": c["label"],
        "alasan": _alasan(c["t"], c["b"], c["sw"], c["label"], tone, c["sg"]),
    } for c in pilih]
    return hasil
