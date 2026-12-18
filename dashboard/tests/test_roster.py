"""Rekomendasi jadwal: aturan keadilan dan batasan kerja harus selalu terpenuhi."""
import pandas as pd
import pytest

from khp.data import build_frames
from khp.roster import compute_employee_shift_profiles, generate_fair_monthly_roster


@pytest.fixture(scope="module")
def setup(payload):
    frames = build_frames(payload)
    aktif = frames.karyawan[frames.karyawan["is_active"] == True]  # noqa: E712
    profiles = compute_employee_shift_profiles(frames.bersih, aktif, max_months=3)
    return aktif, profiles


def roster(setup, **kw):
    aktif, profiles = setup
    return generate_fair_monthly_roster(
        2027, 1, aktif, profiles, pagi_per_hari=kw.pop("pagi", 2), malam_per_hari=kw.pop("malam", 2), **kw
    )


def test_deterministik(setup):
    a, _ = roster(setup)
    b, _ = roster(setup)
    pd.testing.assert_frame_equal(a, b)


def test_kebutuhan_harian_terpenuhi(setup):
    grid, _ = roster(setup)
    for kolom in grid.columns:
        assert (grid[kolom] == "P").sum() == 2
        assert (grid[kolom] == "M").sum() == 2


def test_tidak_pagi_setelah_malam_dan_maksimal_5_hari_berturut(setup):
    grid, _ = roster(setup)
    for _, baris in grid.iterrows():
        kode = baris.tolist()
        for prev, cur in zip(kode, kode[1:]):
            assert not (prev == "M" and cur == "P")
        run = 0
        for k in kode:
            run = run + 1 if k in ("P", "M") else 0
            assert run <= 5


def test_hari_tutup_semua_libur(setup):
    grid, long = roster(setup, closed_weekdays=["Minggu"], closed_dates=[1])
    minggu = [c for c in grid.columns if c.endswith("\nMin")]
    assert minggu and all((grid[c] == "—").all() for c in minggu)
    assert (grid["1\nJum"] == "—").all()
    assert set(long["shift"].dropna()) <= {"Pagi", "Malam"}


def test_beban_kerja_merata(setup):
    grid, _ = roster(setup)
    hari_kerja = grid.apply(lambda r: sum(v != "—" for v in r), axis=1)
    assert hari_kerja.max() - hari_kerja.min() <= 3
