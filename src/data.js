import Papa from 'papaparse';
import theoryCsv from '../data/theory_schedule.csv?raw';
import labCsv from '../data/lab_schedule.csv?raw';

export const DAYS = ['monday', 'tuesday', 'wed', 'thur', 'fri', 'saturday'];

export const DAY_LABELS = {
  monday: 'Monday',
  tuesday: 'Tuesday',
  wed: 'Wednesday',
  thur: 'Thursday',
  fri: 'Friday',
  saturday: 'Saturday'
};

const DAY_ALIASES = {
  monday: 'monday', mon: 'monday',
  tuesday: 'tuesday', tue: 'tuesday', tues: 'tuesday',
  wednesday: 'wed', wed: 'wed',
  thursday: 'thur', thu: 'thur', thur: 'thur', thurs: 'thur',
  friday: 'fri', fri: 'fri',
  saturday: 'saturday', sat: 'saturday'
};

// Semesters left out of the app. The CSV rows stay untouched.
const HIDDEN_SEMESTERS = ['2'];

const COMMON_COLUMNS = [
  'day', 'course_instance_id', 'course_code', 'course_name', 'teacher_id', 'teacher_name',
  'staff_code', 'room_number', 'block', 'group_name', 'department', 'semester', 'day_pattern'
];

const SOURCES = [
  {
    type: 'theory',
    file: 'theory_schedule.csv',
    text: theoryCsv,
    timeColumn: 'time_slot',
    columns: ['time_slot', 'session_type']
  },
  {
    type: 'lab',
    file: 'lab_schedule.csv',
    text: labCsv,
    timeColumn: 'time_range',
    columns: ['session_name', 'time_range', 'course_code_display', 'batch_label']
  }
];

// A course_instance_id ending in __sN places the row in section N (0 = A).
function sectionIndexOf(courseInstanceId) {
  const match = courseInstanceId.match(/__s(\d+)$/i);
  return match ? Number(match[1]) : null;
}

export function sectionLabel(index) {
  let value = index + 1;
  let label = '';
  while (value > 0) {
    value -= 1;
    label = String.fromCharCode(65 + (value % 26)) + label;
    value = Math.floor(value / 26);
  }
  return label;
}

// CSE-A and CSE-B are one department: A keeps Sections A-G, B continues from H.
function mergeCseStreams(department, section) {
  const stream = department.match(/^(?:computer science\s*(?:&|and)\s*engineering|cse)\s*[- ]?([ab])$/i);
  if (!stream) return { department, section };
  const offset = stream[1].toUpperCase() === 'B' && section !== null ? 7 : 0;
  return { department: 'Computer Science & Engineering', section: section === null ? null : section + offset };
}

// Rows without a suffix take their group's section, if that group has exactly one.
function fillMissingSections(sessions) {
  const byGroup = new Map();
  for (const s of sessions) {
    if (s.section === null || !s.group) continue;
    const key = `${s.department}|${s.semester}|${s.group}`;
    if (!byGroup.has(key)) byGroup.set(key, new Set());
    byGroup.get(key).add(s.section);
  }
  for (const s of sessions) {
    const found = byGroup.get(`${s.department}|${s.semester}|${s.group}`);
    if (s.section === null && found?.size === 1) [s.section] = found;
  }
}

// The CSVs use a 12-hour clock without AM/PM: hours before 7 are afternoon.
function startMinutes(timeLabel) {
  const match = timeLabel.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return Number.MAX_SAFE_INTEGER;
  const hour = Number(match[1]);
  return (hour < 7 ? hour + 12 : hour) * 60 + Number(match[2]);
}

function parseSource(source, problems) {
  const result = Papa.parse(source.text.replace(/^\uFEFF/, ''), {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (header) => header.trim(),
    transform: (value) => value.trim()
  });

  const missing = [...COMMON_COLUMNS, ...source.columns]
    .filter((column) => !result.meta.fields?.includes(column));
  if (missing.length) {
    problems.push(`${source.file}: missing column(s) ${missing.join(', ')}. File not shown.`);
    return [];
  }

  if (result.errors.length) {
    const first = result.errors[0];
    problems.push(`${source.file}: ${result.errors.length} malformed row(s), first at data row ${first.row + 1}: ${first.message}`);
  }

  const sessions = [];
  let skipped = 0;
  result.data.forEach((row, index) => {
    const day = DAY_ALIASES[row.day.toLowerCase()];
    const time = row[source.timeColumn];
    if (!day || !time) {
      skipped += 1;
      return;
    }
    const { department, section } = mergeCseStreams(row.department, sectionIndexOf(row.course_instance_id));
    sessions.push({
      id: `${source.type}-${index}`,
      type: source.type,
      day,
      time,
      start: startMinutes(time),
      slotName: source.type === 'lab' ? row.session_name : '',
      sessionType: source.type === 'lab' ? 'Lab' : row.session_type,
      courseInstanceId: row.course_instance_id,
      courseCode: row.course_code_display || row.course_code,
      courseName: row.course_name,
      teacherId: row.teacher_id,
      teacherName: row.teacher_name,
      staffCode: row.staff_code,
      room: row.room_number,
      block: row.block,
      group: row.group_name,
      department,
      section,
      paired: /^true$/i.test(row.is_co_scheduled || '') && Boolean(row.partner_instance_id),
      semester: row.semester,
      dayPattern: row.day_pattern,
      batch: row.batch_label || ''
    });
  });

  if (skipped) problems.push(`${source.file}: ${skipped} row(s) skipped (unknown day or empty time).`);
  return sessions;
}

export function loadSchedule() {
  const problems = [];
  const sessions = SOURCES.flatMap((source) => parseSource(source, problems))
    .filter((s) => !HIDDEN_SEMESTERS.includes(s.semester));
  fillMissingSections(sessions);
  return { sessions, problems };
}

// Six columns when the rows span Monday and Saturday, otherwise the five-day week they follow.
export function displayDays(rows) {
  const used = new Set(rows.map((row) => row.day));
  if (used.has('monday') && used.has('saturday')) return DAYS;
  const tuesdayWeek = used.has('saturday') || rows.some((row) => /^tue.*sat/i.test(row.dayPattern));
  return tuesdayWeek ? DAYS.slice(1) : DAYS.slice(0, 5);
}
