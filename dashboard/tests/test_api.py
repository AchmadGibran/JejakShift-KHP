"""Klien API: pesan galat, keamanan alamat, dan bentuk permintaan (tanpa jaringan sungguhan)."""
import pytest
import requests

from khp import api


class FakeResponse:
    def __init__(self, status, body):
        self.status_code, self._body = status, body
        self.ok = 200 <= status < 300

    def json(self):
        if self._body is None:
            raise ValueError("bukan JSON")
        return self._body


@pytest.fixture(autouse=True)
def alamat_lokal(monkeypatch):
    monkeypatch.setenv("KHP_API_URL", "http://localhost:4000/api/v1")


def pasang(monkeypatch, response=None, error=None):
    dipanggil = {}

    def fake(method, url, headers=None, timeout=None, **kwargs):
        dipanggil.update(method=method, url=url, headers=headers, timeout=timeout, **kwargs)
        if error:
            raise error
        return response

    monkeypatch.setattr(api.requests, "request", fake)
    return dipanggil


def test_baca_data_mengirim_bearer_dan_jumlah_bulan(monkeypatch):
    log = pasang(monkeypatch, FakeResponse(200, {"success": True, "data": {"days": []}}))
    assert api.fetch_dashboard_payload("TOKEN", months=3) == {"days": []}
    assert log["headers"]["Authorization"] == "Bearer TOKEN"
    assert log["url"].endswith("/reports/dashboard") and log["params"] == {"months": 3}


def test_terapkan_jadwal_mengirim_array_bukan_objek(monkeypatch):
    log = pasang(monkeypatch, FakeResponse(200, {"success": True, "data": {"updated": 1}}))
    items = [{"userId": "u", "date": "2027-01-05", "shiftId": None}]
    api.push_schedules("T", items)
    assert log["method"] == "PUT" and log["json"] == items  # server menolak {"items": [...]}


def test_tanpa_jadwal_tidak_memanggil_server(monkeypatch):
    log = pasang(monkeypatch, FakeResponse(200, {"success": True, "data": {}}))
    with pytest.raises(api.ApiError):
        api.push_schedules("T", [])
    assert not log


def test_401_menandai_sesi_berakhir(monkeypatch):
    pasang(monkeypatch, FakeResponse(401, {"success": False, "error": {"code": "UNAUTHENTICATED", "message": "Sesi berakhir, silakan masuk lagi."}}))
    with pytest.raises(api.ApiError) as err:
        api.fetch_dashboard_payload("T")
    assert err.value.session_expired and "Sesi berakhir" in str(err.value)


def test_pesan_server_diteruskan_untuk_bulan_terkunci(monkeypatch):
    pasang(monkeypatch, FakeResponse(409, {"success": False, "error": {"code": "MONTH_LOCKED", "message": "Gaji bulan 2027-01 sudah dikunci."}}))
    with pytest.raises(api.ApiError) as err:
        api.push_schedules("T", [{"userId": "u", "date": "2027-01-05", "shiftId": None}])
    assert err.value.code == "MONTH_LOCKED" and "dikunci" in str(err.value)


def test_jaringan_mati_dan_timeout_berbahasa_indonesia(monkeypatch):
    pasang(monkeypatch, error=requests.ConnectionError("x"))
    with pytest.raises(api.ApiError, match="Tidak dapat terhubung"):
        api.fetch_dashboard_payload("T")
    pasang(monkeypatch, error=requests.Timeout())
    with pytest.raises(api.ApiError, match="terlalu lama"):
        api.fetch_dashboard_payload("T")


def test_respons_bukan_json_tidak_membocorkan_isi(monkeypatch):
    pasang(monkeypatch, FakeResponse(502, None))
    with pytest.raises(api.ApiError, match="502"):
        api.fetch_dashboard_payload("T")


def test_token_tidak_boleh_lewat_http_biasa(monkeypatch):
    monkeypatch.setenv("KHP_API_URL", "http://khp-api.example.com/api/v1")
    with pytest.raises(api.ApiError, match="https"):
        api.api_base_url()
