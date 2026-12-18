"""Dasbor Kedai Hitam Putih (Streamlit): analitik kehadiran, gaji, dan rekomendasi jadwal shift.

Dibuka dari menu Dasbor di aplikasi KHP (token singkat lewat `?token=`). Lihat dashboard/README.md.
Alur halaman: sesi -> data dari API -> tema -> filter dan KPI -> grafik -> rekomendasi jadwal.
"""
import calendar
import datetime

from matplotlib.lines import Line2D
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import streamlit as st

st.set_page_config(
    page_title="Dasbor Kedai Hitam Putih",
    page_icon="https://khp-web.vercel.app/favicon.svg",
    layout="wide",
    initial_sidebar_state="collapsed",
)

from khp import auth, theme  # noqa: E402  (set_page_config harus menjadi perintah Streamlit pertama)
from khp.api import ApiError, fetch_dashboard_payload, push_schedules  # noqa: E402
from khp.components import render_khp_alasan_html, render_khp_roster_html  # noqa: E402
from khp.data import Frames, build_frames, build_rekap_gaji  # noqa: E402
from khp.plotting import (  # noqa: E402
    configure as configure_plotting,
    draw_rounded_bar,
    draw_stacked_capsule_column,
    format_compact_idr,
    format_full_idr,
    style_clean_axes,
)
from khp.roster import (  # noqa: E402
    MAP_HARI_ID,
    URUTAN_HARI_ID,
    compute_employee_shift_profiles,
    generate_fair_monthly_roster,
)
from khp.theme import BLUE_MAIN, GREEN_MAIN, RED_MAIN, STACK_PALETTE, YELLOW_MAIN  # noqa: E402

MONTHS_LOADED = 4  # bulan terakhir (termasuk bulan berjalan) yang dimuat dari server

# ---------------------------------------------------------------- tema
is_dark = theme.is_dark_mode()

P = theme.palette_for(is_dark)
st.markdown(theme.global_css(P), unsafe_allow_html=True)
configure_plotting(P)

# ---------------------------------------------------------------- sesi dan data
token = auth.require_token()


@st.cache_data(ttl=120, max_entries=8, show_spinner="Menyinkronkan data terbaru dari server KHP...")
def load_frames(token: str) -> Frames:
    """Kunci cache memuat token, sehingga data satu sesi tidak pernah dibagikan ke sesi lain."""
    return build_frames(fetch_dashboard_payload(token, months=MONTHS_LOADED))


try:
    frames = load_frames(token)
except ApiError as err:
    if err.session_expired:
        auth.end_session(str(err))
    st.error(f"Gagal memuat data dari server: {err}")
    st.stop()

df_bersih_all = frames.bersih
df_karyawan_all = frames.karyawan
df_shift_all = frames.shift
hari_ini = datetime.date.fromisoformat(frames.today) if frames.today else datetime.date.today()
bulan_depan = (hari_ini.replace(day=1) + datetime.timedelta(days=32)).replace(day=1)

# DASBOR KEDAI HITAM PUTIH
with st.container(border=True):
    header_placeholder = st.empty()

    # BARIS FILTER
    f_col1, f_col2, f_col3 = st.columns(3)

    with f_col1:
        bulan_options = sorted(df_bersih_all["bulan"].dropna().unique().tolist())
        selected_months = st.multiselect(
            label="Periode Bulan",
            options=bulan_options,
            default=[],
            placeholder="Semua Bulan"
        )

    with f_col2:
        emp_options = sorted(df_bersih_all["karyawan"].dropna().unique().tolist())
        selected_emps = st.multiselect(
            label="Nama Karyawan",
            options=emp_options,
            default=[],
            placeholder="Semua Karyawan"
        )

    with f_col3:
        shift_options = sorted(df_bersih_all["shift"].dropna().unique().tolist())
        selected_shifts = st.multiselect(
            label="Jenis Shift",
            options=shift_options,
            default=[],
            placeholder="Semua Shift"
        )

    # TERAPKAN FILTER
    main_df = df_bersih_all.copy()
    if selected_months:
        main_df = main_df[main_df["bulan"].isin(selected_months)]
    if selected_emps:
        main_df = main_df[main_df["karyawan"].isin(selected_emps)]
    if selected_shifts:
        main_df = main_df[main_df["shift"].isin(selected_shifts)]

    if main_df.empty:
        st.warning("Tidak ada data presensi pada kombinasi filter yang dipilih.")
        st.stop()

    rekap_gaji_df = build_rekap_gaji(main_df, df_karyawan_all, frames.payroll)

    tgl_min = pd.to_datetime(main_df["tanggal"]).min().strftime("%d %b %Y")
    tgl_max = pd.to_datetime(main_df["tanggal"]).max().strftime("%d %b %Y")
    emp_label = f" | Karyawan: {', '.join(selected_emps)}" if selected_emps else " | Seluruh Karyawan"

    header_placeholder.markdown(f"""
    <div>
        <div class="dashboard-title">Dasbor Kedai Hitam Putih</div>
        <div class="reporting-period">Periode Operasional: {tgl_min} – {tgl_max}{emp_label}</div>
    </div>
    """, unsafe_allow_html=True)

    st.markdown("<div style='height: 0.45rem;'></div>", unsafe_allow_html=True)

    # 4 KARTU KPI UTAMA
    total_jadwal = len(main_df)
    hadir_tepat = int((main_df["status"] == "hadir").sum())
    terlambat_cnt = int((main_df["status"] == "terlambat").sum())
    hadir_pct = (hadir_tepat / total_jadwal * 100) if total_jadwal > 0 else 0.0
    terlambat_pct = (terlambat_cnt / total_jadwal * 100) if total_jadwal > 0 else 0.0
    total_potongan_all = int(rekap_gaji_df["total_potongan"].sum())
    proyeksi_gaji_all = int(rekap_gaji_df["proyeksi_gaji_bulan_ini"].sum())

    k1, k2, k3, k4 = st.columns(4)

    with k1:
        st.markdown(f"""
        <div class="kpi-card">
            <div class="kpi-value" style="color: {GREEN_MAIN};">{hadir_pct:.2f}%</div>
            <div class="kpi-label">Hadir Toleransi</div>
        </div>
        """, unsafe_allow_html=True)

    with k2:
        st.markdown(f"""
        <div class="kpi-card warn">
            <div class="kpi-value" style="color: {YELLOW_MAIN};">{terlambat_cnt}x ({terlambat_pct:.1f}%)</div>
            <div class="kpi-label">Terlambat</div>
        </div>
        """, unsafe_allow_html=True)

    with k3:
        st.markdown(f"""
        <div class="kpi-card danger">
            <div class="kpi-value" style="color: {RED_MAIN};">{format_compact_idr(total_potongan_all)}</div>
            <div class="kpi-label">Total Potongan &amp; Kasbon</div>
        </div>
        """, unsafe_allow_html=True)

    with k4:
        st.markdown(f"""
        <div class="kpi-card neutral">
            <div class="kpi-value" style="color: {BLUE_MAIN};">{format_compact_idr(proyeksi_gaji_all)}</div>
            <div class="kpi-label">Gaji Bersih</div>
        </div>
        """, unsafe_allow_html=True)

    st.markdown("<div style='height: 0.95rem;'></div>", unsafe_allow_html=True)

    # TREN MINGGUAN HADIR & TERLAMBAT PER SHIFT
    tren_pekan = (
        pd.crosstab([main_df["pekan"], main_df["shift"]], main_df["status"], normalize="index") * 100
    ).round(2)

    FIG_SIZE_STD = (7.8, 3.95)
    r2_col1, r2_col2 = st.columns(2)

    with r2_col1:
        with st.container(border=True):
            st.markdown("""
            <div class="chart-header-box">
                <div class="chart-title">Tren Mingguan Persentase Hadir per Shift</div>
                <div class="chart-subtitle">Perbandingan Ketepatan jam masuk Shift Pagi vs Malam</div>
            </div>
            """, unsafe_allow_html=True)

            fig, ax = plt.subplots(figsize=FIG_SIZE_STD, facecolor=P.BG_CARD)
            style_clean_axes(ax, grid_axis="y")

            if "hadir" in tren_pekan.columns:
                hadir_unstack = tren_pekan["hadir"].unstack().fillna(0)
                hadir_unstack.index = [f"Mgg {i+1}" for i in range(len(hadir_unstack))]
                palette_shift = {"Pagi": GREEN_MAIN, "Malam": BLUE_MAIN}
                for sh in hadir_unstack.columns:
                    c = palette_shift.get(sh, GREEN_MAIN)
                    ax.plot(
                        hadir_unstack.index,
                        hadir_unstack[sh],
                        marker="o",
                        markersize=7.0,
                        markerfacecolor=P.BG_CARD,
                        markeredgecolor=c,
                        markeredgewidth=2.3,
                        linewidth=2.4,
                        color=c,
                        label=f"Shift {sh}"
                    )

            ax.set_yticks([0, 25, 50, 75, 100])
            ax.set_yticklabels(["0%", "25%", "50%", "75%", "100%"])
            ax.set_ylim(-5, 112)
            ax.legend(
                frameon=False,
                labelcolor=P.TEXT_MUTE,
                fontsize=8.8,
                loc="lower center",
                bbox_to_anchor=(0.5, 1.03),
                ncol=2,
                columnspacing=1.8
            )

            plt.tight_layout()
            st.pyplot(fig)

    with r2_col2:
        with st.container(border=True):
            st.markdown("""
            <div class="chart-header-box">
                <div class="chart-title">Tren Mingguan Persentase Terlambat</div>
            </div>
            """, unsafe_allow_html=True)

            fig, ax = plt.subplots(figsize=FIG_SIZE_STD, facecolor=P.BG_CARD)
            style_clean_axes(ax, grid_axis="y")

            if "terlambat" in tren_pekan.columns:
                telat_unstack = tren_pekan["terlambat"].unstack().fillna(0)
                telat_unstack.index = [f"Mgg {i+1}" for i in range(len(telat_unstack))]
                palette_telat = {"Pagi": YELLOW_MAIN, "Malam": BLUE_MAIN}
                for sh in telat_unstack.columns:
                    c = palette_telat.get(sh, YELLOW_MAIN)
                    ax.plot(
                        telat_unstack.index,
                        telat_unstack[sh],
                        marker="o",
                        markersize=7.0,
                        markerfacecolor=P.BG_CARD,
                        markeredgecolor=c,
                        markeredgewidth=2.3,
                        linewidth=2.4,
                        color=c,
                        label=f"Shift {sh}"
                    )

            ax.set_yticks([0, 15, 30, 45])
            ax.set_yticklabels(["0%", "15%", "30%", "45%"])
            ax.set_ylim(-3, 52)
            ax.legend(
                frameon=False,
                labelcolor=P.TEXT_MUTE,
                fontsize=8.8,
                loc="lower center",
                bbox_to_anchor=(0.5, 1.03),
                ncol=2,
                columnspacing=1.8
            )

            plt.tight_layout()
            st.pyplot(fig)

    # PERINGKAT KETERLAMBATAN & POLA HARI OPERASIONAL
    eksplorasi_karyawan = (
        main_df.groupby("karyawan")
        .agg(
            total_jadwal=("tanggal", "count"),
            hadir=("status", lambda s: (s == "hadir").sum()),
            terlambat=("status", lambda s: (s == "terlambat").sum()),
            total_menit_telat=("menit_telat", "sum"),
            izin_sakit=("status", lambda s: s.isin(["izin", "sakit"]).sum()),
            alpa=("status", lambda s: (s == "alpa").sum()),
            izin_ditolak=("status", lambda s: (s == "izin_ditolak").sum()),
        )
        .sort_values(by=["terlambat", "total_menit_telat"], ascending=False)
    )

    r3_col1, r3_col2 = st.columns(2)

    with r3_col1:
        with st.container(border=True):
            st.markdown("""
            <div class="chart-header-box">
                <div class="chart-title">Peringkat Kejadian Terlambat</div>
                <div class="chart-subtitle">Jumlah keterlambatan beserta akumulasi menit keterlambatan</div>
            </div>
            """, unsafe_allow_html=True)

            emp_plot = eksplorasi_karyawan.sort_values(by=["terlambat", "total_menit_telat"], ascending=True)
            fig, ax = plt.subplots(figsize=FIG_SIZE_STD, facecolor=P.BG_CARD)
            style_clean_axes(ax, grid_axis=None)

            n_emp = len(emp_plot)
            max_val = max(emp_plot["terlambat"].max(), 1)
            track_full = max_val * 1.38
            bar_h = 0.44
            rx = track_full * 0.016
            ry = bar_h * 0.44

            for idx, (nama, row) in enumerate(emp_plot.iterrows()):
                val = row["terlambat"]
                draw_rounded_bar(ax, 0, idx - bar_h / 2, track_full, bar_h, P.TRACK_WARN, rx, ry, zorder=2)
                if val > 0:
                    draw_rounded_bar(ax, 0, idx - bar_h / 2, val, bar_h, YELLOW_MAIN, rx, ry, zorder=3)
                    ax.text(
                        val + track_full * 0.022,
                        idx,
                        f"{int(val)}x ({int(row['total_menit_telat'])} mnt)",
                        va="center", fontsize=8.8, fontweight="bold", color=P.TEXT_PRIMARY, zorder=4
                    )
                else:
                    ax.text(
                        track_full * 0.025,
                        idx,
                        "0x (0 mnt)",
                        va="center", fontsize=8.6, color=P.TEXT_MUTE, zorder=4
                    )

            ax.set_yticks(range(n_emp))
            ax.set_yticklabels([n.split()[0] for n in emp_plot.index], fontweight="bold", color=P.TEXT_PRIMARY, fontsize=9.5)
            ax.set_xticks([])
            ax.set_xlim(0, track_full)
            ax.set_ylim(-0.6, max(n_emp - 0.4, 0.6))
            ax.margins(x=0)

            plt.tight_layout()
            st.pyplot(fig)

    with r3_col2:
        with st.container(border=True):
            st.markdown("""
            <div class="chart-header-box">
                <div class="chart-title">Frekuensi Keterlambatan Berdasarkan Hari &amp; Shift</div>
            </div>
            """, unsafe_allow_html=True)

            pola_hari_shift = (
                main_df[main_df["status"] == "terlambat"]
                .groupby(["hari", "shift"])
                .size()
                .unstack(fill_value=0)
                .reindex(URUTAN_HARI_ID)
                .fillna(0)
            )

            fig, ax = plt.subplots(figsize=FIG_SIZE_STD, facecolor=P.BG_CARD)
            style_clean_axes(ax, grid_axis=None)

            x_idx = np.arange(len(URUTAN_HARI_ID))
            pagi_vals = pola_hari_shift["Pagi"].values if "Pagi" in pola_hari_shift.columns else np.zeros(len(URUTAN_HARI_ID))
            malam_vals = pola_hari_shift["Malam"].values if "Malam" in pola_hari_shift.columns else np.zeros(len(URUTAN_HARI_ID))
            totals_hari = pagi_vals + malam_vals
            max_h = max(totals_hari.max(), 4) * 1.16

            w_bar = 0.46
            rx_v = w_bar * 0.22
            ry_v = max_h * 0.03

            for i in range(len(URUTAN_HARI_ID)):
                draw_rounded_bar(
                    ax, x_idx[i] - w_bar / 2, 0, w_bar, max_h * 0.88,
                    P.TRACK_NEUTRAL, rx_v, ry_v, round_bottom=True, round_top=True, zorder=2
                )

                draw_stacked_capsule_column(
                    ax=ax,
                    x_center=x_idx[i],
                    width=w_bar,
                    segments=[(pagi_vals[i], YELLOW_MAIN), (malam_vals[i], BLUE_MAIN)],
                    radius_x=rx_v,
                    radius_y=ry_v,
                    base_zorder=3
                )

                ax.text(
                    x_idx[i],
                    max_h * 0.91,
                    f"{int(totals_hari[i])}",
                    ha="center", va="bottom", fontsize=9.2, fontweight="bold", color=P.TEXT_PRIMARY
                )

            legend_handles = [
                Line2D([0], [0], marker="s", color="none", markerfacecolor=YELLOW_MAIN, markersize=8, label="Shift Pagi"),
                Line2D([0], [0], marker="s", color="none", markerfacecolor=BLUE_MAIN, markersize=8, label="Shift Malam"),
            ]
            ax.legend(
                handles=legend_handles,
                frameon=False,
                labelcolor=P.TEXT_MUTE,
                fontsize=8.8,
                loc="lower center",
                bbox_to_anchor=(0.5, 1.03),
                ncol=2,
                columnspacing=1.8
            )

            ax.set_xticks(x_idx)
            ax.set_xticklabels([h[:3] for h in URUTAN_HARI_ID], fontsize=9.2, color=P.TEXT_MUTE)
            ax.set_yticks([])
            ax.set_xlim(-0.6, len(URUTAN_HARI_ID) - 0.4)
            ax.set_ylim(0, max_h * 1.05)

            plt.tight_layout()
            st.pyplot(fig)

    # KOMPOSISI POTONGAN PER BULAN & AKUMULASI PER KARYAWAN
    komposisi_bulan = rekap_gaji_df.groupby("bulan")[[
        "denda_telat", "potongan_alpa_ditolak", "penalti_25rb", "kasbon"
    ]].sum()

    potongan_karyawan = (
        rekap_gaji_df.groupby("karyawan")[[
            "denda_telat", "potongan_alpa_ditolak", "penalti_25rb", "kasbon"
        ]]
        .sum()
    )
    potongan_karyawan["total_semua"] = potongan_karyawan.sum(axis=1)
    potongan_karyawan = potongan_karyawan.sort_values(by="total_semua", ascending=True)

    r4_col1, r4_col2 = st.columns(2)

    with r4_col1:
        with st.container(border=True):
            st.markdown("""
            <div class="chart-header-box">
                <div class="chart-title">Komposisi Total Potongan Gaji per Bulan</div>
                <div class="chart-subtitle">Proporsi denda terlambat, potongan gaji harian, penalti, dan kasbon</div>
            </div>
            """, unsafe_allow_html=True)

            fig, ax = plt.subplots(figsize=FIG_SIZE_STD, facecolor=P.BG_CARD)
            style_clean_axes(ax, grid_axis="y")

            bulan_list = komposisi_bulan.index.tolist()
            n_b = len(bulan_list)
            x_b = np.arange(n_b)
            totals_b = komposisi_bulan.sum(axis=1).values
            max_b = max(totals_b.max(), 100000) * 1.18

            w_b = 0.34 if n_b <= 3 else 0.45
            rx_b = w_b * 0.14
            ry_b = max_b * 0.024

            cols_stack = ["denda_telat", "potongan_alpa_ditolak", "penalti_25rb", "kasbon"]

            for i in range(n_b):
                segs = [(komposisi_bulan.iloc[i][c_name], c_hex) for c_name, c_hex in zip(cols_stack, STACK_PALETTE)]
                draw_stacked_capsule_column(
                    ax=ax,
                    x_center=x_b[i],
                    width=w_b,
                    segments=segs,
                    radius_x=rx_b,
                    radius_y=ry_b,
                    base_zorder=3
                )

                ax.text(
                    x_b[i],
                    totals_b[i] + max_b * 0.03,
                    format_full_idr(totals_b[i]),
                    ha="center", va="bottom", fontweight="bold", fontsize=9.0, color=P.TEXT_PRIMARY
                )

            leg_b = [
                Line2D([0], [0], marker="s", color="none", markerfacecolor=STACK_PALETTE[0], markersize=7.5, label="Denda Telat"),
                Line2D([0], [0], marker="s", color="none", markerfacecolor=STACK_PALETTE[1], markersize=7.5, label="Alpa/Ditolak"),
                Line2D([0], [0], marker="s", color="none", markerfacecolor=STACK_PALETTE[2], markersize=7.5, label="Penalti 25rb"),
                Line2D([0], [0], marker="s", color="none", markerfacecolor=STACK_PALETTE[3], markersize=7.5, label="Kasbon"),
            ]
            ax.legend(
                handles=leg_b,
                frameon=False,
                labelcolor=P.TEXT_MUTE,
                fontsize=8.3,
                loc="lower center",
                bbox_to_anchor=(0.5, 1.03),
                ncol=4,
                columnspacing=1.1,
                handletextpad=0.4
            )

            ax.set_xticks(x_b)
            ax.set_xticklabels(bulan_list, fontsize=9.5, fontweight="bold", color=P.TEXT_PRIMARY)
            ax.set_yticks([])
            ax.set_xlim(-0.6, max(n_b - 0.4, 0.8))
            ax.set_ylim(0, max_b)

            plt.tight_layout()
            st.pyplot(fig)

    with r4_col2:
        with st.container(border=True):
            st.markdown("""
            <div class="chart-header-box">
                <div class="chart-title">Akumulasi Potongan &amp; Kasbon per Karyawan</div>
            </div>
            """, unsafe_allow_html=True)

            fig, ax = plt.subplots(figsize=FIG_SIZE_STD, facecolor=P.BG_CARD)
            style_clean_axes(ax, grid_axis=None)

            n_k = len(potongan_karyawan)
            max_rp = max(potongan_karyawan["total_semua"].max(), 100000)
            track_rp_full = max_rp * 1.35
            bar_h_k = 0.44
            rx_k = track_rp_full * 0.016
            ry_k = bar_h_k * 0.44

            for idx, (nama, row) in enumerate(potongan_karyawan.iterrows()):
                tot_v = row["total_semua"]
                draw_rounded_bar(ax, 0, idx - bar_h_k / 2, track_rp_full, bar_h_k, P.TRACK_DANGER, rx_k, ry_k, zorder=2)

                if tot_v > 0:
                    draw_rounded_bar(ax, 0, idx - bar_h_k / 2, tot_v, bar_h_k, RED_MAIN, rx_k, ry_k, zorder=3)
                    ax.text(
                        tot_v + track_rp_full * 0.022,
                        idx,
                        format_full_idr(tot_v),
                        va="center", fontsize=8.8, fontweight="bold", color=P.TEXT_PRIMARY, zorder=4
                    )
                else:
                    ax.text(
                        track_rp_full * 0.025,
                        idx,
                        "Rp0",
                        va="center", fontsize=8.6, color=P.TEXT_MUTE, zorder=4
                    )

            ax.set_yticks(range(n_k))
            ax.set_yticklabels([n.split()[0] for n in potongan_karyawan.index], fontweight="bold", color=P.TEXT_PRIMARY, fontsize=9.5)
            ax.set_xticks([])
            ax.set_xlim(0, track_rp_full)
            ax.set_ylim(-0.6, max(n_k - 0.4, 0.6))
            ax.margins(x=0)

            plt.tight_layout()
            st.pyplot(fig)


st.markdown("<div style='height: 1.15rem;'></div>", unsafe_allow_html=True)
# REKOMENDASI JADWAL SHIFT (HANYA KARYAWAN AKTIF)
with st.container(border=True):
    df_karyawan_aktif = df_karyawan_all[df_karyawan_all["is_active"] == True].copy()
    if df_karyawan_aktif.empty:
        st.warning("Tidak ada karyawan aktif yang dapat dijadwalkan.")
        st.stop()

    profiles_all = compute_employee_shift_profiles(df_bersih_all, df_karyawan_aktif, max_months=3)
    n_total_karyawan = len(df_karyawan_aktif)

    nama_bulan_id = {
        1: "Januari", 2: "Februari", 3: "Maret", 4: "April",
        5: "Mei", 6: "Juni", 7: "Juli", 8: "Agustus",
        9: "September", 10: "Oktober", 11: "November", 12: "Desember"
    }
    rev_bulan_id = {v: k for k, v in nama_bulan_id.items()}

    reco_header_placeholder = st.empty()

    # Pengaturan: Bulan, Tahun, Personel Pagi, Personel Malam
    cfg_c1, cfg_c2, cfg_c3, cfg_c4 = st.columns([1.15, 0.95, 1.0, 1.0])
    opsi_tahun = list(range(hari_ini.year, hari_ini.year + 6))

    with cfg_c1:
        target_bulan_nama = st.selectbox(
            "Bulan Target Jadwal",
            options=list(nama_bulan_id.values()),
            index=bulan_depan.month - 1,  # bawaan: bulan depan (jadwal disusun sebelum bulannya mulai)
            key="reco_bulan"
        )
    with cfg_c2:
        target_tahun = st.selectbox(
            "Tahun Target",
            options=opsi_tahun,
            index=opsi_tahun.index(bulan_depan.year),
            key="reco_tahun"
        )
    with cfg_c3:
        kebutuhan_pagi = st.number_input(
            "Personel Shift Pagi / Hari",
            min_value=1, max_value=max(1, n_total_karyawan - 1), value=min(2, max(1, n_total_karyawan - 1)), step=1,
            key="reco_pagi"
        )
    with cfg_c4:
        max_malam_valid = max(1, n_total_karyawan - int(kebutuhan_pagi))
        kebutuhan_malam = st.number_input(
            "Personel Shift Malam / Hari",
            min_value=1, max_value=max_malam_valid, value=min(2, max_malam_valid), step=1,
            key="reco_malam"
        )

    target_bulan_num = rev_bulan_id[target_bulan_nama]
    n_days_target = calendar.monthrange(int(target_tahun), int(target_bulan_num))[1]

    # Pengaturan (Opsional): Hari Tutup Rutin Kedai & Tanggal Merah / Libur Khusus
    lib_c1, lib_c2 = st.columns(2)
    with lib_c1:
        hari_tutup_rutin = st.multiselect(
            "Hari Tutup Rutin Kedai (Opsional)",
            options=URUTAN_HARI_ID,
            default=[],
            placeholder="Buka setiap hari (pilih jika ada hari tutup rutin, misal Senin/Minggu)",
            key="reco_hari_tutup"
        )
    with lib_c2:
        tanggal_merah_khusus = st.multiselect(
            "Tanggal Merah / Tutup Khusus (Opsional)",
            options=list(range(1, n_days_target + 1)),
            default=[],
            placeholder="Pilih tanggal libur tambahan (misal 1, 17, 25)",
            key="reco_tgl_merah"
        )

    hist_bln_aktif = next(iter(profiles_all.values())).get("histori_bulan", []) if profiles_all else []
    if hist_bln_aktif:
        hist_info = f"Histori: {len(hist_bln_aktif)} bulan terbaru ({hist_bln_aktif[0]} s.d. {hist_bln_aktif[-1]})"
    else:
        hist_info = "Histori: belum tersedia"

    reco_header_placeholder.markdown(f"""
    <div>
        <div class="dashboard-title">Rekomendasi Jadwal Shift</div>
        <div class="reporting-period">Rekomendasi Jadwal Shift Berbasis Ketepatan Jam Masuk untuk {target_bulan_nama} {target_tahun} • {hist_info}</div>
    </div>
    """, unsafe_allow_html=True)

    df_grid_reco, df_long_reco = generate_fair_monthly_roster(
        tahun=int(target_tahun),
        bulan_num=int(target_bulan_num),
        df_karyawan_target=df_karyawan_aktif,
        profiles=profiles_all,
        pagi_per_hari=int(kebutuhan_pagi),
        malam_per_hari=int(kebutuhan_malam),
        closed_weekdays=hari_tutup_rutin,
        closed_dates=tanggal_merah_khusus,
    )

    st.markdown(
        f"<div style='font-size:0.84rem; color:{P.TEXT_MUTE}; margin: 0.45rem 0 0.65rem 0;'>"
        f"Untuk menerapkan langsung ke aplikasi atau mengunduh versi CSV, gunakan tombol di bawah tabel. "
        f"Pengubahan manual tetap dapat dilakukan lewat menu <strong>Karyawan &amp; Jadwal → Jadwal shift</strong>.</div>",
        unsafe_allow_html=True
    )

    # Tabel Matriks Jadwal
    st.markdown(render_khp_roster_html(df_grid_reco), unsafe_allow_html=True)

    # Tabel Alasan Rekomendasi
    alasan_rows = []
    for emp_name, row_vals in df_grid_reco.iterrows():
        vals = row_vals.tolist()
        n_p = vals.count("P")
        n_m = vals.count("M")
        n_off = vals.count("—")
        pola_list = profiles_all[emp_name]["alasan_pola"]

        alasan_rows.append({
            "Karyawan": emp_name,
            "Pagi (P)": n_p,
            "Malam (M)": n_m,
            "Libur (—)": n_off,
            "Alasan": ", ".join(pola_list),
        })

    df_alasan_summary = pd.DataFrame(alasan_rows)

    st.markdown(
        f"<div style='font-size:0.84rem; color:{P.TEXT_MUTE}; margin: 0.85rem 0 0.45rem 0;'>"
        f"<strong>Keterangan Rekomendasi</strong></div>",
        unsafe_allow_html=True
    )
    st.markdown(render_khp_alasan_html(df_alasan_summary, P.TEXT_MUTE), unsafe_allow_html=True)

    # Data ekspor CSV dan jadwal yang akan dikirim ke aplikasi (PUT /schedules)
    emp_id_lookup = dict(zip(df_karyawan_aktif["name"], df_karyawan_aktif["id"]))
    shift_aktif = df_shift_all[df_shift_all["is_active"] == True]
    shift_id_lookup = dict(zip(shift_aktif["name"], shift_aktif["id"]))
    shift_hilang = [n for n in ("Pagi", "Malam") if n not in shift_id_lookup]

    final_rows_export = []
    items_to_push = []
    n_isi = n_kosong = n_lampau = 0

    for emp_name, row_vals in df_grid_reco.iterrows():
        uid = emp_id_lookup.get(emp_name, "")
        for idx_col, kode in enumerate(row_vals.tolist(), start=1):
            tgl_kerja = f"{int(target_tahun)}-{int(target_bulan_num):02d}-{idx_col:02d}"
            if kode in ["P", "M"]:
                nama_shift = "Pagi" if kode == "P" else "Malam"
                final_rows_export.append({
                    "user_id": uid,
                    "employee_name": emp_name,
                    "work_date": tgl_kerja,
                    "shift": nama_shift,
                })
            if tgl_kerja < frames.today:
                n_lampau += 1  # riwayat tidak diubah dari dasbor
                continue
            if not uid:
                continue
            if kode in ["P", "M"] and shift_id_lookup.get("Pagi" if kode == "P" else "Malam"):
                items_to_push.append({
                    "userId": uid,
                    "date": tgl_kerja,
                    "shiftId": shift_id_lookup["Pagi" if kode == "P" else "Malam"],
                })
                n_isi += 1
            elif kode == "—":
                items_to_push.append({"userId": uid, "date": tgl_kerja, "shiftId": None})
                n_kosong += 1

    df_export_csv = pd.DataFrame(final_rows_export)
    csv_bytes = df_export_csv.to_csv(index=False).encode("utf-8")

    dl_c1, dl_c2, _ = st.columns([1.2, 1.8, 2.0])
    with dl_c1:
        st.download_button(
            label="Unduh (.csv)",
            data=csv_bytes,
            file_name=f"rekomendasi_jadwal_{int(target_tahun)}_{int(target_bulan_num):02d}.csv",
            mime="text/csv",
            use_container_width=True,
        )

    # Menerapkan ke aplikasi: wajib dikonfirmasi, karena jadwal pada tanggal tersebut akan DIGANTI.
    st.markdown("<div style='height: 0.6rem;'></div>", unsafe_allow_html=True)
    if shift_hilang:
        st.warning(
            "Penerapan langsung dinonaktifkan: shift " + " dan ".join(f"**{n}**" for n in shift_hilang)
            + " tidak ditemukan atau nonaktif di aplikasi. Rekomendasi ini hanya mendukung shift Pagi dan Malam."
        )
    elif not items_to_push:
        st.info("Tidak ada tanggal yang bisa diterapkan: seluruh bulan target sudah lewat.")
    else:
        awal = min(i["date"] for i in items_to_push)
        catatan_lampau = f" {n_lampau} sel tanggal lampau dilewati." if n_lampau else ""
        konfirmasi = st.checkbox(
            f"Ganti jadwal {target_bulan_nama} {int(target_tahun)} mulai {awal} untuk {n_total_karyawan} karyawan aktif: "
            f"{n_isi} shift diisi dan {n_kosong} hari dikosongkan (libur).{catatan_lampau} "
            "Jadwal yang sudah ada pada tanggal itu akan diganti.",
            key="reco_konfirmasi",
        )
        if st.button("Terapkan ke Jadwal Aplikasi", disabled=not konfirmasi, key="reco_terapkan"):
            try:
                with st.spinner("Menerapkan jadwal..."):
                    push_schedules(token, items_to_push)
                load_frames.clear()
                st.success(
                    f"Jadwal {target_bulan_nama} {int(target_tahun)} berhasil diterapkan. "
                    "Lihat atau ubah di menu Karyawan & Jadwal → Jadwal shift."
                )
            except ApiError as err:
                if err.session_expired:
                    auth.end_session(str(err))
                st.error(f"Gagal menerapkan jadwal: {err}")

st.caption("Kedai Hitam Putih • Asah 2026")
