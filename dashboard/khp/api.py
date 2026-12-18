"""Klien HTTP ke API KHP (`khp-api`). Hanya dua pemanggilan yang dipakai dasbor:

* ``GET  /reports/dashboard``  membaca data (status harian dan rupiah sudah dihitung mesin gaji server);
* ``PUT  /schedules``           menerapkan rekomendasi jadwal.

Autentikasi memakai token dasbor berumur 1 jam yang diterbitkan aplikasi utama (lihat ``khp/auth.py``).
Dasbor TIDAK menyimpan atau meminta username/kata sandi siapa pun.
"""
import os
from urllib.parse import urlparse

import requests
import streamlit as st

DEFAULT_API_URL = "https://khp-api.vercel.app/api/v1"
READ_TIMEOUT_S = 30
WRITE_TIMEOUT_S = 40


class ApiError(Exception):
    """Galat dari API, dengan pesan yang aman ditampilkan ke owner."""

    def __init__(self, message: str, status: int | None = None, code: str | None = None):
        super().__init__(message)
        self.status = status
        self.code = code

    @property
    def session_expired(self) -> bool:
        return self.status == 401


def api_base_url() -> str:
    """Alamat API dari secrets/env `KHP_API_URL`. Token hanya boleh dikirim lewat HTTPS (kecuali localhost)."""
    url = os.environ.get("KHP_API_URL", "")
    if not url:
        try:
            url = str(st.secrets.get("KHP_API_URL", ""))
        except Exception:  # secrets.toml tidak ada
            url = ""
    url = (url or DEFAULT_API_URL).rstrip("/")
    parsed = urlparse(url)
    if parsed.scheme != "https" and parsed.hostname not in ("localhost", "127.0.0.1"):
        raise ApiError("KHP_API_URL harus memakai https:// agar token tidak terkirim tanpa enkripsi.")
    return url


def _headers(token: str) -> dict:
    return {"Authorization": f"Bearer {token}", "Accept": "application/json"}


def _unwrap(resp: requests.Response):
    """Mengubah respons API menjadi data, atau ApiError berbahasa Indonesia."""
    try:
        body = resp.json()
    except ValueError:
        body = {}
    if resp.ok and body.get("success"):
        return body.get("data")
    err = body.get("error") or {}
    message = err.get("message")
    if resp.status_code == 401:
        message = message or "Sesi dasbor berakhir."
    elif resp.status_code == 403:
        message = message or "Token dasbor tidak punya izin untuk tindakan ini."
    elif resp.status_code == 429:
        message = "Terlalu banyak permintaan. Tunggu sebentar lalu muat ulang."
    elif not message:
        message = f"Server menjawab dengan galat {resp.status_code}."
    raise ApiError(message, status=resp.status_code, code=err.get("code"))


def _request(method: str, path: str, token: str, timeout: int, **kwargs):
    try:
        resp = requests.request(
            method, f"{api_base_url()}{path}", headers=_headers(token), timeout=timeout, **kwargs
        )
    except requests.Timeout as exc:
        raise ApiError("Server terlalu lama merespons. Muat ulang sebentar lagi.") from exc
    except requests.RequestException as exc:
        raise ApiError("Tidak dapat terhubung ke server aplikasi KHP.") from exc
    return _unwrap(resp)


def fetch_dashboard_payload(token: str, months: int = 4) -> dict:
    """Paket data dasbor: karyawan, shift, aturan, hari kerja (status dari mesin gaji), ringkasan gaji."""
    return _request("GET", "/reports/dashboard", token, READ_TIMEOUT_S, params={"months": months})


def push_schedules(token: str, items: list[dict]) -> dict:
    """Menerapkan jadwal. `items` = [{userId, date, shiftId|None}]; server menolak tanggal lampau dan bulan terkunci."""
    if not items:
        raise ApiError("Tidak ada jadwal untuk diterapkan.")
    return _request("PUT", "/schedules", token, WRITE_TIMEOUT_S, json=items)
