import datetime
import requests
import pandas as pd
import streamlit as st

BASE_URL = st.secrets.get("KHP_API_URL", "https://khp-api.vercel.app/api/v1")


def _login_request(username: str, password: str) -> str:
    resp = requests.post(
        f"{BASE_URL}/auth/login",
        json={"username": username, "password": password},
        timeout=15,
    )
    resp.raise_for_status()
    payload = resp.json().get("data", {})
    token = payload.get("token") or payload.get("accessToken")
    if not token:
        raise ValueError("Token JWT tidak ditemukan pada respons login.")
    return token


def get_auth_token() -> str:
    # 1. Cek token dari URL
    url_token = str(st.query_params.get("token", "")).strip()
    if url_token:
        return url_token

    # 2. Cek token dari sesi login manual
    if st.session_state.get("khp_manual_token"):
        return st.session_state["khp_manual_token"]

    # 3. Coba login otomatis dari secrets.toml (jika ada)
    sec_user = st.secrets.get("KHP_USERNAME", "")
    sec_pass = st.secrets.get("KHP_PASSWORD", "")
    if sec_user and sec_pass and not st.session_state.get("khp_secret_failed"):
        try:
            token = _login_request(sec_user, sec_pass)
            st.session_state["khp_manual_token"] = token
            return token
        except Exception:
            st.session_state["khp_secret_failed"] = True

    # 4. Form login interaktif tanpa tahu username/password owner
    st.warning("Sesi login diperlukan (username/password owner berubah atau belum diatur).")
    with st.form("khp_login_form"):
        u_in = st.text_input("Username Owner")
        p_in = st.text_input("Password Owner", type="password")
        submitted = st.form_submit_button("Masuk ke Dasbor")
        if submitted:
            try:
                token = _login_request(u_in, p_in)
                st.session_state["khp_manual_token"] = token
                st.session_state["khp_secret_failed"] = False
                st.rerun()
            except Exception as err:
                st.error(f"Login gagal: {err}")
    st.stop()


def _headers() -> dict:
    return {
        "Authorization": f"Bearer {get_auth_token()}",
        "X-Requested-With": "XMLHttpRequest",
    }


def fetch_json(endpoint: str, params: dict | None = None):
    resp = requests.get(
        f"{BASE_URL}{endpoint}",
        headers=_headers(),
        params=params,
        timeout=20,
    )
    if resp.status_code == 401:
        st.session_state.pop("khp_manual_token", None)
        st.session_state["khp_secret_failed"] = True
        st.rerun()
    resp.raise_for_status()
    return resp.json().get("data")


def get_recent_months(n_months: int = 4) -> list[str]:
    """daftar N bulan terakhir berformat YYYY-MM hingga bulan berjalan"""
    today = datetime.date.today()
    months = []
    y, m = today.year, today.month
    for _ in range(n_months):
        months.append(f"{y:04d}-{m:02d}")
        m -= 1
        if m == 0:
            m = 12
            y -= 1
    return sorted(months)


@st.cache_data(ttl=120, show_spinner="Menyinkronkan data terbaru dari server KHP...")
def fetch_khp_tables(months: list[str] | None = None) -> dict:
    """Menarik seluruh tabel master, aturan aktif, dan transaksi bulanan dari backend"""
    if not months:
        months = get_recent_months(4)

    emp_raw = fetch_json("/employees") or []
    df_karyawan = pd.DataFrame(emp_raw).rename(
        columns={"dailyWage": "daily_wage", "isActive": "is_active"}
    )
    if df_karyawan.empty:
        df_karyawan = pd.DataFrame(columns=["id", "username", "name", "daily_wage", "is_active"])

    shift_raw = fetch_json("/shifts") or []
    df_shift = pd.DataFrame(shift_raw).rename(
        columns={
            "startTime": "start_time",
            "endTime": "end_time",
            "crossesMidnight": "crosses_midnight",
            "isActive": "is_active",
        }
    )
    if df_shift.empty:
        df_shift = pd.DataFrame(columns=["id", "name", "start_time", "end_time", "crosses_midnight", "is_active"])

    rules = fetch_json("/settings/rules") or {
        "late_tolerance_min": 20,
        "late_step_min": 10,
        "late_step_fine": 5000,
        "late_absent_min": 60,
        "rejected_leave_penalty": 25000,
    }

    emp_name_map = dict(zip(df_karyawan["id"], df_karyawan["name"]))
    jadwal_list, presensi_list, pengajuan_list = [], [], []

    for m in months:
        jadwal_list.extend(fetch_json("/schedules", {"month": m}) or [])
        presensi_list.extend(fetch_json("/attendance", {"month": m}) or [])
        pengajuan_list.extend(fetch_json("/requests", {"month": m}) or [])

    df_jadwal = pd.DataFrame(jadwal_list).rename(
        columns={"userId": "user_id", "date": "work_date", "shiftId": "shift_id", "shiftName": "shift"}
    )
    if not df_jadwal.empty:
        df_jadwal["employee_name"] = df_jadwal["user_id"].map(emp_name_map).fillna("Karyawan")
    else:
        df_jadwal = pd.DataFrame(columns=["user_id", "employee_name", "work_date", "shift_id", "shift"])

    df_presensi = pd.DataFrame(presensi_list).rename(
        columns={
            "userId": "user_id",
            "employeeName": "employee_name",
            "workDate": "work_date",
            "shiftName": "shift",
            "checkInAt": "check_in_at",
            "checkOutAt": "check_out_at",
            "lateMinutes": "late_minutes",
            "isSuspicious": "is_suspicious",
            "aiReasons": "ai_reasons",
            "ownerReview": "owner_review",
        }
    )
    if df_presensi.empty:
        df_presensi = pd.DataFrame(columns=[
            "id", "user_id", "employee_name", "work_date", "shift",
            "check_in_at", "check_out_at", "late_minutes",
            "is_suspicious", "ai_reasons", "owner_review"
        ])

    df_pengajuan = pd.DataFrame(pengajuan_list).rename(
        columns={
            "userId": "user_id",
            "employeeName": "employee_name",
            "startDate": "start_date",
            "endDate": "end_date",
            "decidedAt": "decided_at",
            "deductMonth": "deduct_month",
            "createdAt": "created_at",
        }
    )
    if df_pengajuan.empty:
        df_pengajuan = pd.DataFrame(columns=[
            "id", "user_id", "employee_name", "type", "start_date",
            "end_date", "amount", "status", "decided_at", "deduct_month", "created_at"
        ])

    return {
        "karyawan": df_karyawan,
        "shift": df_shift,
        "rules": rules,
        "jadwal": df_jadwal,
        "presensi": df_presensi,
        "pengajuan": df_pengajuan,
    }


def push_recommended_schedules(items: list[dict]) -> dict:
    resp = requests.put(
        f"{BASE_URL}/schedules",
        headers=_headers(),
        json={"items": items},
        timeout=25,
    )
    resp.raise_for_status()
    return resp.json().get("data", {})