"""Sinkronisasi dasbor dengan server: angka rekap harus sama persis dengan mesin gaji di API."""
import pandas as pd
import pytest

from khp.data import BERSIH_COLS, build_frames, build_rekap_gaji


def test_kolom_dan_jumlah_baris(payload):
    frames = build_frames(payload)
    assert list(frames.bersih.columns) == BERSIH_COLS
    assert len(frames.bersih) == len(payload["days"])
    assert set(frames.bersih["status"]) <= {
        "hadir", "terlambat", "alpa", "izin", "sakit", "izin_ditolak", "menunggu_keputusan",
    }


def test_tidak_ada_hari_yang_belum_terjadi(payload):
    frames = build_frames(payload)
    assert (frames.bersih["tanggal"] <= frames.today).all()


def test_rekap_sama_dengan_ringkasan_gaji_server(payload):
    """Tanpa filter, rekap dasbor == ringkasan gaji server (denda, potongan, penalti, gaji sementara)."""
    frames = build_frames(payload)
    rekap = build_rekap_gaji(frames.bersih, frames.karyawan, frames.payroll)
    server = frames.payroll.merge(
        frames.karyawan[["id", "name"]].rename(columns={"id": "user_id", "name": "karyawan"}), on="user_id"
    )
    joined = rekap.merge(server, on=["bulan", "karyawan"], suffixes=("", "_srv"))
    assert len(joined) == len(server) == len(rekap)
    assert (joined["denda_telat"] == joined["late_fines"]).all()
    assert (joined["potongan_alpa_ditolak"] == joined["absence_deductions"]).all()
    assert (joined["penalti_25rb"] == joined["absence_penalties"]).all()
    assert (joined["kasbon_srv"] == joined["kasbon"]).all()
    assert (joined["penghasilan_berjalan"] == joined["earned_pay"]).all()
    assert (joined["proyeksi_gaji_bulan_ini"] == joined["accrued_net"]).all()


def test_filter_shift_tidak_mengubah_kasbon(payload):
    frames = build_frames(payload)
    pagi = frames.bersih[frames.bersih["shift"] == "Pagi"]
    penuh = build_rekap_gaji(frames.bersih, frames.karyawan, frames.payroll)
    sebagian = build_rekap_gaji(pagi, frames.karyawan, frames.payroll)
    kunci = ["bulan", "karyawan"]
    m = penuh.merge(sebagian, on=kunci, suffixes=("_all", "_pagi"))
    assert (m["kasbon_all"] == m["kasbon_pagi"]).all()
    assert (m["denda_telat_pagi"] <= m["denda_telat_all"]).all()


def test_payload_kosong_tidak_error():
    frames = build_frames({})
    assert frames.bersih.empty
    rekap = build_rekap_gaji(frames.bersih, frames.karyawan, frames.payroll)
    assert rekap.empty


def test_jam_dikonversi_ke_wita():
    payload = {
        "employees": [{"id": "u1", "name": "Uji", "dailyWage": 100000, "isActive": True}],
        "days": [{
            "userId": "u1", "date": "2026-12-01", "month": "2026-12", "shift": "Pagi", "status": "hadir",
            "lateMinutes": 0, "fine": 0, "deduction": 0, "penalty": 0, "manual": False,
            "checkInAt": "2026-12-01T00:05:00.000Z", "checkOutAt": "2026-12-01T08:10:00.000Z",
            "isSuspicious": False, "aiReasons": ["OUTSIDE_GEOFENCE"], "ownerReview": None,
        }],
    }
    row = build_frames(payload).bersih.iloc[0]
    assert row["jam_masuk"] == "08:05:00"
    assert row["jam_keluar"] == "16:10:00"
    assert row["durasi_kerja_jam"] == pytest.approx(8.08, abs=0.01)
    assert row["catatan_presensi"] == "Lengkap"
    assert row["ai_reasons_clean"] == "OUTSIDE_GEOFENCE"
    assert row["hari"] == "Selasa"
