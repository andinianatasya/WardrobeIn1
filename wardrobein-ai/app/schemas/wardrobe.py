"""Skema Pydantic request & response untuk WardrobeIn AI."""
from pydantic import BaseModel, Field, field_validator


class AnalyzeResp(BaseModel):
    nama_warna: str
    kelompok_warna: str                # netral | hangat | dingin (sesuai aturan_warna)
    warna_dominan: str                 # #RRGGBB
    latar_terhapus: bool = False       # True bila latar belakang berhasil disisihkan
    persentase_dominan: float | None = None


class RekomendasiReq(BaseModel):
    jumlah: int = Field(3, ge=1, le=10)
    id_style: int | None = None                                         # batasi ke style tertentu
    kelompok_atasan: str | None = Field(None, pattern="^(netral|hangat|dingin)$")
    kelompok_bawahan: str | None = Field(None, pattern="^(netral|hangat|dingin)$")
    id_jangkar: int | None = None                                       # "carikan pasangan untuk item ini"
    catatan_acara: str | None = Field(None, max_length=200)             # konteks acara / suasana (opsional)
    variasi: bool = False                                               # True = lebih acak (tombol Segarkan)
    seed: int | None = None

    @field_validator("catatan_acara")
    @classmethod
    def _clean_note(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = " ".join(ch if ch >= " " else " " for ch in v).strip()
        return cleaned or None


class Item(BaseModel):
    id_pakaian: int
    nama_item: str | None = None
    warna_dominan: str | None = None
    kelompok_warna: str | None = None
    url_foto: str | None = None        # path di bucket; frontend membuat signed URL
    id_style: int | None = None


class Rekomendasi(BaseModel):
    atasan: Item
    bawahan: Item
    skor_total: float
    skor_warna: float | None = None    # null jika tone None (menjaga kontrak UI)
    skor_kromatik: float | None = None # skor harmoni HEX berbasis CIELAB/HSL (selalu dihitung)
    skor_gaya: float
    skor_rotasi: float = 0.75          # skor kesegaran / rotasi lemari dari riwayat_pemakaian
    label: str | None = None
    jenis_harmoni: str | None = None   # mis. Netral-Serbaguna, Monokromatik, Analog, Komplementer
    alasan: str


class RekomendasiResp(BaseModel):
    tone: str | None = None
    tone_none: bool
    harm_err: bool = False             # True bila aturan warna / RPC gagal sebagian
    provider: str = "deterministic"    # deterministic | gemini | openai
    jumlah_atasan: int
    jumlah_bawahan: int
    rekomendasi: list[Rekomendasi]
