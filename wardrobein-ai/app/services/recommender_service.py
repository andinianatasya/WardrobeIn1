"""Layanan rekomendasi outfit WardrobeIn AI (Phase 1 + 2 + 3):
- Menggabungkan aturan skin undertone (aturan_warna / fallback RPC), ilmu warna HEX (CIELAB/HSL),
  afinitas gaya dinamis (tabel style), rotasi riwayat pemakaian (riwayat_pemakaian),
  serta konteks bio/acara & adapter LLM Stylist opsional dengan guardrail ketat.
"""
import asyncio
import random
import re
from itertools import product

from ..config.settings import settings
from ..middleware.errors import ApiError
from ..repositories.supabase_repo import SupabaseRepository, supabase_repo
from .chromatic_harmony import evaluate_hex_harmony, harmony_label
from .llm_stylist import (
    BaseStylistProvider,
    StylistCandidate,
    create_stylist_provider,
    run_stylist_safely,
)
from .rotation_service import build_wear_stats, score_pair_rotation

DEFAULT_STYLE_NAMES = {1: "minimalist", 2: "casual", 3: "formal", 4: "streetwear"}
NONE_TONE_RE = re.compile(r"none|tanpa|nonaktif|off", re.IGNORECASE)

_STYLE_AFFINITY = {
    ("formal", "formal"): 1.0,
    ("formal", "minimalist"): 0.85,
    ("formal", "casual"): 0.45,
    ("formal", "streetwear"): 0.15,
    ("minimalist", "minimalist"): 1.0,
    ("casual", "minimalist"): 0.85,
    ("minimalist", "streetwear"): 0.72,
    ("casual", "casual"): 1.0,
    ("casual", "streetwear"): 0.82,
    ("streetwear", "streetwear"): 1.0,
}

_CONTEXT_KEYWORDS: dict[str, tuple[str, ...]] = {
    "formal": ("formal", "kantor", "office", "meeting", "rapat", "presentasi", "interview", "wawancara", "wisuda", "kondangan", "resmi", "kerja"),
    "minimalist": ("minimalis", "minimalist", "simpel", "simple", "clean", "monokrom", "monochrome", "elegan", "capsule", "rapi"),
    "casual": ("kasual", "casual", "santai", "kuliah", "kampus", "hangout", "nongkrong", "jalan", "harian", "daily", "kopi", "cafe"),
    "streetwear": ("street", "streetwear", "edgy", "oversize", "urban", "skate", "konser", "festival", "trendy", "hype"),
}

NEUTRAL_STYLE_SCORE = 0.65
MAX_LLM_CANDIDATES = 15


def _norm(s: str | None) -> str:
    return (s or "").strip().lower()


def style_affinity(sa: int | None, sb: int | None, style_names: dict[int, str]) -> float:
    a = _norm(style_names.get(sa)) if sa is not None else ""
    b = _norm(style_names.get(sb)) if sb is not None else ""
    if not a or not b:
        return NEUTRAL_STYLE_SCORE
    return _STYLE_AFFINITY.get((a, b), _STYLE_AFFINITY.get((b, a), NEUTRAL_STYLE_SCORE))


def _infer_context_styles(bio: str | None, catatan_acara: str | None) -> set[str]:
    text = f"{bio or ''} {catatan_acara or ''}".lower()
    if not text.strip():
        return set()
    matched: set[str] = set()
    for style_key, keywords in _CONTEXT_KEYWORDS.items():
        if any(kw in text for kw in keywords):
            matched.add(style_key)
    return matched


def _context_bonus(
    top: dict,
    bottom: dict,
    style_names: dict[int, str],
    context_styles: set[str],
) -> float:
    if not context_styles:
        return 0.0
    hits = 0
    for item in (top, bottom):
        sname = _norm(style_names.get(item["id_style"])) if item.get("id_style") is not None else ""
        if sname and sname in context_styles:
            hits += 1
    if hits == 2:
        return 0.07
    if hits == 1:
        return 0.035
    return 0.0


def _normalize_item(row: dict) -> dict:
    kat = row.get("kategori") or {}
    item = {
        k: row.get(k)
        for k in ("id_pakaian", "nama_item", "warna_dominan", "kelompok_warna", "url_foto", "id_style")
    }
    item["tipe"] = kat.get("tipe")
    return item


def _passes_filters(item: dict, kelompok: str | None, id_style: int | None) -> bool:
    if kelompok and _norm(item.get("kelompok_warna")) != _norm(kelompok):
        return False
    if id_style is not None and item.get("id_style") not in (None, id_style):
        return False
    return True


async def _rpc_harmony_fallback(
    repo: SupabaseRepository, token: str, pairs: set[tuple[str, str]]
) -> tuple[dict[tuple[str, str], dict | None], bool, str | None, bool]:
    """Cadangan bila tabel aturan_warna tidak dapat dibaca langsung lewat REST (RLS)."""
    async def fetch_one(pair: tuple[str, str]):
        try:
            res = await repo.rpc(
                token,
                "evaluate_color_harmony",
                {"p_kelompok_atasan": pair[0], "p_kelompok_bawahan": pair[1]},
            )
            return pair, res, False
        except ApiError:
            return pair, None, True

    results = await asyncio.gather(*(fetch_one(p) for p in pairs))
    rule_map: dict[tuple[str, str], dict | None] = {}
    harm_err = False
    tone_none = False
    tone_name = None

    for pair, data, failed in results:
        if failed:
            harm_err = True
            continue
        if data is None:
            tone_none = True
            rule_map[pair] = None
        elif isinstance(data, dict):
            rule_map[pair] = data
            if not tone_name and data.get("nama_tone"):
                tone_name = data["nama_tone"]

    return rule_map, tone_none, tone_name, harm_err


def _build_deterministic_reason(
    top: dict,
    bottom: dict,
    skor_warna: float | None,
    label: str | None,
    tone: str | None,
    harmony_type: str,
    skor_gaya: float,
    style_names: dict[int, str],
    rotation_note: str,
) -> str:
    t_name = top.get("nama_item") or "Atasan"
    b_name = bottom.get("nama_item") or "Bawahan"
    parts = [
        f"{t_name} ({top.get('kelompok_warna') or '-'}) dipadukan dengan "
        f"{b_name} ({bottom.get('kelompok_warna') or '-'})."
    ]

    if skor_warna is None:
        parts.append(f"Harmoni kromatik {harmony_type} (tone kulit nonaktif: None).")
    else:
        parts.append(
            f"Keserasian warna {label or 'terhitung'} {round(skor_warna * 100)}% "
            f"({harmony_type}) untuk tone {tone or '-'}."
        )

    if top.get("id_style") and bottom.get("id_style"):
        st = style_names.get(top["id_style"], "-")
        sb = style_names.get(bottom["id_style"], "-")
        parts.append(f"Gaya {st} dan {sb} {'selaras' if skor_gaya >= 0.7 else 'kontras'}.")

    if rotation_note:
        parts.append(rotation_note)

    return " ".join(parts)


async def generate_recommendations(
    user,
    req,
    *,
    repo: SupabaseRepository = supabase_repo,
    stylist: BaseStylistProvider | None = None,
) -> dict:
    profile = await repo.get_user_profile(user.token, user.id)
    if not profile:
        raise ApiError(404, "Akun tidak ditemukan.")

    id_user = profile["id_user"]
    id_tone = profile.get("id_tone")
    user_bio = profile.get("bio")

    # 1) Muat lemari, tabel master (tone, style), dan riwayat pemakaian secara paralel
    closet_rows, tone_rows, style_rows, history_rows = await asyncio.gather(
        repo.get_active_closet(user.token, id_user),
        repo.get_tones(user.token),
        repo.get_styles(user.token),
        repo.get_recent_wear_history(user.token, id_user, limit=50),
    )

    items = [_normalize_item(r) for r in closet_rows]
    tops = [i for i in items if i["tipe"] == "atasan"]
    bottoms = [i for i in items if i["tipe"] == "bawahan"]
    n_atasan, n_bawahan = len(tops), len(bottoms)

    # Filter jangkar & kriteria opsional
    anchor_side = None
    if req.id_jangkar is not None:
        if any(i["id_pakaian"] == req.id_jangkar for i in tops):
            tops = [i for i in tops if i["id_pakaian"] == req.id_jangkar]
            anchor_side = "atasan"
        elif any(i["id_pakaian"] == req.id_jangkar for i in bottoms):
            bottoms = [i for i in bottoms if i["id_pakaian"] == req.id_jangkar]
            anchor_side = "bawahan"
        else:
            raise ApiError(404, "Pakaian jangkar tidak ada di lemari aktif.")

    if anchor_side != "atasan":
        tops = [i for i in tops if _passes_filters(i, req.kelompok_atasan, req.id_style)]
    if anchor_side != "bawahan":
        bottoms = [i for i in bottoms if _passes_filters(i, req.kelompok_bawahan, req.id_style)]

    # Peta nama tone & style dinamis dari DB
    tone_map = {row["id_tone"]: row.get("nama_tone") for row in tone_rows if "id_tone" in row}
    tone_name = tone_map.get(id_tone) if id_tone is not None else None
    tone_none = id_tone is None or bool(tone_name and NONE_TONE_RE.search(tone_name))

    style_names = dict(DEFAULT_STYLE_NAMES)
    for row in style_rows:
        if row.get("id_style") is not None and row.get("nama_style"):
            style_names[int(row["id_style"])] = str(row["nama_style"]).strip().lower()

    result = {
        "tone": None if tone_none else tone_name,
        "tone_none": tone_none,
        "harm_err": False,
        "provider": "deterministic",
        "jumlah_atasan": n_atasan,
        "jumlah_bawahan": n_bawahan,
        "rekomendasi": [],
    }
    if not tops or not bottoms:
        return result

    # 2) Muat aturan_warna langsung (1 query) — fallback ke RPC hanya bila REST ditolak RLS
    rule_scores: dict[tuple[str, str], float] = {}
    harm_err = False
    if not tone_none and id_tone is not None:
        raw_rules = await repo.get_active_color_rules(user.token, id_tone)
        if raw_rules is not None:
            for r in raw_rules:
                ka = _norm(r.get("kelompok_warna_atasan"))
                kb = _norm(r.get("kelompok_warna_bawahan"))
                if ka and kb and r.get("skor_keserasian") is not None:
                    val = float(r["skor_keserasian"])
                    if val > rule_scores.get((ka, kb), -1.0):
                        rule_scores[(ka, kb)] = val
        else:
            unique_pairs = {
                (_norm(t["kelompok_warna"]), _norm(b["kelompok_warna"]))
                for t in tops
                for b in bottoms
                if t.get("kelompok_warna") and b.get("kelompok_warna")
            }
            if unique_pairs:
                rpc_map, rpc_tone_none, rpc_tone_name, harm_err = await _rpc_harmony_fallback(
                    repo, user.token, unique_pairs
                )
                if rpc_tone_none:
                    tone_none = True
                    result["tone_none"] = True
                    result["tone"] = None
                elif rpc_tone_name and not tone_name:
                    tone_name = rpc_tone_name
                    result["tone"] = tone_name
                for pair, data in rpc_map.items():
                    if isinstance(data, dict) and data.get("skor") is not None:
                        rule_scores[pair] = float(data["skor"])

    result["harm_err"] = harm_err

    # 3) Hitung statistik rotasi lemari & konteks bio/acara
    wear_stats = build_wear_stats(history_rows)
    context_styles = _infer_context_styles(user_bio, req.catatan_acara)

    # 4) Skor seluruh kandidat pasangan (aturan tone + kromatik HEX + gaya + rotasi + konteks)
    rng = random.Random(req.seed)
    noise_amp = 0.10 if req.variasi else 0.02
    combos = []

    for top, bottom in product(tops, bottoms):
        chrom = evaluate_hex_harmony(top.get("warna_dominan"), bottom.get("warna_dominan"))
        sg = style_affinity(top.get("id_style"), bottom.get("id_style"), style_names)
        rot = score_pair_rotation(top["id_pakaian"], bottom["id_pakaian"], wear_stats)
        ctx_bonus = _context_bonus(top, bottom, style_names, context_styles)

        pair_key = (_norm(top.get("kelompok_warna")), _norm(bottom.get("kelompok_warna")))
        rule_score = rule_scores.get(pair_key)

        if tone_none:
            sw = None
            base_total = (0.50 * chrom.score) + (0.28 * sg) + (0.22 * rot.score) + ctx_bonus
            label = harmony_label(chrom.score)
        else:
            if rule_score is not None:
                sw = round((0.60 * rule_score) + (0.40 * chrom.score), 4)
            else:
                # Tidak ada aturan eksplisit / RPC gagal -> gunakan skor kromatik HEX agar tidak palsu 0%
                sw = chrom.score
            base_total = (0.60 * sw) + (0.22 * sg) + (0.18 * rot.score) + ctx_bonus
            label = harmony_label(sw)

        total = min(1.0, base_total)
        combos.append({
            "rank": total + rng.random() * noise_amp,
            "t": top,
            "b": bottom,
            "sw": sw,
            "chrom": chrom,
            "sg": sg,
            "rot": rot,
            "total": total,
            "label": label,
        })

    combos.sort(key=lambda c: c["rank"], reverse=True)

    # 5) Opsional: kurasi & narasi ulang oleh LLM Stylist (Phase 3) dengan guardrail ketat
    active_stylist = stylist if stylist is not None else create_stylist_provider(settings)
    top_candidates = combos[:MAX_LLM_CANDIDATES]
    combo_lookup = {(c["t"]["id_pakaian"], c["b"]["id_pakaian"]): c for c in top_candidates}

    llm_inputs = [
        StylistCandidate(
            id_atasan=c["t"]["id_pakaian"],
            id_bawahan=c["b"]["id_pakaian"],
            nama_atasan=c["t"].get("nama_item") or "Atasan",
            warna_atasan=c["t"].get("warna_dominan") or "-",
            kelompok_atasan=c["t"].get("kelompok_warna") or "-",
            gaya_atasan=style_names.get(c["t"]["id_style"]) if c["t"].get("id_style") else None,
            nama_bawahan=c["b"].get("nama_item") or "Bawahan",
            warna_bawahan=c["b"].get("warna_dominan") or "-",
            kelompok_bawahan=c["b"].get("kelompok_warna") or "-",
            gaya_bawahan=style_names.get(c["b"]["id_style"]) if c["b"].get("id_style") else None,
            skor_total=c["total"],
            skor_warna=c["sw"],
            skor_kromatik=c["chrom"].score,
            jenis_harmoni=c["chrom"].harmony_type,
            skor_rotasi=c["rot"].score,
        )
        for c in top_candidates
    ]

    llm_picks, provider_used = await run_stylist_safely(
        active_stylist,
        llm_inputs,
        req.jumlah,
        result["tone"],
        user_bio,
        req.catatan_acara,
        settings.llm_timeout_seconds,
    )
    result["provider"] = provider_used

    chosen: list[tuple[dict, str | None]] = []
    used_pairs: set[tuple[int, int]] = set()

    for pick in llm_picks:
        pair = (pick.id_atasan, pick.id_bawahan)
        combo = combo_lookup.get(pair)
        if combo and pair not in used_pairs:
            chosen.append((combo, pick.alasan))
            used_pairs.add(pair)

    # Lengkapi dari peringkat deterministik (utamakan item atasan & bawahan berbeda-beda)
    for combo in combos:
        if len(chosen) >= req.jumlah:
            break
        pair = (combo["t"]["id_pakaian"], combo["b"]["id_pakaian"])
        if pair in used_pairs:
            continue
        if not any(
            existing["t"]["id_pakaian"] == combo["t"]["id_pakaian"]
            or existing["b"]["id_pakaian"] == combo["b"]["id_pakaian"]
            for existing, _ in chosen
        ):
            chosen.append((combo, None))
            used_pairs.add(pair)

    for combo in combos:
        if len(chosen) >= req.jumlah:
            break
        pair = (combo["t"]["id_pakaian"], combo["b"]["id_pakaian"])
        if pair not in used_pairs:
            chosen.append((combo, None))
            used_pairs.add(pair)

    result["rekomendasi"] = [
        {
            "atasan": c["t"],
            "bawahan": c["b"],
            "skor_total": round(c["total"], 4),
            "skor_warna": c["sw"],
            "skor_kromatik": c["chrom"].score,
            "skor_gaya": round(c["sg"], 4),
            "skor_rotasi": c["rot"].score,
            "label": c["label"],
            "jenis_harmoni": c["chrom"].harmony_type,
            "alasan": custom_reason
            or _build_deterministic_reason(
                c["t"],
                c["b"],
                c["sw"],
                c["label"],
                result["tone"],
                c["chrom"].harmony_type,
                c["sg"],
                style_names,
                c["rot"].note,
            ),
        }
        for c, custom_reason in chosen
    ]
    return result
