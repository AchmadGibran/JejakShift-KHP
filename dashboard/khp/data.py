"""Mengubah paket data API menjadi tabel pandas untuk dasbor. Fungsi murni (tanpa Streamlit dan tanpa jaringan).

Penting: status harian (hadir/terlambat/alpa/izin/sakit/izin_ditolak/menunggu_keputusan) dan semua angka
rupiah sudah dihitung SERVER oleh mesin gaji yang sama dengan menu Gaji (termasuk koreksi owner, tinjauan
presensi, dan bulan terkunci). Modul ini tidak menghitung ulang aturan bisnis; ia hanya membentuk tabel.
"""
from dataclasses import dataclass

import pandas as pd

TZ = "Asia/Makassar"
HARI_ID = {
    "Monday": "Senin", "Tuesday": "Selasa", "Wednesday": "Rabu", "Thursday": "Kamis",
    "Friday": "Jumat", "Saturday": "Sabtu", "Sunday": "Minggu",
}

KARYAWAN_COLS = ["id", "name", "daily_wage", "is_active"]
SHIFT_COLS = ["id", "name", "start_time", "end_time", "crosses_midnight", "is_active"]
BERSIH_COLS = [
    "tanggal", "bulan", "pekan", "hari", "user_id", "karyawan", "shift", "jam_masuk", "jam_keluar",
    "durasi_kerja_jam", "menit_telat", "status", "potongan_harian", "denda", "penalti",
    "catatan_presensi", "is_suspicious", "ai_reasons_clean", "owner_review",
]
PAYROLL_COLS = [
    "user_id", "bulan", "daily_wage", "scheduled_days", "present", "late", "leave", "sick", "absent",
    "rejected_leave", "pending_request", "gross_pay", "late_fines", "absence_deductions",
    "absence_penalties", "kasbon", "total_deductions", "earned_pay", "accrued_net", "net_salary",
    "finalized",
]


@dataclass(frozen=True)
class Frames:
    bersih: pd.DataFrame      # satu baris per hari kerja terjadwal yang sudah berlangsung
    karyawan: pd.DataFrame
    shift: pd.DataFrame
    payroll: pd.DataFrame     # ringkasan gaji per karyawan-bulan (dari server)
    generated_at: str
    today: str


def _frame(rows: list[dict], columns: list[str], rename: dict[str, str]) -> pd.DataFrame:
    df = pd.DataFrame(rows).rename(columns=rename)
    for col in columns:
        if col not in df.columns:
            df[col] = pd.Series(dtype="object")
    return df[columns]


def _reasons_text(value) -> str:
    if isinstance(value, list):
        return ", ".join(str(v) for v in value) if value else "Normal"
    return "Normal"


def build_frames(payload: dict) -> Frames:
    karyawan = _frame(
        payload.get("employees", []), KARYAWAN_COLS, {"dailyWage": "daily_wage", "isActive": "is_active"}
    )
    shift = _frame(
        payload.get("shifts", []),
        SHIFT_COLS,
        {"startTime": "start_time", "endTime": "end_time", "crossesMidnight": "crosses_midnight", "isActive": "is_active"},
    )
    payroll = _frame(
        payload.get("payroll", []),
        PAYROLL_COLS,
        {
            "userId": "user_id", "month": "bulan", "dailyWage": "daily_wage", "scheduledDays": "scheduled_days",
            "rejectedLeave": "rejected_leave", "pendingRequest": "pending_request", "grossPay": "gross_pay",
            "lateFines": "late_fines", "absenceDeductions": "absence_deductions",
            "absencePenalties": "absence_penalties", "totalDeductions": "total_deductions",
            "earnedPay": "earned_pay", "accruedNet": "accrued_net", "netSalary": "net_salary",
        },
    )
    return Frames(
        bersih=_build_bersih(payload.get("days", []), karyawan),
        karyawan=karyawan,
        shift=shift,
        payroll=payroll,
        generated_at=str(payload.get("generatedAt", "")),
        today=str(payload.get("today", "")),
    )


def _build_bersih(days: list[dict], karyawan: pd.DataFrame) -> pd.DataFrame:
    if not days:
        return pd.DataFrame(columns=BERSIH_COLS)

    df = pd.DataFrame(days).rename(
        columns={
            "userId": "user_id", "date": "tanggal", "month": "bulan", "lateMinutes": "menit_telat",
            "fine": "denda", "deduction": "potongan_harian", "penalty": "penalti",
            "isSuspicious": "is_suspicious", "ownerReview": "owner_review",
        }
    )
    names = dict(zip(karyawan["id"], karyawan["name"]))
    df["karyawan"] = df["user_id"].map(names).fillna("Karyawan")
    df["shift"] = df["shift"].fillna("-")

    check_in = pd.to_datetime(df["checkInAt"], utc=True, errors="coerce").dt.tz_convert(TZ)
    check_out = pd.to_datetime(df["checkOutAt"], utc=True, errors="coerce").dt.tz_convert(TZ)
    df["jam_masuk"] = check_in.dt.strftime("%H:%M:%S").fillna("-")
    df["jam_keluar"] = check_out.dt.strftime("%H:%M:%S").fillna("-")
    df["durasi_kerja_jam"] = ((check_out - check_in).dt.total_seconds() / 3600).round(2)

    df["catatan_presensi"] = "Tidak hadir terjadwal"
    has_in = check_in.notna()
    df.loc[has_in & check_out.isna(), "catatan_presensi"] = "Belum presensi keluar"
    df.loc[has_in & check_out.notna() & (df["durasi_kerja_jam"] <= 0), "catatan_presensi"] = "Anomali waktu keluar"
    df.loc[has_in & check_out.notna() & (df["durasi_kerja_jam"] > 0), "catatan_presensi"] = "Lengkap"

    df["ai_reasons_clean"] = df["aiReasons"].apply(_reasons_text)
    df["is_suspicious"] = df["is_suspicious"].fillna(False).astype(bool)

    when = pd.to_datetime(df["tanggal"])
    df["pekan"] = when.dt.isocalendar().week.astype(int)
    df["hari"] = when.dt.day_name().map(HARI_ID)
    for col in ("menit_telat", "denda", "potongan_harian", "penalti"):
        df[col] = df[col].fillna(0).astype(int)

    return df[BERSIH_COLS].sort_values(["tanggal", "karyawan"]).reset_index(drop=True)


def build_rekap_gaji(df_bersih: pd.DataFrame, karyawan: pd.DataFrame, payroll: pd.DataFrame) -> pd.DataFrame:
    """Rekap per bulan-karyawan dari baris hari yang sudah difilter.

    Denda, potongan harian, dan penalti dijumlahkan dari baris hari (ikut filter shift). Kasbon bersifat per
    karyawan-bulan, jadi diambil dari ringkasan gaji server dan tidak terpengaruh filter shift.
    `proyeksi_gaji_bulan_ini` = gaji sementara menurut aturan aplikasi: (hari hadir + terlambat) x gaji harian
    dikurangi denda telat, penalti alpa, dan kasbon, minimal 0 (sama dengan "Gaji sementara" di aplikasi).
    """
    cols = [
        "bulan", "karyawan", "hari_terjadwal", "hari_dihadiri", "denda_telat", "potongan_alpa_ditolak",
        "penalti_25rb", "daily_wage", "kasbon", "penghasilan_berjalan", "gaji_pokok_terjadwal",
        "total_potongan", "proyeksi_gaji_bulan_ini",
    ]
    if df_bersih.empty:
        return pd.DataFrame(columns=cols)

    rekap = (
        df_bersih.groupby(["bulan", "karyawan", "user_id"])
        .agg(
            hari_terjadwal=("tanggal", "count"),
            hari_dihadiri=("status", lambda s: int(s.isin(["hadir", "terlambat"]).sum())),
            denda_telat=("denda", "sum"),
            potongan_alpa_ditolak=("potongan_harian", "sum"),
            penalti_25rb=("penalti", "sum"),
        )
        .reset_index()
    )
    rekap = rekap.merge(
        karyawan[["id", "daily_wage"]].rename(columns={"id": "user_id"}), on="user_id", how="left"
    )
    kasbon = payroll[["user_id", "bulan", "kasbon"]] if not payroll.empty else pd.DataFrame(columns=["user_id", "bulan", "kasbon"])
    rekap = rekap.merge(kasbon, on=["user_id", "bulan"], how="left").drop(columns=["user_id"])
    rekap["kasbon"] = rekap["kasbon"].fillna(0).astype(int)
    rekap["daily_wage"] = rekap["daily_wage"].fillna(0).astype(int)

    rekap["penghasilan_berjalan"] = rekap["daily_wage"] * rekap["hari_dihadiri"]
    rekap["gaji_pokok_terjadwal"] = rekap["daily_wage"] * rekap["hari_terjadwal"]
    rekap["total_potongan"] = (
        rekap["denda_telat"] + rekap["potongan_alpa_ditolak"] + rekap["penalti_25rb"] + rekap["kasbon"]
    )
    rekap["proyeksi_gaji_bulan_ini"] = (
        rekap["penghasilan_berjalan"] - rekap["denda_telat"] - rekap["penalti_25rb"] - rekap["kasbon"]
    ).clip(lower=0)
    return rekap[cols]
