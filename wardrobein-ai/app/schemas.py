from pydantic import BaseModel, Field


class AnalyzeResp(BaseModel):
    nama_warna: str
    kelompok_warna: str           # netral | hangat | dingin  (sama dengan tabel aturan_warna)
    warna_dominan: str            # #RRGGBB (sesuai constraint pakaian_warna_dominan_hex_check)


class RekomendasiReq(BaseModel):
    jumlah: int = Field(3, ge=1, le=10)
    id_style: int | None = None                                         # batasi ke style tertentu
    kelompok_atasan: str | None = Field(None, pattern="^(netral|hangat|dingin)$")
    kelompok_bawahan: str | None = Field(None, pattern="^(netral|hangat|dingin)$")
    id_jangkar: int | None = None                                       # "carikan pasangan untuk pakaian ini"
    variasi: bool = False                                               # True = lebih acak (tombol Segarkan)
    seed: int | None = None


class Item(BaseModel):
    id_pakaian: int
    nama_item: str | None = None
    warna_dominan: str | None = None
    kelompok_warna: str | None = None
    url_foto: str | None = None     # path di bucket; frontend membuat signed URL
    id_style: int | None = None


class Rekomendasi(BaseModel):
    atasan: Item
    bawahan: Item
    skor_total: float
    skor_warna: float | None = None   # dari evaluate_color_harmony (null jika tone None)
    skor_gaya: float
    label: str | None = None
    alasan: str


class RekomendasiResp(BaseModel):
    tone: str | None = None
    tone_none: bool
    jumlah_atasan: int
    jumlah_bawahan: int
    rekomendasi: list[Rekomendasi]
