"""Rekomendasi jadwal shift bulanan: profil ketepatan jam masuk + penjadwalan yang adil. Fungsi murni (tanpa Streamlit)."""
import calendar
import math

import pandas as pd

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

