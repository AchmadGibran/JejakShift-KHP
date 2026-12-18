"""Pembantu grafik matplotlib: format rupiah, sumbu bersih, batang kapsul."""
import matplotlib.patches as patches
from matplotlib.path import Path
import matplotlib.pyplot as plt

from khp.theme import Palette

_palette: Palette | None = None


def configure(p: Palette) -> None:
    """Dipanggil sekali per eksekusi halaman: menetapkan palet dan gaya dasar matplotlib."""
    global _palette
    _palette = p
    plt.rcParams["font.sans-serif"] = "DejaVu Sans"
    plt.rcParams["text.color"] = p.TEXT_PRIMARY
    plt.rcParams["axes.labelcolor"] = p.TEXT_PRIMARY
    plt.rcParams["xtick.color"] = p.TEXT_MUTE
    plt.rcParams["ytick.color"] = p.TEXT_MUTE


def _p() -> Palette:
    if _palette is None:
        raise RuntimeError("plotting.configure(palette) belum dipanggil.")
    return _palette


def format_compact_idr(val):
    if val >= 1e6:
        return f"Rp{val / 1e6:.2f} Jt"
    elif val >= 1e3:
        return f"Rp{val / 1e3:,.0f} Rb".replace(",", ".")
    return f"Rp{int(round(val)):,}".replace(",", ".")


def format_full_idr(val):
    return f"Rp{int(round(val)):,}".replace(",", ".")


def style_clean_axes(ax, grid_axis=None):
    ax.set_facecolor(_p().BG_CARD)
    for spine in ["top", "right", "left", "bottom"]:
        ax.spines[spine].set_visible(False)
    ax.tick_params(colors=_p().TEXT_MUTE, labelsize=9.0, length=0)
    if grid_axis:
        ax.grid(axis=grid_axis, linestyle="-", linewidth=0.8, alpha=0.85, color=_p().GRID_COLOR)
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
            f'<td class="khp-num" style="color:{_p().TEXT_MUTE};">{n_off}</td>'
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

