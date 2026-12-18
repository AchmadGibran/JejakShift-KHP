"""Tabel HTML bergaya panel owner (matriks jadwal dan tabel alasan rekomendasi)."""
import html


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


def render_khp_alasan_html(df_alasan, mute_color):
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
            f'<td class="khp-num" style="color:{mute_color};">{n_off}</td>'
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

