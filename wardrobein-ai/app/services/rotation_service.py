"""Mesin rotasi lemari kapsul berbasis riwayat_pemakaian:
- Memberi bonus kesegaran pada pakaian yang belum / jarang dipakai.
- Memberi cooldown pada pasangan (atasan, bawahan) yang baru saja dikenakan agar rekomendasi bervariasi.
"""
from collections import Counter
from dataclasses import dataclass
from datetime import datetime, timezone


@dataclass(frozen=True)
class WearStats:
    has_history: bool
    item_days_ago: dict[int, float]
    item_count_30d: dict[int, int]
    pair_days_ago: dict[tuple[int, int], float]


@dataclass(frozen=True)
class RotationResult:
    score: float
    note: str


def _parse_dt(raw: str | None) -> datetime | None:
    if not raw:
        return None
    s = raw.strip()
    if s.endswith("Z"):
        s = s[:-1] + "+00:00"
    try:
        dt = datetime.fromisoformat(s)
        return dt if dt.tzinfo is not None else dt.replace(tzinfo=timezone.utc)
    except ValueError:
        return None


def build_wear_stats(history_rows: list[dict], now: datetime | None = None) -> WearStats:
    if not history_rows:
        return WearStats(has_history=False, item_days_ago={}, item_count_30d={}, pair_days_ago={})

    ref_now = now or datetime.now(timezone.utc)
    item_days_ago: dict[int, float] = {}
    item_count_30d: Counter[int] = Counter()
    pair_days_ago: dict[tuple[int, int], float] = {}

    for row in history_rows:
        dt = _parse_dt(row.get("tanggal_pakai"))
        if dt is None:
            continue
        days_ago = max(0.0, (ref_now - dt).total_seconds() / 86400.0)
        outfit = row.get("outfit") or {}
        outfit_items = outfit.get("outfit_item") or []

        top_id = None
        bot_id = None
        for oi in outfit_items:
            pid = oi.get("id_pakaian")
            if pid is None:
                continue
            pid = int(pid)
            if pid not in item_days_ago or days_ago < item_days_ago[pid]:
                item_days_ago[pid] = days_ago
            if days_ago <= 30.0:
                item_count_30d[pid] += 1
            pos = (oi.get("posisi") or "").lower()
            if pos == "atasan":
                top_id = pid
            elif pos == "bawahan":
                bot_id = pid

        if top_id is not None and bot_id is not None:
            pair = (top_id, bot_id)
            if pair not in pair_days_ago or days_ago < pair_days_ago[pair]:
                pair_days_ago[pair] = days_ago

    return WearStats(
        has_history=bool(item_days_ago),
        item_days_ago=item_days_ago,
        item_count_30d=dict(item_count_30d),
        pair_days_ago=pair_days_ago,
    )


def _item_freshness(item_id: int, stats: WearStats) -> float:
    days = stats.item_days_ago.get(item_id)
    if days is None:
        base = 1.0  # Belum pernah dipakai di riwayat -> dorong pemakaian
    elif days >= 14.0:
        base = 0.94
    elif days >= 7.0:
        base = 0.82
    elif days >= 3.0:
        base = 0.68
    else:
        base = 0.50

    freq_30d = stats.item_count_30d.get(item_id, 0)
    freq_penalty = min(0.20, max(0, freq_30d - 1) * 0.04)
    return max(0.25, base - freq_penalty)


def score_pair_rotation(id_atasan: int, id_bawahan: int, stats: WearStats) -> RotationResult:
    if not stats.has_history:
        return RotationResult(score=0.75, note="")

    f_top = _item_freshness(id_atasan, stats)
    f_bot = _item_freshness(id_bawahan, stats)
    score = (f_top + f_bot) / 2.0

    pair_days = stats.pair_days_ago.get((id_atasan, id_bawahan))
    note = ""
    if pair_days is not None:
        if pair_days <= 3.0:
            score -= 0.22
        elif pair_days <= 7.0:
            score -= 0.12
        elif pair_days <= 14.0:
            score -= 0.05
    elif id_atasan not in stats.item_days_ago and id_bawahan not in stats.item_days_ago:
        note = "Mengoptimalkan pakaian yang belum pernah dipadukan di riwayat."
    elif (stats.item_days_ago.get(id_atasan, 99.0) >= 14.0) or (stats.item_days_ago.get(id_bawahan, 99.0) >= 14.0):
        note = "Menghidupkan kembali koleksi yang sudah lama tidak dipakai."

    return RotationResult(score=round(max(0.15, min(1.0, score)), 4), note=note)
