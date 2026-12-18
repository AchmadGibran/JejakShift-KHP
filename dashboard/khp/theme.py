"""Warna dan gaya tampilan dasbor (terang/gelap). Satu-satunya tempat nilai warna didefinisikan."""
from dataclasses import dataclass

import streamlit as st

# Warna grafik (sama di mode terang dan gelap)
BLUE_MAIN = "#1D4ED8"
YELLOW_MAIN = "#FBBF24"
GREEN_MAIN = "#0F7B4F"
RED_MAIN = "#B42318"

# Palet komposisi potongan gaji per bulan: denda telat, potongan harian, penalti, kasbon
STACK_PALETTE = [YELLOW_MAIN, RED_MAIN, BLUE_MAIN, GREEN_MAIN]


@dataclass(frozen=True)
class Palette:
    """Warna yang berbeda antara mode terang dan gelap."""
    BG_PAGE: str
    BG_CARD: str
    BG_INNER: str
    TEXT_PRIMARY: str
    TEXT_MUTE: str
    BORDER_LINE: str
    GRID_COLOR: str
    TAG_BG: str
    TAG_TEXT: str
    TAG_BORDER: str
    TRACK_WARN: str
    TRACK_DANGER: str
    TRACK_NEUTRAL: str
    TBL_HEAD_BG: str
    TBL_ROW_BG: str
    TBL_ROW_HOVER: str
    TBL_DIVIDER: str
    BADGE_WARN_BG: str
    BADGE_WARN_TEXT: str
    BADGE_OK_BG: str
    BADGE_OK_TEXT: str


DARK = Palette(
    BG_PAGE="#080808",
    BG_CARD="#141414",
    BG_INNER="#262626",
    TEXT_PRIMARY="#ededed",
    TEXT_MUTE="#a3a39e",
    BORDER_LINE="#2e2e2e",
    GRID_COLOR="#222222",
    TAG_BG="#0c2a1e",
    TAG_TEXT="#34d399",
    TAG_BORDER="#134e38",
    TRACK_WARN="#2e2107",
    TRACK_DANGER="#340f0f",
    TRACK_NEUTRAL="#1f1f1f",
    TBL_HEAD_BG="#1b1b1b",
    TBL_ROW_BG="#141414",
    TBL_ROW_HOVER="#1b1b1b",
    TBL_DIVIDER="#242424",
    BADGE_WARN_BG="#2e2107",
    BADGE_WARN_TEXT="#fbbf24",
    BADGE_OK_BG="#0c2a1e",
    BADGE_OK_TEXT="#34d399",
)

LIGHT = Palette(
    BG_PAGE="#ececea",
    BG_CARD="#ffffff",
    BG_INNER="#e4e4e1",
    TEXT_PRIMARY="#000000",
    TEXT_MUTE="#5c5c58",
    BORDER_LINE="#d9d9d5",
    GRID_COLOR="#ececea",
    TAG_BG="#e1f3ea",
    TAG_TEXT="#0f7b4f",
    TAG_BORDER="#b7e2cd",
    TRACK_WARN="#fbefd5",
    TRACK_DANGER="#fce8e6",
    TRACK_NEUTRAL="#f1f0ec",
    TBL_HEAD_BG="#f4f3ef",
    TBL_ROW_BG="#ffffff",
    TBL_ROW_HOVER="#f9f9f7",
    TBL_DIVIDER="#ececea",
    BADGE_WARN_BG="#fef3c7",
    BADGE_WARN_TEXT="#b45309",
    BADGE_OK_BG="#e1f3ea",
    BADGE_OK_TEXT="#0f7b4f",
)


def is_dark_mode() -> bool:
    """Tema dari `?theme=dark|light` (dikirim aplikasi utama); bila tidak ada, ikut tema Streamlit."""
    query_theme = str(st.query_params.get("theme", "")).lower()
    if query_theme in ("dark", "light"):
        return query_theme == "dark"
    try:
        return str(getattr(st.context.theme, "type", "dark")).lower() == "dark"
    except Exception:
        return True


def palette_for(is_dark: bool) -> Palette:
    return DARK if is_dark else LIGHT


def global_css(p: Palette) -> str:
    """Gaya CSS halaman (kartu, KPI, tabel, filter)."""
    return f"""
    <style>
    @import url('https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700&family=Jost:wght@300;400;500&display=swap');

    [data-testid="stSidebar"],
    [data-testid="collapsedControl"],
    section[data-testid="stSidebarNav"] {{
        display: none !important;
    }}

    html, body, [class*="css"] {{
        font-family: 'Figtree', ui-sans-serif, system-ui, sans-serif;
        background-color: {p.BG_PAGE};
        color: {p.TEXT_PRIMARY};
        -webkit-font-smoothing: antialiased;
    }}

    .stApp {{
        background-color: {p.BG_PAGE};
        color: {p.TEXT_PRIMARY};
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
        color: {p.TEXT_PRIMARY} !important;
        margin: 0 !important;
        line-height: 1.2 !important;
        letter-spacing: -0.015em !important;
    }}

    .reporting-period {{
        font-family: 'Figtree', ui-sans-serif, system-ui, sans-serif !important;
        font-size: 0.88rem !important;
        font-weight: 400 !important;
        color: {p.TEXT_MUTE} !important;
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
        color: {p.TEXT_PRIMARY} !important;
        -webkit-text-fill-color: {p.TEXT_PRIMARY} !important;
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
        background-color: {p.BG_CARD} !important;
        background: {p.BG_CARD} !important;
        border-color: {p.BORDER_LINE} !important;
        color: {p.TEXT_PRIMARY} !important;
        border-radius: 10px !important;
    }}

    div[data-testid="stMultiSelect"] input,
    div[data-testid="stSelectbox"] input,
    div[data-baseweb="select"] input,
    div[data-baseweb="select"] span,
    div[data-baseweb="select"] div {{
        color: {p.TEXT_PRIMARY} !important;
    }}

    /* Placeholder di dalam multiselect, selectbox & input */
    div[data-testid="stMultiSelect"] input::placeholder,
    div[data-testid="stSelectbox"] input::placeholder,
    div[data-baseweb="select"] input::placeholder,
    div[data-baseweb="select"] div[class*="placeholder"],
    div[data-baseweb="select"] span[class*="placeholder"],
    div[data-baseweb="select"] [data-testid="stSelectboxPlaceholder"] {{
        color: {p.TEXT_MUTE} !important;
        -webkit-text-fill-color: {p.TEXT_MUTE} !important;
        opacity: 1 !important;
    }}

    div[data-baseweb="select"] svg,
    div[data-baseweb="select"] svg path {{
        fill: {p.TEXT_MUTE} !important;
        color: {p.TEXT_MUTE} !important;
    }}

    div[data-baseweb="select"] > div:focus-within {{
        border-color: {p.TAG_TEXT} !important;
        box-shadow: 0 0 0 1px {p.TAG_TEXT} !important;
    }}

    /* Number Input di Light & Dark */
    div[data-testid="stNumberInput"] > div,
    div[data-testid="stNumberInput"] > div > div,
    div[data-baseweb="input"] {{
        background-color: {p.BG_CARD} !important;
        background: {p.BG_CARD} !important;
        border: 1px solid {p.BORDER_LINE} !important;
        border-radius: 10px !important;
        overflow: hidden !important;
    }}

    div[data-testid="stNumberInput"] input {{
        background-color: {p.BG_CARD} !important;
        background: {p.BG_CARD} !important;
        color: {p.TEXT_PRIMARY} !important;
        -webkit-text-fill-color: {p.TEXT_PRIMARY} !important;
        border: none !important;
        border-radius: 0 !important;
    }}

    div[data-testid="stNumberInput"] button {{
        background-color: {p.BG_CARD} !important;
        background: {p.BG_CARD} !important;
        border: none !important;
        border-radius: 0 !important;
        color: {p.TEXT_PRIMARY} !important;
    }}

    div[data-testid="stNumberInput"] button:hover {{
        background-color: {p.TBL_ROW_HOVER} !important;
    }}

    /* Menu dropdown Light / Dark */
    div[data-baseweb="popover"],
    div[data-baseweb="popover"] > div,
    div[data-baseweb="popover"] > div > div,
    div[data-baseweb="menu"],
    ul[data-baseweb="menu"],
    ul[data-testid="stSelectboxVirtualDropdown"] {{
        background-color: {p.BG_CARD} !important;
        background: {p.BG_CARD} !important;
        border-color: {p.BORDER_LINE} !important;
        color: {p.TEXT_PRIMARY} !important;
        border-radius: 10px !important;
        overflow: hidden !important;
    }}

    div[data-baseweb="menu"] li,
    div[data-baseweb="menu"] div[role="option"],
    ul[data-baseweb="menu"] li,
    ul[data-testid="stSelectboxVirtualDropdown"] li {{
        background-color: {p.BG_CARD} !important;
        background: {p.BG_CARD} !important;
        color: {p.TEXT_PRIMARY} !important;
        -webkit-text-fill-color: {p.TEXT_PRIMARY} !important;
    }}

    div[data-baseweb="menu"] li span,
    div[data-baseweb="menu"] div[role="option"] span,
    ul[data-testid="stSelectboxVirtualDropdown"] li span {{
        color: {p.TEXT_PRIMARY} !important;
        -webkit-text-fill-color: {p.TEXT_PRIMARY} !important;
    }}

    div[data-baseweb="menu"] li:hover,
    div[data-baseweb="menu"] div[role="option"]:hover,
    ul[data-baseweb="menu"] li:hover,
    ul[data-testid="stSelectboxVirtualDropdown"] li:hover {{
        background-color: {p.TBL_ROW_HOVER} !important;
        background: {p.TBL_ROW_HOVER} !important;
    }}

    /* Pill/kapsul pilihan di st.multiselect */
    div[data-testid="stMultiSelect"] span[data-baseweb="tag"],
    div[data-testid="stMultiSelect"] div[data-baseweb="tag"],
    div[data-baseweb="select"] span[data-baseweb="tag"],
    div[data-baseweb="select"] div[data-baseweb="tag"],
    span[data-baseweb="tag"],
    div[data-baseweb="tag"] {{
        background-color: {p.TAG_BG} !important;
        background: {p.TAG_BG} !important;
        color: {p.TAG_TEXT} !important;
        border: 1px solid {p.TAG_BORDER} !important;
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
        color: {p.TAG_TEXT} !important;
        font-weight: 600 !important;
        font-size: 0.86rem !important;
    }}

    div[data-testid="stMultiSelect"] [data-baseweb="tag"] svg,
    div[data-testid="stMultiSelect"] [data-baseweb="tag"] svg path,
    [data-baseweb="tag"] svg,
    [data-baseweb="tag"] svg path {{
        fill: {p.TAG_TEXT} !important;
        color: {p.TAG_TEXT} !important;
    }}

    div[data-testid="stMultiSelect"] [data-baseweb="tag"] [role="button"],
    [data-baseweb="tag"] [role="button"] {{
        background-color: transparent !important;
        color: {p.TAG_TEXT} !important;
    }}

    div[data-testid="stMultiSelect"] [data-baseweb="tag"] [role="button"]:hover,
    [data-baseweb="tag"] [role="button"]:hover {{
        background-color: rgba(15, 123, 79, 0.16) !important;
        border-radius: 999px !important;
    }}

    .stApp,
    div[data-testid="stMultiSelect"],
    div[data-baseweb="select"] {{
        --primary-color: {p.TAG_TEXT} !important;
    }}

    .kpi-card {{
        background: {p.BG_CARD};
        border-radius: 12px;
        border: 1px solid {p.BORDER_LINE};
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
        color: {p.TEXT_MUTE};
        line-height: 1.3;
    }}

    /* Sudut melengkung & garis tepi container ber-border konsisten di Light & Dark */
    [data-testid="stVerticalBlockBorderWrapper"] {{
        background-color: {p.BG_CARD} !important;
        border: 1px solid {p.BORDER_LINE} !important;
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
        color: {p.TEXT_PRIMARY} !important;
        margin: 0 0 0.2rem 0;
        line-height: 1.3;
    }}

    .chart-subtitle {{
        font-family: 'Figtree', ui-sans-serif, system-ui, sans-serif !important;
        font-size: 0.80rem;
        font-weight: 400;
        color: {p.TEXT_MUTE};
        margin: 0;
        line-height: 1.35;
    }}

    /* STYLE TABEL (bersih tanpa garis kotak-kotak antar-kolom) */
    .khp-table-wrap {{
        width: 100%;
        overflow-x: auto;
        border: 1px solid {p.BORDER_LINE};
        border-radius: 12px;
        background-color: {p.TBL_ROW_BG};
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
        background: {p.BORDER_LINE};
        border-radius: 999px;
    }}

    .khp-table {{
        width: 100%;
        border-collapse: collapse;
        border: none !important;
        font-family: 'Figtree', ui-sans-serif, system-ui, sans-serif;
        font-size: 0.87rem;
        color: {p.TEXT_PRIMARY};
    }}

    .khp-table th,
    .khp-table td {{
        border: none !important;
    }}

    .khp-table thead tr {{
        background-color: {p.TBL_HEAD_BG};
        border-top: 1px solid {p.BORDER_LINE} !important;
        border-bottom: 1px solid {p.BORDER_LINE} !important;
    }}

    .khp-table th {{
        padding: 0.72rem 0.95rem;
        font-weight: 500;
        font-size: 0.80rem;
        color: {p.TEXT_MUTE};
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
        color: {p.TEXT_PRIMARY};
    }}

    .khp-table th.khp-th-day .d-name {{
        display: block;
        font-size: 0.72rem;
        font-weight: 400;
        color: {p.TEXT_MUTE};
    }}

    .khp-table tbody tr {{
        background-color: {p.TBL_ROW_BG};
        border-bottom: 1px solid {p.TBL_DIVIDER} !important;
        transition: background-color 0.14s ease;
    }}

    .khp-table tbody tr:last-child {{
        border-bottom: none !important;
    }}

    .khp-table tbody tr:hover {{
        background-color: {p.TBL_ROW_HOVER};
    }}

    .khp-table.roster-matrix td.khp-td-cell {{
        padding: 0.72rem 0.35rem;
        text-align: center;
        font-weight: 400;
        font-size: 0.85rem;
        color: {p.TEXT_PRIMARY};
        background: transparent;
    }}

    .khp-table.roster-matrix td.khp-td-cell.off {{
        color: {p.TEXT_MUTE};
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
        background-color: {p.TBL_HEAD_BG};
        z-index: 3;
    }}

    .khp-emp-name {{
        font-weight: 600;
        color: {p.TEXT_PRIMARY};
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
        background-color: {p.BADGE_OK_BG};
        color: {p.BADGE_OK_TEXT};
    }}

    .khp-pill.warn {{
        background-color: {p.BADGE_WARN_BG};
        color: {p.BADGE_WARN_TEXT};
    }}

    .khp-num {{
        font-variant-numeric: tabular-nums;
        font-weight: 400;
        text-align: center;
    }}

    /* Tombol Unduh CSV & Terapkan Jadwal agar selaras dengan tema Light / Dark */
    div[data-testid="stDownloadButton"] button {{
        background-color: {p.BG_CARD} !important;
        color: {p.TEXT_PRIMARY} !important;
        border: 1px solid {p.BORDER_LINE} !important;
        border-radius: 8px !important;
        font-weight: 500 !important;
        margin-top: 0.35rem !important;
    }}

    div[data-testid="stDownloadButton"] button:hover {{
        background-color: {p.TBL_ROW_HOVER} !important;
        border-color: {p.TAG_TEXT} !important;
        color: {p.TAG_TEXT} !important;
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

    /* Tag pilihan filter dan teks placeholder (menggantikan skrip JavaScript lama; murni CSS) */
    span[data-baseweb="tag"],
    div[data-baseweb="tag"] {{
        background: {p.TAG_BG} !important;
        color: {p.TAG_TEXT} !important;
        border: 1px solid {p.TAG_BORDER} !important;
        border-radius: 999px !important;
        padding: 3px 11px !important;
    }}
    span[data-baseweb="tag"] span,
    span[data-baseweb="tag"] div,
    div[data-baseweb="tag"] span,
    div[data-baseweb="tag"] div {{
        color: {p.TAG_TEXT} !important;
        font-weight: 600 !important;
    }}
    span[data-baseweb="tag"] svg,
    span[data-baseweb="tag"] svg path,
    div[data-baseweb="tag"] svg,
    div[data-baseweb="tag"] svg path {{
        fill: {p.TAG_TEXT} !important;
        color: {p.TAG_TEXT} !important;
    }}
    div[data-baseweb="select"] input::placeholder {{
        color: {p.TEXT_MUTE} !important;
        -webkit-text-fill-color: {p.TEXT_MUTE} !important;
        opacity: 1 !important;
    }}
    </style>
    """
