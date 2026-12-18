"""Uji asap halaman utama dengan Streamlit AppTest: sesi token, pesan tanpa login, dan tidak ada pengecualian."""
import pytest
import pathlib

import streamlit as st
from streamlit.testing.v1 import AppTest

from khp import api, auth

APP = pathlib.Path(__file__).resolve().parent.parent / "app.py"


def jalankan(monkeypatch, payload, token="token-uji", galat=None):
    def fake_fetch(tkn, months=4):
        if galat:
            raise galat
        return payload

    st.cache_data.clear()  # cache antar-uji tidak boleh saling memengaruhi
    monkeypatch.setattr(api, "fetch_dashboard_payload", fake_fetch)
    at = AppTest.from_file(str(APP), default_timeout=60)
    if token:
        at.query_params["token"] = token
        at.query_params["theme"] = "light"
    return at.run()


def teks(at):
    """Seluruh teks yang tampil (markdown, info, peringatan, galat)."""
    elemen = [*at.markdown, *at.info, *at.warning, *at.error]
    return " ".join(e.value for e in elemen)


def test_tanpa_token_menampilkan_petunjuk_bukan_form_login(monkeypatch, payload):
    at = jalankan(monkeypatch, payload, token=None)
    assert not at.exception
    assert any("menu **Dasbor**" in i.value for i in at.info)
    assert len(at.text_input) == 0  # tidak ada kolom username/kata sandi
    assert "Dasbor Kedai Hitam Putih" not in teks(at)  # data tidak ditampilkan


def test_dengan_token_halaman_tampil_dan_token_tersimpan_di_sesi(monkeypatch, payload):
    at = jalankan(monkeypatch, payload)
    assert not at.exception, at.exception
    assert at.session_state[auth.TOKEN_KEY] == "token-uji"
    assert "Hadir Toleransi" in teks(at)


def test_token_kedaluwarsa_menghapus_sesi_dan_menyembunyikan_data(monkeypatch, payload):
    at = jalankan(monkeypatch, payload, galat=api.ApiError("Sesi berakhir, silakan masuk lagi.", status=401))
    assert not at.exception
    assert any("Muat ulang dasbor" in w.value for w in at.warning)
    assert auth.TOKEN_KEY not in at.session_state
    assert "Hadir Toleransi" not in teks(at)


def test_galat_server_tidak_membocorkan_data(monkeypatch, payload):
    at = jalankan(monkeypatch, payload, galat=api.ApiError("Tidak dapat terhubung ke server aplikasi KHP."))
    assert any("Gagal memuat data" in e.value for e in at.error)
