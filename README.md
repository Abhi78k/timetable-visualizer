# Timetable Visualizer

A frontend-only viewer for theory and lab timetables. No backend, database or upload step:
the data is two CSV files in this repository.

## Run

Requires Node.js 20.19 or newer.

```bash
npm install
npm run dev
```

`npm run build` writes a static site to `dist/`; `npm run preview` serves it locally.

## Change the data

Replace these two files, keeping the file names:

- `data/theory_schedule.csv`
- `data/lab_schedule.csv`

The dev server reloads on save. A deployed site needs a new `npm run build`.

### Columns used

Keep the header row. Other columns may be present and are ignored.

| Both files | Theory only | Lab only |
| --- | --- | --- |
| `day`, `course_instance_id`, `course_code`, `course_name`, `teacher_id`, `teacher_name`, `staff_code`, `room_number`, `block`, `group_name`, `department`, `semester`, `day_pattern` | `time_slot`, `session_type` | `session_name`, `time_range`, `course_code_display`, `batch_label` |

`day` accepts `monday`, `tuesday`, `wed`, `thur`, `fri`, `saturday` (and the usual long or short forms).

A missing column or an unreadable row is reported in a banner at the top of the page.

## Sections

A `course_instance_id` ending in `__sN` puts the row in section N (`__s0` is Section A).
Those semesters get a Section filter (choose department and semester first) and one timetable per section.
Semesters without the suffix get one timetable per department with all groups together.
Use the Group filter or Group-wise view to see a single group.

`partner_instance_id` and `is_co_scheduled` are optional; rows with both set are marked `25 + 25`.

## Note on publishing

The CSV contents, including staff names and codes, are bundled into the built site.
Anyone who can open the site can read them.
