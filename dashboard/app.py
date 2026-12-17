import calendar
import html
import json
import math
from matplotlib.lines import Line2D
import matplotlib.patches as patches
from matplotlib.path import Path
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import streamlit as st
import datetime
from api_client import fetch_khp_tables, push_recommended_schedules

st.set_page_config(
    page_title="Dasbor Kedai Hitam Putih",
    page_icon="https://khp-web.vercel.app/favicon.svg",
    layout="wide",
    initial_sidebar_state="collapsed"
)

URUTAN_HARI_ID = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"]
MAP_HARI_ID = {
    "Monday": "Senin",
    "Tuesday": "Selasa",
    "Wednesday": "Rabu",
    "Thursday": "Kamis",
    "Friday": "Jumat",
    "Saturday": "Sabtu",
    "Sunday": "Minggu"
}

# TEMA LIGHT/DARK (STREAMLIT)
query_theme = str(st.query_params.get("theme", "")).lower()

if query_theme in ["dark", "light"]:
    is_dark = (query_theme == "dark")
else:
    try:
        active_theme_type = getattr(st.context.theme, "type", "dark")
        is_dark = (str(active_theme_type).lower() == "dark")
    except Exception:
        is_dark = True

detected_theme = st.components.v1.html("""
<script>
(function() {
    const parentDoc = window.parent.document;
    const getThemeMode = () => {
        const appEl = parentDoc.querySelector('.stApp');
        if (appEl) {
            const bg = window.parent.getComputedStyle(appEl).backgroundColor;
            if (bg) {
                const rgb = bg.match(/\\d+/g);
                if (rgb && rgb.length >= 3) {
                    const lum = (0.299 * Number(rgb[0]) + 0.587 * Number(rgb[1]) + 0.114 * Number(rgb[2]));
                    return lum < 128 ? 'dark' : 'light';
                }
            }
        }
        return window.parent.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    };

    const current = getThemeMode();
    if (window.Streamlit) {
        window.Streamlit.setComponentValue(current);
    }
})();
</script>
""", height=0)

if detected_theme in ["dark", "light"] and detected_theme != query_theme:
    st.query_params["theme"] = detected_theme
    st.rerun()

# WARNA GRAFIK
BLUE_MAIN = "#1D4ED8"
YELLOW_MAIN = "#FBBF24"
GREEN_MAIN = "#0F7B4F"
RED_MAIN = "#B42318"

# Palet Komposisi Potongan Gaji per Bulan
STACK_PALETTE = [
    YELLOW_MAIN,
    RED_MAIN,
    BLUE_MAIN,
    GREEN_MAIN,
]

# PALET WARNA
if is_dark:
    BG_PAGE = "#080808"
    BG_CARD = "#141414"
    BG_INNER = "#262626"
    TEXT_PRIMARY = "#ededed"
    TEXT_MUTE = "#a3a39e"
    BORDER_LINE = "#2e2e2e"
    GRID_COLOR = "#222222"

    # Warna Tag Dark
    TAG_BG = "#0c2a1e"
    TAG_TEXT = "#34d399"
    TAG_BORDER = "#134e38"

    # Track Grafik Full Dark
    TRACK_WARN = "#2e2107"
    TRACK_DANGER = "#340f0f"
    TRACK_NEUTRAL = "#1f1f1f"

    # Tabel Gaya Panel Owner KHP (Dark)
    TBL_HEAD_BG = "#1b1b1b"
    TBL_ROW_BG = "#141414"
    TBL_ROW_HOVER = "#1b1b1b"
    TBL_DIVIDER = "#242424"
    BADGE_WARN_BG = "#2e2107"
    BADGE_WARN_TEXT = "#fbbf24"
    BADGE_OK_BG = "#0c2a1e"
    BADGE_OK_TEXT = "#34d399"
else:
    BG_PAGE = "#ececea"
    BG_CARD = "#ffffff"
    BG_INNER = "#e4e4e1"
    TEXT_PRIMARY = "#000000"
    TEXT_MUTE = "#5c5c58"
    BORDER_LINE = "#d9d9d5"
    GRID_COLOR = "#ececea"

    # Warna Tag Light
    TAG_BG = "#e1f3ea"
    TAG_TEXT = "#0f7b4f"
    TAG_BORDER = "#b7e2cd"

    # Track Grafik Full Light
    TRACK_WARN = "#fbefd5"
    TRACK_DANGER = "#fce8e6"
    TRACK_NEUTRAL = "#f1f0ec"

    # Tabel Gaya Panel Owner KHP (Light)
    TBL_HEAD_BG = "#f4f3ef"
    TBL_ROW_BG = "#ffffff"
    TBL_ROW_HOVER = "#f9f9f7"
    TBL_DIVIDER = "#ececea"
    BADGE_WARN_BG = "#fef3c7"
    BADGE_WARN_TEXT = "#b45309"
    BADGE_OK_BG = "#e1f3ea"
    BADGE_OK_TEXT = "#0f7b4f"

# CSS GLOBAL
st.markdown(f"""
<style>
@import url('https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700&family=Jost:wght@300;400;500&display=swap');

[data-testid="stSidebar"],
[data-testid="collapsedControl"],
section[data-testid="stSidebarNav"] {{
    display: none !important;
}}

html, body, [class*="css"] {{
    font-family: 'Figtree', ui-sans-serif, system-ui, sans-serif;
    background-color: {BG_PAGE};
    color: {TEXT_PRIMARY};
    -webkit-font-smoothing: antialiased;
}}

.stApp {{
    background-color: {BG_PAGE};
    color: {TEXT_PRIMARY};
}}

header[data-testid="stHeader"] {{
    background-color: transparent !important;
}}

.block-container {{
    padding-top: 1.1rem;
    padding-bottom: 1.8rem;
    max-width: 1400px;
}}

.dashboard-title {{
    font-family: 'Jost', 'Figtree', ui-sans-serif, system-ui, sans-serif !important;
    font-size: 2.0rem !important;
    font-weight: 400 !important;
    color: {TEXT_PRIMARY} !important;
    margin: 0 !important;
    line-height: 1.2 !important;
    letter-spacing: -0.015em !important;
}}

.reporting-period {{
    font-family: 'Figtree', ui-sans-serif, system-ui, sans-serif !important;
    font-size: 0.88rem !important;
    font-weight: 400 !important;
    color: {TEXT_MUTE} !important;
    margin: 0.25rem 0 0.85rem 0 !important;
}}

/* Label semua widget */
label[data-testid="stWidgetLabel"],
label[data-testid="stWidgetLabel"] p,
div[data-testid="stWidgetLabel"] label,
div[data-testid="stWidgetLabel"] p,
[data-testid="stMultiSelect"] label,
[data-testid="stSelectbox"] label,
[data-testid="stNumberInput"] label {{
    color: {TEXT_PRIMARY} !important;
    -webkit-text-fill-color: {TEXT_PRIMARY} !important;
    opacity: 1 !important;
    font-weight: 500 !important;
}}

/* Kotak Input Filter, Selectbox & Garis Tepi */
div[data-testid="stMultiSelect"] > div,
div[data-testid="stMultiSelect"] > div > div,
div[data-testid="stSelectbox"] > div,
div[data-testid="stSelectbox"] > div > div,
div[data-baseweb="select"],
div[data-baseweb="select"] > div,
div[data-baseweb="select"] > div > div {{
    background-color: {BG_CARD} !important;
    background: {BG_CARD} !important;
    border-color: {BORDER_LINE} !important;
    color: {TEXT_PRIMARY} !important;
    border-radius: 10px !important;
}}

div[data-testid="stMultiSelect"] input,
div[data-testid="stSelectbox"] input,
div[data-baseweb="select"] input,
div[data-baseweb="select"] span,
div[data-baseweb="select"] div {{
    color: {TEXT_PRIMARY} !important;
}}

/* Placeholder di dalam multiselect, selectbox & input */
div[data-testid="stMultiSelect"] input::placeholder,
div[data-testid="stSelectbox"] input::placeholder,
div[data-baseweb="select"] input::placeholder,
div[data-baseweb="select"] div[class*="placeholder"],
div[data-baseweb="select"] span[class*="placeholder"],
div[data-baseweb="select"] [data-testid="stSelectboxPlaceholder"] {{
    color: {TEXT_MUTE} !important;
    -webkit-text-fill-color: {TEXT_MUTE} !important;
    opacity: 1 !important;
}}

div[data-baseweb="select"] svg,
div[data-baseweb="select"] svg path {{
    fill: {TEXT_MUTE} !important;
    color: {TEXT_MUTE} !important;
}}

div[data-baseweb="select"] > div:focus-within {{
    border-color: {TAG_TEXT} !important;
    box-shadow: 0 0 0 1px {TAG_TEXT} !important;
}}

/* Number Input di Light & Dark */
div[data-testid="stNumberInput"] > div,
div[data-testid="stNumberInput"] > div > div,
div[data-baseweb="input"] {{
    background-color: {BG_CARD} !important;
    background: {BG_CARD} !important;
    border: 1px solid {BORDER_LINE} !important;
    border-radius: 10px !important;
    overflow: hidden !important;
}}

div[data-testid="stNumberInput"] input {{
    background-color: {BG_CARD} !important;
    background: {BG_CARD} !important;
    color: {TEXT_PRIMARY} !important;
    -webkit-text-fill-color: {TEXT_PRIMARY} !important;
    border: none !important;
    border-radius: 0 !important;
}}

div[data-testid="stNumberInput"] button {{
    background-color: {BG_CARD} !important;
    background: {BG_CARD} !important;
    border: none !important;
    border-radius: 0 !important;
    color: {TEXT_PRIMARY} !important;
}}

div[data-testid="stNumberInput"] button:hover {{
    background-color: {TBL_ROW_HOVER} !important;
}}

/* Menu dropdown Light / Dark */
div[data-baseweb="popover"],
div[data-baseweb="popover"] > div,
div[data-baseweb="popover"] > div > div,
div[data-baseweb="menu"],
ul[data-baseweb="menu"],
ul[data-testid="stSelectboxVirtualDropdown"] {{
    background-color: {BG_CARD} !important;
    background: {BG_CARD} !important;
    border-color: {BORDER_LINE} !important;
    color: {TEXT_PRIMARY} !important;
    border-radius: 10px !important;
    overflow: hidden !important;
}}

div[data-baseweb="menu"] li,
div[data-baseweb="menu"] div[role="option"],
ul[data-baseweb="menu"] li,
ul[data-testid="stSelectboxVirtualDropdown"] li {{
    background-color: {BG_CARD} !important;
    background: {BG_CARD} !important;
    color: {TEXT_PRIMARY} !important;
    -webkit-text-fill-color: {TEXT_PRIMARY} !important;
}}

div[data-baseweb="menu"] li span,
div[data-baseweb="menu"] div[role="option"] span,
ul[data-testid="stSelectboxVirtualDropdown"] li span {{
    color: {TEXT_PRIMARY} !important;
    -webkit-text-fill-color: {TEXT_PRIMARY} !important;
}}

div[data-baseweb="menu"] li:hover,
div[data-baseweb="menu"] div[role="option"]:hover,
ul[data-baseweb="menu"] li:hover,
ul[data-testid="stSelectboxVirtualDropdown"] li:hover {{
    background-color: {TBL_ROW_HOVER} !important;
    background: {TBL_ROW_HOVER} !important;
}}

/* Pill/kapsul pilihan di st.multiselect */
div[data-testid="stMultiSelect"] span[data-baseweb="tag"],
div[data-testid="stMultiSelect"] div[data-baseweb="tag"],
div[data-baseweb="select"] span[data-baseweb="tag"],
div[data-baseweb="select"] div[data-baseweb="tag"],
span[data-baseweb="tag"],
div[data-baseweb="tag"] {{
    background-color: {TAG_BG} !important;
    background: {TAG_BG} !important;
    color: {TAG_TEXT} !important;
    border: 1px solid {TAG_BORDER} !important;
    border-radius: 999px !important;
    padding: 0.22rem 0.72rem !important;
    margin: 0.15rem 0.25rem 0.15rem 0 !important;
    box-shadow: none !important;
}}

div[data-testid="stMultiSelect"] [data-baseweb="tag"] span,
div[data-testid="stMultiSelect"] [data-baseweb="tag"] div,
div[data-baseweb="select"] [data-baseweb="tag"] span,
[data-baseweb="tag"] span,
[data-baseweb="tag"] * {{
    color: {TAG_TEXT} !important;
    font-weight: 600 !important;
    font-size: 0.86rem !important;
}}

div[data-testid="stMultiSelect"] [data-baseweb="tag"] svg,
div[data-testid="stMultiSelect"] [data-baseweb="tag"] svg path,
[data-baseweb="tag"] svg,
[data-baseweb="tag"] svg path {{
    fill: {TAG_TEXT} !important;
    color: {TAG_TEXT} !important;
}}

div[data-testid="stMultiSelect"] [data-baseweb="tag"] [role="button"],
[data-baseweb="tag"] [role="button"] {{
    background-color: transparent !important;
    color: {TAG_TEXT} !important;
}}

div[data-testid="stMultiSelect"] [data-baseweb="tag"] [role="button"]:hover,
[data-baseweb="tag"] [role="button"]:hover {{
    background-color: rgba(15, 123, 79, 0.16) !important;
    border-radius: 999px !important;
}}

.stApp,
div[data-testid="stMultiSelect"],
div[data-baseweb="select"] {{
    --primary-color: {TAG_TEXT} !important;
}}

.kpi-card {{
    background: {BG_CARD};
    border-radius: 12px;
    border: 1px solid {BORDER_LINE};
    border-top: 3px solid {GREEN_MAIN};
    box-shadow: none;
    padding: 1.15rem 1rem;
    text-align: center;
    min-height: 118px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
}}

.kpi-card.warn {{
    border-top-color: {YELLOW_MAIN};
}}

.kpi-card.danger {{
    border-top-color: {RED_MAIN};
}}

.kpi-card.neutral {{
    border-top-color: {BLUE_MAIN};
}}

.kpi-value {{
    font-family: 'Jost', 'Figtree', ui-sans-serif, system-ui, sans-serif !important;
    font-size: 1.85rem !important;
    font-weight: 300 !important;
    font-variant-numeric: tabular-nums;
    line-height: 1.2;
    margin-bottom: 0.35rem;
    letter-spacing: -0.02em;
}}

.kpi-label {{
    font-family: 'Figtree', ui-sans-serif, system-ui, sans-serif !important;
    font-size: 0.83rem;
    font-weight: 400;
    color: {TEXT_MUTE};
    line-height: 1.3;
}}

/* Sudut melengkung & garis tepi container ber-border konsisten di Light & Dark */
[data-testid="stVerticalBlockBorderWrapper"] {{
    background-color: {BG_CARD} !important;
    border: 1px solid {BORDER_LINE} !important;
    border-radius: 12px !important;
    box-shadow: none !important;
    padding: 0.55rem 0.65rem !important;
}}

.chart-header-box {{
    min-height: 54px;
    margin-bottom: 0.35rem;
}}

.chart-title {{
    font-family: 'Jost', 'Figtree', ui-sans-serif, system-ui, sans-serif !important;
    font-size: 1.08rem !important;
    font-weight: 500 !important;
    color: {TEXT_PRIMARY} !important;
    margin: 0 0 0.2rem 0;
    line-height: 1.3;
}}

.chart-subtitle {{
    font-family: 'Figtree', ui-sans-serif, system-ui, sans-serif !important;
    font-size: 0.80rem;
    font-weight: 400;
    color: {TEXT_MUTE};
    margin: 0;
    line-height: 1.35;
}}

/* STYLE TABEL (bersih tanpa garis kotak-kotak antar-kolom) */
.khp-table-wrap {{
    width: 100%;
    overflow-x: auto;
    border: 1px solid {BORDER_LINE};
    border-radius: 12px;
    background-color: {TBL_ROW_BG};
    margin-bottom: 0.25rem;
    padding-bottom: 0;
}}

.khp-table-wrap::-webkit-scrollbar {{
    height: 5px;
}}
.khp-table-wrap::-webkit-scrollbar-track {{
    background: transparent;
}}
.khp-table-wrap::-webkit-scrollbar-thumb {{
    background: {BORDER_LINE};
    border-radius: 999px;
}}

.khp-table {{
    width: 100%;
    border-collapse: collapse;
    border: none !important;
    font-family: 'Figtree', ui-sans-serif, system-ui, sans-serif;
    font-size: 0.87rem;
    color: {TEXT_PRIMARY};
}}

.khp-table th,
.khp-table td {{
    border: none !important;
}}

.khp-table thead tr {{
    background-color: {TBL_HEAD_BG};
    border-top: 1px solid {BORDER_LINE} !important;
    border-bottom: 1px solid {BORDER_LINE} !important;
}}

.khp-table th {{
    padding: 0.72rem 0.95rem;
    font-weight: 500;
    font-size: 0.80rem;
    color: {TEXT_MUTE};
    text-align: left;
    white-space: nowrap;
}}

.khp-table th.khp-th-day {{
    text-align: center;
    padding: 0.58rem 0.35rem;
    min-width: 42px;
    line-height: 1.25;
}}

.khp-table th.khp-th-day .d-num {{
    display: block;
    font-size: 0.82rem;
    font-weight: 500;
    color: {TEXT_PRIMARY};
}}

.khp-table th.khp-th-day .d-name {{
    display: block;
    font-size: 0.72rem;
    font-weight: 400;
    color: {TEXT_MUTE};
}}

.khp-table tbody tr {{
    background-color: {TBL_ROW_BG};
    border-bottom: 1px solid {TBL_DIVIDER} !important;
    transition: background-color 0.14s ease;
}}

.khp-table tbody tr:last-child {{
    border-bottom: none !important;
}}

.khp-table tbody tr:hover {{
    background-color: {TBL_ROW_HOVER};
}}

.khp-table.roster-matrix td.khp-td-cell {{
    padding: 0.72rem 0.35rem;
    text-align: center;
    font-weight: 400;
    font-size: 0.85rem;
    color: {TEXT_PRIMARY};
    background: transparent;
}}

.khp-table.roster-matrix td.khp-td-cell.off {{
    color: {TEXT_MUTE};
}}

.khp-table.roster-matrix tbody tr:last-child td.khp-td-cell,
.khp-table.roster-matrix tbody tr:last-child td.khp-sticky-col {{
    padding-bottom: 0.55rem !important;
}}

.khp-table.alasan-list td {{
    padding: 0.75rem 0.95rem;
    vertical-align: middle;
}}

.khp-sticky-col {{
    position: sticky;
    left: 0;
    z-index: 2;
    background-color: inherit;
    min-width: 155px;
    padding: 0.72rem 1rem !important;
}}

.khp-table thead th.khp-sticky-col {{
    background-color: {TBL_HEAD_BG};
    z-index: 3;
}}

.khp-emp-name {{
    font-weight: 600;
    color: {TEXT_PRIMARY};
    white-space: nowrap;
}}

.khp-pill {{
    display: inline-flex;
    align-items: center;
    padding: 0.22rem 0.65rem;
    border-radius: 999px;
    font-size: 0.80rem;
    font-weight: 500;
    line-height: 1.3;
    white-space: nowrap;
}}

.khp-pill.ok {{
    background-color: {BADGE_OK_BG};
    color: {BADGE_OK_TEXT};
}}

.khp-pill.warn {{
    background-color: {BADGE_WARN_BG};
    color: {BADGE_WARN_TEXT};
}}

.khp-num {{
    font-variant-numeric: tabular-nums;
    font-weight: 400;
    text-align: center;
}}

/* Tombol Unduh CSV & Terapkan Jadwal agar selaras dengan tema Light / Dark */
div[data-testid="stDownloadButton"] button {{
    background-color: {BG_CARD} !important;
    color: {TEXT_PRIMARY} !important;
    border: 1px solid {BORDER_LINE} !important;
    border-radius: 8px !important;
    font-weight: 500 !important;
    margin-top: 0.35rem !important;
}}

div[data-testid="stDownloadButton"] button:hover {{
    background-color: {TBL_ROW_HOVER} !important;
    border-color: {TAG_TEXT} !important;
    color: {TAG_TEXT} !important;
}}

div[data-testid="stButton"] button {{
    background-color: {GREEN_MAIN} !important;
    color: #ffffff !important;
    border: 1px solid {GREEN_MAIN} !important;
    border-radius: 8px !important;
    font-weight: 600 !important;
    margin-top: 0.35rem !important;
}}

div[data-testid="stButton"] button:hover {{
    opacity: 0.92 !important;
}}
</style>
""", unsafe_allow_html=True)


plt.rcParams["font.sans-serif"] = "DejaVu Sans"
plt.rcParams["text.color"] = TEXT_PRIMARY
plt.rcParams["axes.labelcolor"] = TEXT_PRIMARY
plt.rcParams["xtick.color"] = TEXT_MUTE
plt.rcParams["ytick.color"] = TEXT_MUTE


# FORMAT RUPIAH & GRAFIK
def format_compact_idr(val):
    if val >= 1e6:
        return f"Rp{val / 1e6:.2f} Jt"
    elif val >= 1e3:
        return f"Rp{val / 1e3:,.0f} Rb".replace(",", ".")
    return f"Rp{int(round(val)):,}".replace(",", ".")


def format_full_idr(val):
    return f"Rp{int(round(val)):,}".replace(",", ".")


def style_clean_axes(ax, grid_axis=None):
    ax.set_facecolor(BG_CARD)
    for spine in ["top", "right", "left", "bottom"]:
        ax.spines[spine].set_visible(False)
    ax.tick_params(colors=TEXT_MUTE, labelsize=9.0, length=0)
    if grid_axis:
        ax.grid(axis=grid_axis, linestyle="-", linewidth=0.8, alpha=0.85, color=GRID_COLOR)
        ax.set_axisbelow(True)


def draw_rounded_bar(ax, x, y, width, height, color, radius_x, radius_y,
                     round_bottom=True, round_top=True, zorder=3):
    if width <= 0 or height <= 0:
        return

    rx = min(radius_x, width * 0.45)
    max_ry = height * 0.45 if (round_bottom and round_top) else height * 0.85
    ry = min(radius_y, max_ry)

    verts = []
    codes = []

    if round_bottom:
        verts.append((x + rx, y))
        codes.append(Path.MOVETO)
        verts.append((x + width - rx, y))
        codes.append(Path.LINETO)
        verts.extend([(x + width, y), (x + width, y + ry)])
        codes.extend([Path.CURVE3, Path.CURVE3])
    else:
        verts.append((x, y))
        codes.append(Path.MOVETO)
        verts.append((x + width, y))
        codes.append(Path.LINETO)

    if round_top:
        verts.append((x + width, y + height - ry))
        codes.append(Path.LINETO)
        verts.extend([(x + width, y + height), (x + width - rx, y + height)])
        codes.extend([Path.CURVE3, Path.CURVE3])
        verts.append((x + rx, y + height))
        codes.append(Path.LINETO)
        verts.extend([(x, y + height), (x, y + height - ry)])
        codes.extend([Path.CURVE3, Path.CURVE3])
    else:
        verts.append((x + width, y + height))
        codes.append(Path.LINETO)
        verts.append((x, y + height))
        codes.append(Path.LINETO)

    if round_bottom:
        verts.append((x, y + ry))
        codes.append(Path.LINETO)
        verts.extend([(x, y), (x + rx, y)])
        codes.extend([Path.CURVE3, Path.CURVE3])
    else:
        verts.append((x, y))
        codes.append(Path.LINETO)

    path = Path(verts, codes)
    patch = patches.PathPatch(path, facecolor=color, edgecolor="none", zorder=zorder)
    ax.add_patch(patch)


def draw_stacked_capsule_column(ax, x_center, width, segments, radius_x, radius_y, base_zorder=3):
    non_zero = [(val, col) for val, col in segments if val > 0]
    if not non_zero:
        return

    x_left = x_center - width / 2
    bottom_y = 0.0
    n_seg = len(non_zero)

    for idx, (val, col) in enumerate(non_zero):
        is_first = (idx == 0)
        is_last = (idx == n_seg - 1)
        draw_rounded_bar(
            ax=ax,
            x=x_left,
            y=bottom_y,
            width=width,
            height=val,
            color=col,
            radius_x=radius_x,
            radius_y=radius_y,
            round_bottom=is_first,
            round_top=is_last,
            zorder=base_zorder + idx
        )
        bottom_y += val


def render_khp_roster_html(df_grid):
    th_days = []
    for col in df_grid.columns:
        parts = str(col).split("\n")
        d_num = html.escape(parts[0])
        d_name = html.escape(parts[1]) if len(parts) > 1 else ""
        th_days.append(
            f'<th class="khp-th-day"><span class="d-num">{d_num}</span><span class="d-name">{d_name}</span></th>'
        )

    rows_html = []
    for emp_name, row_vals in df_grid.iterrows():
        cells = [f'<td class="khp-sticky-col"><span class="khp-emp-name">{html.escape(str(emp_name))}</span></td>']
        for val in row_vals.tolist():
            v_str = str(val)
            td_cls = "khp-td-cell off" if v_str == "—" else "khp-td-cell"
            cells.append(f'<td class="{td_cls}">{html.escape(v_str)}</td>')
        rows_html.append(f"<tr>{''.join(cells)}</tr>")

    return (
        '<div class="khp-table-wrap">'
        '<table class="khp-table roster-matrix">'
        '<thead><tr><th class="khp-sticky-col">Karyawan</th>'
        + "".join(th_days)
        + '</tr></thead>'
        + '<tbody>'
        + "".join(rows_html)
        + '</tbody></table></div>'
    )


def render_khp_alasan_html(df_alasan):
    rows_html = []
    for _, row in df_alasan.iterrows():
        emp = html.escape(str(row["Karyawan"]))
        n_p = int(row["Pagi (P)"])
        n_m = int(row["Malam (M)"])
        n_off = int(row["Libur (—)"])
        alasan_raw = str(row["Alasan"])
        alasan_esc = html.escape(alasan_raw)

        if "Sering terlambat" in alasan_raw:
            pill_html = f'<span class="khp-pill warn">{alasan_esc}</span>'
        else:
            pill_html = f'<span class="khp-pill ok">{alasan_esc}</span>'

        rows_html.append(
            f'<tr>'
            f'<td><span class="khp-emp-name">{emp}</span></td>'
            f'<td class="khp-num">{n_p}</td>'
            f'<td class="khp-num">{n_m}</td>'
            f'<td class="khp-num" style="color:{TEXT_MUTE};">{n_off}</td>'
            f'<td>{pill_html}</td>'
            f'</tr>'
        )

    return (
        '<div class="khp-table-wrap">'
        '<table class="khp-table alasan-list">'
        '<thead><tr>'
        '<th>Karyawan</th>'
        '<th style="text-align:center;">Pagi (P)</th>'
        '<th style="text-align:center;">Malam (M)</th>'
        '<th style="text-align:center;">Libur (—)</th>'
        '<th>Alasan</th>'
        '</tr></thead>'
        '<tbody>'
        + "".join(rows_html)
        + '</tbody></table></div>'
    )


# GATHERING: WRANGLING + ASSESSING + CLEANING (LIVE API + DYNAMIC RULES)
@st.cache_data(ttl=120)
def load_and_wrangle_khp_data():
    raw = fetch_khp_tables()
    df_karyawan = raw["karyawan"]
    df_shift = raw["shift"]
    df_jadwal = raw["jadwal"]
    df_presensi = raw["presensi"]
    df_pengajuan = raw["pengajuan"]
    rules = raw["rules"]

    # Ambil aturan dinamis dari server (fallback ke default jika kosong)
    tol_min = int(rules.get("late_tolerance_min", 20))
    step_min = max(1, int(rules.get("late_step_min", 10)))
    step_fine = int(rules.get("late_step_fine", 5000))
    absent_min = int(rules.get("late_absent_min", 60))
    alpa_penalty = int(rules.get("rejected_leave_penalty", 25000))

    df_jadwal["bulan"] = df_jadwal["work_date"].astype(str).str.slice(0, 7)
    df_presensi["bulan"] = df_presensi["work_date"].astype(str).str.slice(0, 7)

    jadwal_clean = df_jadwal.drop_duplicates(subset=["user_id", "work_date"], keep="first").copy()
    presensi_clean = df_presensi.drop_duplicates(subset=["user_id", "work_date"], keep="first").copy()
    pengajuan_clean = df_pengajuan.drop_duplicates(subset=["id"], keep="first").copy()

    for col in ["check_in_at", "check_out_at"]:
        presensi_clean[col.replace("_at", "_wita")] = pd.to_datetime(
            presensi_clean[col], utc=True, errors="coerce"
        ).dt.tz_convert("Asia/Makassar")

    for col in ["decided_at", "created_at"]:
        pengajuan_clean[col.replace("_at", "_wita")] = pd.to_datetime(
            pengajuan_clean[col], utc=True, errors="coerce"
        ).dt.tz_convert("Asia/Makassar")

    presensi_clean["durasi_kerja_jam"] = (
        (presensi_clean["check_out_wita"] - presensi_clean["check_in_wita"]).dt.total_seconds() / 3600
    ).round(2)

    presensi_clean["catatan_presensi"] = np.where(
        presensi_clean["check_out_wita"].isna(),
        "Belum presensi keluar",
        np.where(presensi_clean["durasi_kerja_jam"] <= 0, "Anomali waktu keluar", "Lengkap")
    )

    def parse_reasons(x):
        if isinstance(x, list):
            return ", ".join(x) if x else "Normal"
        if pd.notna(x) and str(x).strip() not in ["", "[]", "None"]:
            try:
                parsed = json.loads(x)
                return ", ".join(parsed) if parsed else "Normal"
            except Exception:
                return str(x)
        return "Normal"

    presensi_clean["ai_reasons_clean"] = presensi_clean["ai_reasons"].apply(parse_reasons)

    izin_harian_list = []
    for _, row in pengajuan_clean[pengajuan_clean["type"].isin(["izin", "sakit"])].iterrows():
        if pd.notna(row["start_date"]) and pd.notna(row["end_date"]):
            for d in pd.date_range(row["start_date"], row["end_date"]):
                izin_harian_list.append({
                    "user_id": row["user_id"],
                    "work_date": d.strftime("%Y-%m-%d"),
                    "jenis_pengajuan": row["type"],
                    "status_pengajuan": row["status"],
                })

    if izin_harian_list:
        df_izin_harian = pd.DataFrame(izin_harian_list).drop_duplicates(
            subset=["user_id", "work_date"], keep="last"
        )
    else:
        df_izin_harian = pd.DataFrame(columns=["user_id", "work_date", "jenis_pengajuan", "status_pengajuan"])

    hari_ini_wita = pd.Timestamp.now(tz="Asia/Makassar").strftime("%Y-%m-%d")
    jadwal_berjalan = jadwal_clean[jadwal_clean["work_date"] <= hari_ini_wita].copy()

    bulan_aktif = sorted(
        set(presensi_clean["bulan"].dropna().unique()) | set(jadwal_berjalan["bulan"].dropna().unique())
    )
    master = jadwal_berjalan[jadwal_berjalan["bulan"].isin(bulan_aktif)].copy()

    karyawan_ref = df_karyawan[["id", "daily_wage"]].rename(columns={"id": "user_id"})
    shift_ref = df_shift[["name", "start_time", "end_time", "crosses_midnight"]].rename(columns={"name": "shift"})

    master = master.merge(karyawan_ref, on="user_id", how="left")
    master = master.merge(shift_ref, on="shift", how="left")
    master = master.merge(
        presensi_clean[[
            "user_id", "work_date", "check_in_wita", "check_out_wita",
            "durasi_kerja_jam", "late_minutes", "catatan_presensi",
            "is_suspicious", "ai_reasons_clean", "owner_review"
        ]],
        on=["user_id", "work_date"],
        how="left"
    )
    master = master.merge(df_izin_harian, on=["user_id", "work_date"], how="left")

    def hitung_status_dan_potongan(row):
        wage = int(row["daily_wage"]) if pd.notna(row["daily_wage"]) else 0
        if pd.notna(row["check_in_wita"]):
            menit = max(0, int(row["late_minutes"])) if pd.notna(row["late_minutes"]) else 0
            if menit >= absent_min:
                return pd.Series(["alpa", wage, 0, alpa_penalty])
            elif menit > tol_min:
                return pd.Series(["terlambat", 0, math.ceil((menit - tol_min) / step_min) * step_fine, 0])
            return pd.Series(["hadir", 0, 0, 0])

        if pd.notna(row["jenis_pengajuan"]):
            if row["status_pengajuan"] == "approved":
                return pd.Series([row["jenis_pengajuan"], 0, 0, 0])
            elif row["status_pengajuan"] == "rejected":
                return pd.Series(["izin_ditolak", wage, 0, alpa_penalty])
            return pd.Series(["menunggu_keputusan", 0, 0, 0])

        return pd.Series(["alpa", wage, 0, alpa_penalty])

    master[["status", "potongan_harian", "denda", "penalti"]] = master.apply(
        hitung_status_dan_potongan, axis=1
    )
    master["menit_telat"] = master["late_minutes"].fillna(0).astype(int)
    master["jam_masuk"] = master["check_in_wita"].dt.strftime("%H:%M:%S").fillna("-")
    master["jam_keluar"] = master["check_out_wita"].dt.strftime("%H:%M:%S").fillna("-")
    master["pekan"] = pd.to_datetime(master["work_date"]).dt.isocalendar().week.astype(int)
    master["hari_en"] = pd.to_datetime(master["work_date"]).dt.day_name()
    master["hari"] = master["hari_en"].map(MAP_HARI_ID)
    master["catatan_presensi"] = master["catatan_presensi"].fillna("Tidak hadir terjadwal")
    master["is_suspicious"] = master["is_suspicious"].fillna(False)
    master["ai_reasons_clean"] = master["ai_reasons_clean"].fillna("Normal")

    kolom_final = [
        "work_date", "bulan", "pekan", "hari", "user_id", "employee_name",
        "shift", "jam_masuk", "jam_keluar", "durasi_kerja_jam", "menit_telat",
        "status", "potongan_harian", "denda", "penalti", "catatan_presensi",
        "is_suspicious", "ai_reasons_clean", "owner_review"
    ]
    df_bersih = master[kolom_final].rename(
        columns={"work_date": "tanggal", "employee_name": "karyawan"}
    )

    return df_bersih, df_karyawan, df_shift, pengajuan_clean


def build_rekap_gaji(df_bersih_f, df_karyawan, df_pengajuan):
    potongan_bulanan = (
        df_bersih_f.groupby(["bulan", "karyawan"])
        .agg(
            hari_terjadwal=("tanggal", "count"),
            hari_dihadiri=("status", lambda s: s.isin(["hadir", "terlambat"]).sum()),
            denda_telat=("denda", "sum"),
            potongan_alpa_ditolak=("potongan_harian", "sum"),
            penalti_25rb=("penalti", "sum"),
        )
        .reset_index()
    )

    bulan_terpilih = df_bersih_f["bulan"].unique()
    karyawan_terpilih = df_bersih_f["karyawan"].unique()

    kasbon_approved = (
        df_pengajuan[
            (df_pengajuan["type"] == "kasbon")
            & (df_pengajuan["status"] == "approved")
            & (df_pengajuan["deduct_month"].isin(bulan_terpilih))
            & (df_pengajuan["employee_name"].isin(karyawan_terpilih))
        ]
        .groupby(["deduct_month", "employee_name"])["amount"]
        .sum()
        .reset_index()
        .rename(columns={"deduct_month": "bulan", "employee_name": "karyawan", "amount": "kasbon"})
    )

    rekap = (
        potongan_bulanan.merge(
            df_karyawan[["name", "daily_wage"]],
            left_on="karyawan",
            right_on="name",
            how="left"
        )
        .drop(columns=["name"])
        .merge(kasbon_approved, on=["bulan", "karyawan"], how="left")
    )
    rekap["kasbon"] = rekap["kasbon"].fillna(0).astype(int)
    rekap["penghasilan_berjalan"] = rekap["daily_wage"] * rekap["hari_dihadiri"]
    rekap["gaji_pokok_terjadwal"] = rekap["daily_wage"] * rekap["hari_terjadwal"]
    rekap["total_potongan"] = (
        rekap["denda_telat"]
        + rekap["potongan_alpa_ditolak"]
        + rekap["penalti_25rb"]
        + rekap["kasbon"]
    )
    rekap["proyeksi_gaji_bulan_ini"] = (
        rekap["gaji_pokok_terjadwal"] - rekap["total_potongan"]
    ).clip(lower=0)
    return rekap


# REKOMENDASI JADWAL SHIFT (MAKSIMAL 3 BULAN TERBARU)
def compute_employee_shift_profiles(df_bersih_all, df_karyawan_target, max_months=3):
    available_months = sorted(df_bersih_all["bulan"].dropna().unique().tolist())
    if max_months is not None and max_months > 0:
        selected_window = available_months[-max_months:]
    else:
        selected_window = available_months

    df_hist = (
        df_bersih_all[df_bersih_all["bulan"].isin(selected_window)].copy()
        if selected_window
        else df_bersih_all.copy()
    )

    emp_list = sorted(df_karyawan_target["name"].dropna().unique().tolist())
    profiles = {}

    for emp in emp_list:
        sub = df_hist[df_hist["karyawan"] == emp].copy()
        sub["tgl_dt"] = pd.to_datetime(sub["tanggal"])
        sub["is_akhir_bulan"] = sub["tgl_dt"].dt.day >= 25

        shift_scores = {}
        for sh in ["Pagi", "Malam"]:
            s_sub = sub[sub["shift"] == sh]
            if len(s_sub) > 0:
                hadir_r = (s_sub["status"] == "hadir").mean()
                telat_r = (s_sub["status"] == "terlambat").mean()
                alpa_r = s_sub["status"].isin(["alpa", "izin_ditolak"]).mean()
                avg_late = s_sub["menit_telat"].mean()
                score = (hadir_r * 100.0) - (telat_r * 35.0) - (alpa_r * 60.0) - (avg_late * 0.35)
                shift_scores[sh] = round(score, 2)
            else:
                shift_scores[sh] = 75.0

        day_shift_penalty = {}
        alasan_pola = []
        for hari in URUTAN_HARI_ID:
            for sh in ["Pagi", "Malam"]:
                hs_sub = sub[(sub["hari"] == hari) & (sub["shift"] == sh)]
                if len(hs_sub) >= 2:
                    t_rate = (hs_sub["status"] == "terlambat").mean()
                    if t_rate >= 0.40:
                        day_shift_penalty[(hari, sh)] = 45.0
                        alasan_pola.append(f"Sering terlambat {hari} {sh}")
                    else:
                        day_shift_penalty[(hari, sh)] = 0.0
                else:
                    day_shift_penalty[(hari, sh)] = 0.0

        ab_sub = sub[sub["is_akhir_bulan"]]
        akhir_bulan_penalty = {"Pagi": 0.0, "Malam": 0.0}
        if len(ab_sub) >= 2:
            for sh in ["Pagi", "Malam"]:
                ab_sh = ab_sub[ab_sub["shift"] == sh]
                if len(ab_sh) >= 1 and (ab_sh["status"] == "terlambat").mean() >= 0.40:
                    akhir_bulan_penalty[sh] = 35.0
                    alasan_pola.append(f"Sering terlambat akhir bulan {sh}")

        profiles[emp] = {
            "shift_scores": shift_scores,
            "day_shift_penalty": day_shift_penalty,
            "akhir_bulan_penalty": akhir_bulan_penalty,
            "alasan_pola": alasan_pola if alasan_pola else ["Performa stabil di semua hari"],
            "histori_bulan": selected_window,
        }
    return profiles


def generate_fair_monthly_roster(
    tahun,
    bulan_num,
    df_karyawan_target,
    profiles,
    pagi_per_hari=2,
    malam_per_hari=2,
    closed_weekdays=None,
    closed_dates=None,
):
    if closed_weekdays is None:
        closed_weekdays = []
    if closed_dates is None:
        closed_dates = []

    emp_df = df_karyawan_target.sort_values("name").reset_index(drop=True)
    emp_names = emp_df["name"].tolist()
    emp_id_map = dict(zip(emp_df["name"], emp_df["id"]))
    n_emp = len(emp_names)

    n_days = calendar.monthrange(tahun, bulan_num)[1]
    dates = [pd.Timestamp(year=tahun, month=bulan_num, day=d) for d in range(1, n_days + 1)]

    open_days_count = sum(
        1 for dt in dates
        if MAP_HARI_ID[dt.strftime("%A")] not in closed_weekdays and dt.day not in closed_dates
    )
    open_days_count = max(1, open_days_count)

    total_pagi_slots = open_days_count * pagi_per_hari
    total_malam_slots = open_days_count * malam_per_hari
    total_all_slots = total_pagi_slots + total_malam_slots

    max_total_work = math.ceil(total_all_slots / n_emp)
    max_pagi_quota = math.ceil(total_pagi_slots / n_emp)
    max_malam_quota = math.ceil(total_malam_slots / n_emp)

    prev_shift = {e: "—" for e in emp_names}
    consec_work = {e: 0 for e in emp_names}
    count_pagi = {e: 0 for e in emp_names}
    count_malam = {e: 0 for e in emp_names}

    roster_grid = {e: {} for e in emp_names}
    records_long = []

    remaining_open_days = open_days_count

    for dt in dates:
        day_num = dt.day
        hari_id = MAP_HARI_ID[dt.strftime("%A")]
        tgl_str = dt.strftime("%Y-%m-%d")
        col_label = f"{day_num}\n{hari_id[:3]}"
        is_akhir_bln = (day_num >= 25)

        if hari_id in closed_weekdays or day_num in closed_dates:
            for e in emp_names:
                roster_grid[e][col_label] = "—"
                prev_shift[e] = "—"
                consec_work[e] = 0
                records_long.append({
                    "user_id": emp_id_map[e],
                    "employee_name": e,
                    "work_date": tgl_str,
                    "hari": hari_id,
                    "shift_code": "—",
                    "shift": None,
                })
            continue

        must_off = {
            e for e in emp_names
            if consec_work[e] >= 5
            or (count_pagi[e] + count_malam[e]) >= max_total_work
        }

        pagi_candidates = []
        for e in emp_names:
            if e in must_off:
                continue
            if prev_shift[e] == "M":
                continue

            tot_kerja = count_pagi[e] + count_malam[e]
            base_s = profiles[e]["shift_scores"]["Pagi"]
            day_pen = profiles[e]["day_shift_penalty"].get((hari_id, "Pagi"), 0.0)
            ab_pen = profiles[e]["akhir_bulan_penalty"]["Pagi"] if is_akhir_bln else 0.0

            quota_pen = (tot_kerja * 45.0) + (count_pagi[e] * 35.0)
            over_pagi_pen = 120.0 if count_pagi[e] >= max_pagi_quota else 0.0
            sisa_kuota = max_total_work - tot_kerja
            urgency_bonus = 60.0 if sisa_kuota >= remaining_open_days else 0.0

            total_s = base_s - day_pen - ab_pen - quota_pen - over_pagi_pen + urgency_bonus
            pagi_candidates.append((total_s, e))

        if len(pagi_candidates) < pagi_per_hari:
            for e in emp_names:
                if e not in [x[1] for x in pagi_candidates] and prev_shift[e] != "M":
                    tot_kerja = count_pagi[e] + count_malam[e]
                    pagi_candidates.append((-500.0 - (tot_kerja * 45.0), e))

        pagi_candidates.sort(key=lambda x: (-x[0], x[1]))
        chosen_pagi = [e for _, e in pagi_candidates[:pagi_per_hari]]

        malam_candidates = []
        for e in emp_names:
            if e in must_off or e in chosen_pagi:
                continue

            tot_kerja = count_pagi[e] + count_malam[e]
            base_s = profiles[e]["shift_scores"]["Malam"]
            day_pen = profiles[e]["day_shift_penalty"].get((hari_id, "Malam"), 0.0)
            ab_pen = profiles[e]["akhir_bulan_penalty"]["Malam"] if is_akhir_bln else 0.0

            quota_pen = (tot_kerja * 45.0) + (count_malam[e] * 35.0)
            over_malam_pen = 120.0 if count_malam[e] >= max_malam_quota else 0.0
            sisa_kuota = max_total_work - tot_kerja
            urgency_bonus = 60.0 if sisa_kuota >= remaining_open_days else 0.0
            continuity_bonus = 5.0 if prev_shift[e] == "M" else 0.0

            total_s = base_s - day_pen - ab_pen - quota_pen - over_malam_pen + urgency_bonus + continuity_bonus
            malam_candidates.append((total_s, e))

        if len(malam_candidates) < malam_per_hari:
            for e in emp_names:
                if e not in chosen_pagi and e not in [x[1] for x in malam_candidates]:
                    tot_kerja = count_pagi[e] + count_malam[e]
                    malam_candidates.append((-500.0 - (tot_kerja * 45.0), e))

        malam_candidates.sort(key=lambda x: (-x[0], x[1]))
        chosen_malam = [e for _, e in malam_candidates[:malam_per_hari]]

        for e in emp_names:
            if e in chosen_pagi:
                kode = "P"
                shift_full = "Pagi"
                count_pagi[e] += 1
                consec_work[e] += 1
            elif e in chosen_malam:
                kode = "M"
                shift_full = "Malam"
                count_malam[e] += 1
                consec_work[e] += 1
            else:
                kode = "—"
                shift_full = None
                consec_work[e] = 0

            roster_grid[e][col_label] = kode
            prev_shift[e] = kode

            records_long.append({
                "user_id": emp_id_map[e],
                "employee_name": e,
                "work_date": tgl_str,
                "hari": hari_id,
                "shift_code": kode,
                "shift": shift_full,
            })

        remaining_open_days -= 1

    df_grid = pd.DataFrame.from_dict(roster_grid, orient="index")
    df_grid.index.name = "Karyawan"
    df_long = pd.DataFrame(records_long)

    return df_grid, df_long


# DATA
try:
    df_bersih_all, df_karyawan_all, df_shift_all, df_pengajuan_all = load_and_wrangle_khp_data()
except Exception as e:
    st.error(f"Gagal memuat sumber data relasional: {e}")
    st.stop()

st.components.v1.html(f"""
<script>
(function() {{
    const doc = window.parent.document;
    const styleId = 'khp-tag-override';
    let stEl = doc.getElementById(styleId);
    if (!stEl) {{
        stEl = doc.createElement('style');
        stEl.id = styleId;
        doc.head.appendChild(stEl);
    }}
    stEl.textContent = `
        span[data-baseweb="tag"],
        div[data-baseweb="tag"] {{
            background-color: {TAG_BG} !important;
            background: {TAG_BG} !important;
            color: {TAG_TEXT} !important;
            border: 1px solid {TAG_BORDER} !important;
            border-radius: 999px !important;
            padding: 3px 11px !important;
        }}
        span[data-baseweb="tag"] span,
        span[data-baseweb="tag"] div,
        div[data-baseweb="tag"] span,
        div[data-baseweb="tag"] div {{
            color: {TAG_TEXT} !important;
            font-weight: 600 !important;
        }}
        span[data-baseweb="tag"] svg,
        span[data-baseweb="tag"] svg path,
        div[data-baseweb="tag"] svg,
        div[data-baseweb="tag"] svg path {{
            fill: {TAG_TEXT} !important;
            color: {TAG_TEXT} !important;
        }}
    `;
    const paintTags = () => {{
        doc.querySelectorAll('[data-baseweb="tag"]').forEach(tag => {{
            tag.style.setProperty('background-color', '{TAG_BG}', 'important');
            tag.style.setProperty('color', '{TAG_TEXT}', 'important');
            tag.style.setProperty('border-radius', '999px', 'important');
            tag.style.setProperty('border', '1px solid {TAG_BORDER}', 'important');
            tag.querySelectorAll('span, div').forEach(el => {{
                el.style.setProperty('color', '{TAG_TEXT}', 'important');
                el.style.setProperty('font-weight', '600', 'important');
            }});
            tag.querySelectorAll('svg, path').forEach(svg => {{
                svg.style.setProperty('fill', '{TAG_TEXT}', 'important');
                svg.style.setProperty('color', '{TAG_TEXT}', 'important');
            }});
        }});
    }};
    const paintPlaceholders = () => {{
        doc.querySelectorAll('[data-baseweb="select"]').forEach(sel => {{
            if (!sel.querySelector('[data-baseweb="tag"]')) {{
                sel.querySelectorAll('div, span, input').forEach(el => {{
                    if (el.tagName === 'INPUT' && el.placeholder) {{
                        el.style.setProperty('color', '{TEXT_MUTE}', 'important');
                        el.style.setProperty('-webkit-text-fill-color', '{TEXT_MUTE}', 'important');
                        el.style.setProperty('opacity', '1', 'important');
                    }}
                    const txt = (el.textContent || el.placeholder || '').trim();
                    if (
                        txt.startsWith('Semua') ||
                        txt.startsWith('Buka setiap') ||
                        txt.startsWith('Pilih tanggal')
                    ) {{
                        el.style.setProperty('color', '{TEXT_MUTE}', 'important');
                        el.style.setProperty('-webkit-text-fill-color', '{TEXT_MUTE}', 'important');
                        el.style.setProperty('opacity', '1', 'important');
                    }}
                }});
            }}
        }});
    }};
    const paintAll = () => {{
        paintTags();
        paintPlaceholders();
    }};
    paintAll();
    new MutationObserver(paintAll).observe(doc.body, {{ childList: true, subtree: true }});
}})();
</script>
""", height=0)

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

    rekap_gaji_df = build_rekap_gaji(main_df, df_karyawan_all, df_pengajuan_all)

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

            fig, ax = plt.subplots(figsize=FIG_SIZE_STD, facecolor=BG_CARD)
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
                        markerfacecolor=BG_CARD,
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
                labelcolor=TEXT_MUTE,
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

            fig, ax = plt.subplots(figsize=FIG_SIZE_STD, facecolor=BG_CARD)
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
                        markerfacecolor=BG_CARD,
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
                labelcolor=TEXT_MUTE,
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
            fig, ax = plt.subplots(figsize=FIG_SIZE_STD, facecolor=BG_CARD)
            style_clean_axes(ax, grid_axis=None)

            n_emp = len(emp_plot)
            max_val = max(emp_plot["terlambat"].max(), 1)
            track_full = max_val * 1.38
            bar_h = 0.44
            rx = track_full * 0.016
            ry = bar_h * 0.44

            for idx, (nama, row) in enumerate(emp_plot.iterrows()):
                val = row["terlambat"]
                draw_rounded_bar(ax, 0, idx - bar_h / 2, track_full, bar_h, TRACK_WARN, rx, ry, zorder=2)
                if val > 0:
                    draw_rounded_bar(ax, 0, idx - bar_h / 2, val, bar_h, YELLOW_MAIN, rx, ry, zorder=3)
                    ax.text(
                        val + track_full * 0.022,
                        idx,
                        f"{int(val)}x ({int(row['total_menit_telat'])} mnt)",
                        va="center", fontsize=8.8, fontweight="bold", color=TEXT_PRIMARY, zorder=4
                    )
                else:
                    ax.text(
                        track_full * 0.025,
                        idx,
                        "0x (0 mnt)",
                        va="center", fontsize=8.6, color=TEXT_MUTE, zorder=4
                    )

            ax.set_yticks(range(n_emp))
            ax.set_yticklabels([n.split()[0] for n in emp_plot.index], fontweight="bold", color=TEXT_PRIMARY, fontsize=9.5)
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

            fig, ax = plt.subplots(figsize=FIG_SIZE_STD, facecolor=BG_CARD)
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
                    TRACK_NEUTRAL, rx_v, ry_v, round_bottom=True, round_top=True, zorder=2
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
                    ha="center", va="bottom", fontsize=9.2, fontweight="bold", color=TEXT_PRIMARY
                )

            legend_handles = [
                Line2D([0], [0], marker="s", color="none", markerfacecolor=YELLOW_MAIN, markersize=8, label="Shift Pagi"),
                Line2D([0], [0], marker="s", color="none", markerfacecolor=BLUE_MAIN, markersize=8, label="Shift Malam"),
            ]
            ax.legend(
                handles=legend_handles,
                frameon=False,
                labelcolor=TEXT_MUTE,
                fontsize=8.8,
                loc="lower center",
                bbox_to_anchor=(0.5, 1.03),
                ncol=2,
                columnspacing=1.8
            )

            ax.set_xticks(x_idx)
            ax.set_xticklabels([h[:3] for h in URUTAN_HARI_ID], fontsize=9.2, color=TEXT_MUTE)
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

            fig, ax = plt.subplots(figsize=FIG_SIZE_STD, facecolor=BG_CARD)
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
                    ha="center", va="bottom", fontweight="bold", fontsize=9.0, color=TEXT_PRIMARY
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
                labelcolor=TEXT_MUTE,
                fontsize=8.3,
                loc="lower center",
                bbox_to_anchor=(0.5, 1.03),
                ncol=4,
                columnspacing=1.1,
                handletextpad=0.4
            )

            ax.set_xticks(x_b)
            ax.set_xticklabels(bulan_list, fontsize=9.5, fontweight="bold", color=TEXT_PRIMARY)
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

            fig, ax = plt.subplots(figsize=FIG_SIZE_STD, facecolor=BG_CARD)
            style_clean_axes(ax, grid_axis=None)

            n_k = len(potongan_karyawan)
            max_rp = max(potongan_karyawan["total_semua"].max(), 100000)
            track_rp_full = max_rp * 1.35
            bar_h_k = 0.44
            rx_k = track_rp_full * 0.016
            ry_k = bar_h_k * 0.44

            for idx, (nama, row) in enumerate(potongan_karyawan.iterrows()):
                tot_v = row["total_semua"]
                draw_rounded_bar(ax, 0, idx - bar_h_k / 2, track_rp_full, bar_h_k, TRACK_DANGER, rx_k, ry_k, zorder=2)

                if tot_v > 0:
                    draw_rounded_bar(ax, 0, idx - bar_h_k / 2, tot_v, bar_h_k, RED_MAIN, rx_k, ry_k, zorder=3)
                    ax.text(
                        tot_v + track_rp_full * 0.022,
                        idx,
                        format_full_idr(tot_v),
                        va="center", fontsize=8.8, fontweight="bold", color=TEXT_PRIMARY, zorder=4
                    )
                else:
                    ax.text(
                        track_rp_full * 0.025,
                        idx,
                        "Rp0",
                        va="center", fontsize=8.6, color=TEXT_MUTE, zorder=4
                    )

            ax.set_yticks(range(n_k))
            ax.set_yticklabels([n.split()[0] for n in potongan_karyawan.index], fontweight="bold", color=TEXT_PRIMARY, fontsize=9.5)
            ax.set_xticks([])
            ax.set_xlim(0, track_rp_full)
            ax.set_ylim(-0.6, max(n_k - 0.4, 0.6))
            ax.margins(x=0)

            plt.tight_layout()
            st.pyplot(fig)


st.markdown("<div style='height: 1.15rem;'></div>", unsafe_allow_html=True)

# REKOMENDASI JADWAL SHIFT (HANYA KARYAWAN AKTIF)
with st.container(border=True):
    df_karyawan_aktif = (
        df_karyawan_all[df_karyawan_all["is_active"] == True].copy()
        if "is_active" in df_karyawan_all.columns
        else df_karyawan_all.copy()
    )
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
    tahun_sekarang = datetime.date.today().year
    opsi_tahun = list(range(tahun_sekarang, tahun_sekarang + 6))

    with cfg_c1:
        target_bulan_nama = st.selectbox(
            "Bulan Target Jadwal",
            options=list(nama_bulan_id.values()),
            index=0,
            key="reco_bulan"
        )
    with cfg_c2:
        target_tahun = st.selectbox(
            "Tahun Target",
            options=opsi_tahun,
            index=1 if len(opsi_tahun) > 1 else 0,  # Default otomatis ke tahun depan (2027)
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
        f"<div style='font-size:0.84rem; color:{TEXT_MUTE}; margin: 0.45rem 0 0.65rem 0;'>"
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
        f"<div style='font-size:0.84rem; color:{TEXT_MUTE}; margin: 0.85rem 0 0.45rem 0;'>"
        f"<strong>Keterangan Rekomendasi</strong></div>",
        unsafe_allow_html=True
    )
    st.markdown(render_khp_alasan_html(df_alasan_summary), unsafe_allow_html=True)

    # Siapkan Data Ekspor CSV & Payload API (PUT /schedules)
    emp_id_lookup = dict(zip(df_karyawan_aktif["name"], df_karyawan_aktif["id"]))
    shift_id_lookup = dict(zip(df_shift_all["name"], df_shift_all["id"]))

    final_rows_export = []
    items_to_push = []

    for emp_name, row_vals in df_grid_reco.iterrows():
        uid = emp_id_lookup.get(emp_name, "")
        for idx_col, kode in enumerate(row_vals.tolist(), start=1):
            if kode in ["P", "M"]:
                tgl_kerja = f"{target_tahun}-{target_bulan_num:02d}-{idx_col:02d}"
                nama_shift = "Pagi" if kode == "P" else "Malam"
                final_rows_export.append({
                    "user_id": uid,
                    "employee_name": emp_name,
                    "work_date": tgl_kerja,
                    "shift": nama_shift,
                })
                if uid and shift_id_lookup.get(nama_shift):
                    items_to_push.append({
                        "userId": uid,
                        "date": tgl_kerja,
                        "shiftId": shift_id_lookup[nama_shift],
                    })

    df_export_csv = pd.DataFrame(final_rows_export)
    csv_bytes = df_export_csv.to_csv(index=False).encode("utf-8")

    dl_c1, dl_c2, _ = st.columns([1.2, 1.8, 2.0])
    with dl_c1:
        st.download_button(
            label="Unduh (.csv)",
            data=csv_bytes,
            file_name=f"rekomendasi_jadwal_{target_tahun}_{target_bulan_num:02d}.csv",
            mime="text/csv",
            use_container_width=True,
        )
    with dl_c2:
        if st.button("Terapkan Langsung ke Jadwal", use_container_width=True):
            try:
                push_recommended_schedules(items_to_push)
                load_and_wrangle_khp_data.clear()
                st.success(f"Jadwal {target_bulan_nama} {target_tahun} ({len(items_to_push)} shift) berhasil diterapkan ke aplikasi!")
            except Exception as err:
                st.error(f"Gagal menerapkan jadwal ke server: {err}")

st.caption("Kedai Hitam Putih • Asah 2026")