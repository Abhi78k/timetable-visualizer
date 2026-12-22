import React, { useMemo, useState } from 'react';
import { DAY_LABELS, DAYS, displayDays, loadSchedule, sectionLabel } from './data.js';

const { sessions, problems } = loadSchedule();

const sectionTitle = (s) => [
  s.department || 'Unassigned department',
  `Semester ${s.semester || 'unknown'}`,
  s.section === null ? 'All groups' : `Section ${sectionLabel(s.section)}`
].join(' · ');

const VIEWS = {
  section: { label: 'Section-wise', key: sectionTitle },
  department: { label: 'Department-wise', key: (s) => s.department || 'Unassigned department' },
  semester: { label: 'Semester-wise', key: (s) => `Semester ${s.semester || 'unknown'}` },
  group: { label: 'Group-wise', key: (s) => s.group || 'Unassigned group' },
  room: { label: 'Room-wise', key: (s) => s.room || 'Unassigned room' },
  teacher: {
    label: 'Teacher-wise',
    key: (s) => `${s.teacherId}|${s.teacherName}`,
    title: (s) => `${s.teacherName || 'Staff TBA'}${s.staffCode ? ` (${s.staffCode})` : ''}`
  },
  day: { label: 'Day-wise', key: (s) => s.day, title: (s) => DAY_LABELS[s.day] }
};

const EMPTY_FILTERS = { type: '', day: '', department: '', semester: '', section: '', group: '', dayPattern: '', course: '', teacher: '', room: '' };

const collator = new Intl.Collator(undefined, { numeric: true });

function unique(rows, field) {
  return [...new Set(rows.map((row) => row[field]).filter(Boolean))].sort(collator.compare);
}

function groupRows(rows, view) {
  const { key, title } = VIEWS[view];
  const groups = new Map();
  for (const row of rows) {
    const id = key(row);
    if (!groups.has(id)) groups.set(id, { id, title: title ? title(row) : id, rows: [] });
    groups.get(id).rows.push(row);
  }
  const list = [...groups.values()];
  return view === 'day'
    ? list.sort((a, b) => DAYS.indexOf(a.id) - DAYS.indexOf(b.id))
    : list.sort((a, b) => collator.compare(a.title, b.title));
}

export default function App() {
  const [view, setView] = useState('section');
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  // Only opened groups render their table, which keeps large datasets responsive.
  const [toggled, setToggled] = useState({});

  const update = (name, value) => setFilters((current) => ({
    ...current,
    [name]: value,
    ...(name === 'department' || name === 'semester' ? { group: '', section: '' } : {})
  }));

  const sectionMode = useMemo(() => sessions.some((s) => s.section !== null &&
    (!filters.semester || s.semester === filters.semester) &&
    (!filters.department || s.department === filters.department)), [filters.department, filters.semester]);
  const sectionReady = Boolean(filters.department && filters.semester);

  const options = useMemo(() => ({
    dayPatterns: unique(sessions, 'dayPattern'),
    sections: [...new Set(sessions
      .filter((s) => s.section !== null && s.department === filters.department && s.semester === filters.semester)
      .map((s) => s.section))].sort((a, b) => a - b),
    departments: unique(sessions, 'department'),
    semesters: unique(sessions, 'semester'),
    groups: unique(sessions.filter((s) =>
      (!filters.department || s.department === filters.department) &&
      (!filters.semester || s.semester === filters.semester)), 'group')
  }), [filters.department, filters.semester]);

  const visible = useMemo(() => {
    const course = filters.course.trim().toLowerCase();
    const teacher = filters.teacher.trim().toLowerCase();
    const room = filters.room.trim().toLowerCase();
    return sessions.filter((s) =>
      (!filters.type || s.type === filters.type) &&
      (!filters.day || s.day === filters.day) &&
      (!filters.department || s.department === filters.department) &&
      (!filters.semester || s.semester === filters.semester) &&
      (!filters.group || s.group === filters.group) &&
      (!filters.section || String(s.section) === filters.section) &&
      (!filters.dayPattern || s.dayPattern === filters.dayPattern) &&
      (!course || `${s.courseCode} ${s.courseName}`.toLowerCase().includes(course)) &&
      (!teacher || `${s.teacherName} ${s.staffCode}`.toLowerCase().includes(teacher)) &&
      (!room || `${s.room} ${s.block}`.toLowerCase().includes(room)));
  }, [filters]);

  // Choosing a department splits it: by section where the data has sections.
  const grouping = view === 'department' && filters.department ? 'section' : view;
  const groups = useMemo(() => groupRows(visible, grouping), [visible, grouping]);

  const isOpen = (group, index) => toggled[`${view}:${group.id}`] ?? (index === 0 || groups.length <= 3);
  const setAll = (open) => setToggled(Object.fromEntries(groups.map((g) => [`${view}:${g.id}`, open])));

  return (
    <>
      <nav className="navbar">
        <strong className="brand">Timetable Visualizer</strong>
        <div className="views">
          {Object.entries(VIEWS).map(([id, { label }]) => (
            <button key={id} className={view === id ? 'active' : ''} onClick={() => setView(id)}>{label}</button>
          ))}
        </div>
      </nav>

      <main>
        {problems.map((problem) => <div key={problem} className="problem" role="alert">{problem}</div>)}

        <section className="card filters-card">
          <div className="filters">
            <Select label="Type" value={filters.type} onChange={(v) => update('type', v)}
              options={[['theory', 'Theory'], ['lab', 'Lab']]} />
            <Select label="Day" value={filters.day} onChange={(v) => update('day', v)}
              options={DAYS.map((day) => [day, DAY_LABELS[day]])} />
            <Select label="Department" value={filters.department} onChange={(v) => update('department', v)}
              options={options.departments.map((d) => [d, d])} />
            <Select label="Semester" value={filters.semester} onChange={(v) => update('semester', v)}
              options={options.semesters.map((s) => [s, `Semester ${s}`])} />
            {sectionMode && (
              <Select label="Section" value={filters.section} onChange={(v) => update('section', v)}
                disabled={!sectionReady} placeholder={sectionReady ? 'All' : 'Pick department and semester'}
                options={options.sections.map((i) => [String(i), `Section ${sectionLabel(i)}`])} />
            )}
            {!(sectionMode && filters.semester) && (
              <Select label="Group" value={filters.group} onChange={(v) => update('group', v)}
                options={options.groups.map((g) => [g, g])} />
            )}
            <Select label="Day pattern" value={filters.dayPattern} onChange={(v) => update('dayPattern', v)}
              options={options.dayPatterns.map((p) => [p, p])} />
            <Search label="Course" value={filters.course} onChange={(v) => update('course', v)} placeholder="Code or name" />
            <Search label="Teacher" value={filters.teacher} onChange={(v) => update('teacher', v)} placeholder="Name or staff code" />
            <Search label="Room" value={filters.room} onChange={(v) => update('room', v)} placeholder="Room or block" />
          </div>
          <div className="summary">
            <span>
              {visible.length} of {sessions.length} sessions
              {' · '}{visible.filter((s) => s.type === 'theory').length} theory
              {' · '}{visible.filter((s) => s.type === 'lab').length} lab
              {' · '}{groups.length} timetable(s)
            </span>
            <div className="actions">
              <button onClick={() => setAll(true)}>Expand all</button>
              <button onClick={() => setAll(false)}>Collapse all</button>
              <button onClick={() => setFilters(EMPTY_FILTERS)}>Reset filters</button>
              <button onClick={() => window.print()}>Print</button>
            </div>
          </div>
        </section>

        {groups.length === 0 && <div className="card empty">No sessions match the current filters.</div>}

        {groups.map((group, index) => {
          const open = isOpen(group, index);
          return (
            <article key={`${view}:${group.id}`} className="card">
              <button className="card-header" aria-expanded={open}
                onClick={() => setToggled((current) => ({ ...current, [`${view}:${group.id}`]: !open }))}>
                <span className="card-title">{open ? '▾' : '▸'} {group.title}</span>
                <span>{group.rows.length} sessions</span>
              </button>
              {open && (
                <>
                  <div className="day-pattern">Day pattern: {unique(group.rows, 'dayPattern').join(', ') || '-'}</div>
                  <Timetable rows={group.rows} view={view} />
                </>
              )}
            </article>
          );
        })}
      </main>
    </>
  );
}

function Timetable({ rows, view }) {
  const days = view === 'day' ? [rows[0].day] : displayDays(rows);
  const sections = [['theory', 'Theory Sessions'], ['lab', 'Lab Sessions']].map(([type, title]) => {
    const slots = new Map();
    for (const row of rows) {
      if (row.type !== type) continue;
      if (!slots.has(row.time)) slots.set(row.time, { time: row.time, name: row.slotName, start: row.start, cells: {} });
      (slots.get(row.time).cells[row.day] ??= []).push(row);
    }
    return { type, title, slots: [...slots.values()].sort((a, b) => a.start - b.start) };
  }).filter((section) => section.slots.length);

  return (
    <div className="table-wrap">
      <table style={{ minWidth: 92 + days.length * 140 }}>
        <colgroup>
          <col className="time-col" />
          {days.map((day) => <col key={day} />)}
        </colgroup>
        <thead>
          <tr>
            <th>Time</th>
            {days.map((day) => <th key={day}>{DAY_LABELS[day]}</th>)}
          </tr>
        </thead>
        <tbody>
          {sections.map((section) => (
            <React.Fragment key={section.type}>
              <tr className="section-row"><td colSpan={days.length + 1}>{section.title}</td></tr>
              {section.slots.map((slot) => (
                <tr key={slot.time}>
                  <td className="time-cell">
                    <strong>{slot.time}</strong>
                    {slot.name && <span>{slot.name}</span>}
                  </td>
                  {days.map((day) => (
                    <td key={day}>
                      <div className="cell">
                        {(slot.cells[day] || []).map((session) => <Session key={session.id} session={session} />)}
                      </div>
                    </td>
                  ))}
                </tr>
              ))}
            </React.Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Session({ session }) {
  const groupNumber = session.group.match(/_G(\d+)$/)?.[1];
  const tooltip = [
    `${session.courseCode} - ${session.courseName}`,
    `${session.sessionType} · ${DAY_LABELS[session.day]} ${session.time}`,
    `Teacher: ${session.teacherName || '-'} ${session.staffCode}`,
    `Room: ${session.room || '-'} ${session.block}`,
    ...(session.section === null ? [] : [`Section: ${sectionLabel(session.section)}`]),
    `Group: ${session.group || '-'}`,
    `Instance: ${session.courseInstanceId || '-'}`
  ].join('\n');

  return (
    <div className={`session ${session.type}${session.batch ? ' batched' : ''}`} title={tooltip}>
      {session.section !== null
        ? <span className="group-badge">{sectionLabel(session.section)}</span>
        : groupNumber && <span className="group-badge">G{groupNumber}</span>}
      {session.paired && <span className="paired">25 + 25</span>}
      <strong>{session.courseCode}</strong>
      <span className="course">{session.courseName || '-'}</span>
      <span className="teacher">{session.teacherName || '-'}</span>
      <span>{session.room || '-'}</span>
      {session.type === 'lab' && <span className="batch">{session.batch || 'No-Batch'}</span>}
      {session.courseInstanceId && <small className="instance">{session.courseInstanceId}</small>}
    </div>
  );
}

function Select({ label, value, onChange, options, disabled = false, placeholder = 'All' }) {
  return (
    <label>
      <span>{label}</span>
      <select value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)}>
        <option value="">{placeholder}</option>
        {options.map(([id, text]) => <option key={id} value={id}>{text}</option>)}
      </select>
    </label>
  );
}

function Search({ label, value, onChange, placeholder }) {
  return (
    <label>
      <span>{label}</span>
      <input type="search" value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}
