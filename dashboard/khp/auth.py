"""Sesi dasbor: token dari aplikasi utama (query `?token=`) dipindahkan ke memori sesi lalu dihapus dari URL."""
import streamlit as st

TOKEN_KEY = "khp_token"

_NEED_LOGIN = (
    "Buka dasbor dari menu **Dasbor** di aplikasi Kedai Hitam Putih. "
    "Dasbor ini tidak memiliki halaman masuk sendiri."
)


def _read_url_token() -> str:
    raw = st.query_params.get("token", "")
    if isinstance(raw, list):
        raw = raw[0] if raw else ""
    return str(raw).strip()


def current_token() -> str | None:
    """Token aktif. Token baru di URL (mis. setelah 'Muat ulang dasbor') menggantikan yang lama."""
    url_token = _read_url_token()
    if url_token:
        st.session_state[TOKEN_KEY] = url_token
        try:
            del st.query_params["token"]  # jangan biarkan token tertinggal di bilah alamat/riwayat
        except KeyError:
            pass
    return st.session_state.get(TOKEN_KEY) or None


def require_token() -> str:
    """Token untuk memanggil API; bila belum ada, tampilkan petunjuk dan hentikan halaman."""
    token = current_token()
    if not token:
        st.info(_NEED_LOGIN)
        st.stop()
    return token


def end_session(message: str) -> None:
    """Token ditolak/kedaluwarsa: buang dari memori, tampilkan pesan, hentikan halaman."""
    st.session_state.pop(TOKEN_KEY, None)
    st.warning(f"{message}  \nBuka ulang dari menu **Dasbor** di aplikasi (tombol *Muat ulang dasbor*).")
    st.stop()
