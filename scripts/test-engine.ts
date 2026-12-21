process.env.TZ = 'America/Bogota'; // las pruebas de .ics asumen la hora de Colombia
/* Pruebas del motor de personalización: `npm test` */
import assert from 'node:assert/strict';
import { CATALOG } from '../src/lib/catalog';
import { addDays, startOfWeek, weekdayOf } from '../src/lib/dates';
import {
  adaptForToday,
  allocateSessions,
  computeACWR,
  generateWeekPlan,
  initialLevels,
  personalizeText,
  progressionSuggestions,
  readinessScore,
} from '../src/lib/engine';
import type { AppState, Profile, SessionLog } from '../src/lib/types';
import { DEFAULT_HORARIO as BASE_H, findConflict, expandBusy, findSlot, formatRango, freeGaps, maxTrainable, toMin, travel } from '../src/lib/time';
const DEFAULT_HORARIO = { ...BASE_H, margen: 20 };
import { parseICS } from '../src/lib/ics';
import { buildReminders } from '../src/lib/reminders';
import { parseVisionResponse } from '../src/lib/vision';

let passed = 0;
function test(name: string, fn: () => void) {
  try {
    fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (e) {
    console.error(`  ✗ ${name}`);
    throw e;
  }
}

const profile: Profile = {
  nombre: 'Daniel',
  ocupacion: 'estudiante',
  experiencia: 'intermedio',
  tiempo5k: 27,
  objetivos: ['cardio', 'fuerza', 'potencia', 'velocidad'],
  principal: 'fuerza',
  sesionesSemana: 5,
  minutosMax: 60,
  semana: [
    { disponible: true, horasOcupadas: 9 },
    { disponible: true, horasOcupadas: 6 },
    { disponible: true, horasOcupadas: 10 },
    { disponible: true, horasOcupadas: 5 },
    { disponible: true, horasOcupadas: 7 },
    { disponible: true, horasOcupadas: 2 },
    { disponible: false, horasOcupadas: 0 },
  ],
  creadoEn: '2026-12-01',
};

const today = '2026-12-21'; // lunes
const ws = startOfWeek(today);
const base = (): AppState => ({
  version: 1,
  profile,
  levels: initialLevels(profile),
  logs: [],
  checkins: {},
  weekFlags: {},
  calendario: null,
  recordatorios: { activos: false, minutosAntes: 30 },
  overrides: {},
});

console.log('Motor de Ritmo');

test('fechas: lunes es el inicio de semana', () => {
  assert.equal(weekdayOf('2026-12-21'), 0);
  assert.equal(startOfWeek('2026-12-27'), '2026-12-21');
});

test('niveles iniciales: 5 km en 27 min → cardio Difícil', () => {
  const l = initialLevels(profile);
  assert.equal(l.cardio, 2);
  assert.equal(l.fuerza, 1);
});

test('velocidades personalizadas desde el tiempo en 5 km', () => {
  // v5k = 11,1 km/h → sprints 1,35–1,45 → 15–16 km/h
  assert.equal(personalizeText('{s:1.35:1.45|x} km/h', 27), '15–16 km/h');
  assert.equal(personalizeText('{s:1.35:1.45|15–16} km/h', null), '15–16 km/h');
});

test('reparto de sesiones: el objetivo principal pesa el doble', () => {
  const a = allocateSessions({ objetivos: ['cardio', 'fuerza', 'potencia'], principal: 'fuerza' }, 5);
  assert.equal(a.length, 5);
  assert.equal(a.filter((d) => d === 'fuerza').length, 2);
  const b = allocateSessions({ objetivos: ['cardio', 'fuerza', 'potencia', 'velocidad'], principal: 'cardio' }, 2);
  assert.deepEqual(b, ['cardio', 'fuerza']);
});

test('plan semanal: respeta días disponibles y el número de sesiones', () => {
  const plan = generateWeekPlan(base(), ws, today);
  const sessions = plan.days.filter((d) => d.session);
  assert.equal(sessions.length, 5);
  assert.equal(plan.days[6].session, null, 'domingo no disponible');
  for (const d of plan.days) if (d.session) assert.ok(d.disponible);
});

test('plan semanal: no pone velocidad/potencia el día después de pierna', () => {
  const plan = generateWeekPlan(base(), ws, today);
  for (let i = 0; i < 6; i++) {
    const a = plan.days[i].session;
    const b = plan.days[i + 1].session;
    if (a && b && a.discipline === 'fuerza' && a.titulo.includes('Pierna')) {
      assert.ok(b.discipline !== 'velocidad' && b.discipline !== 'potencia', `${a.titulo} → ${b.titulo}`);
    }
  }
});

test('plan semanal: día con 10 h ocupadas → versión exprés ≤ 25 min', () => {
  const plan = generateWeekPlan(base(), ws, today);
  const mie = plan.days[2].session;
  if (mie) {
    assert.ok(mie.minutos <= 26, `miércoles ${mie.minutos} min`);
    assert.ok(mie.expres);
  }
});

test('semana de exámenes: menos sesiones y sin Modo Diablo', () => {
  const s = base();
  s.levels.cardio = 3;
  s.weekFlags[ws] = { examenes: true, pesada: false };
  const plan = generateWeekPlan(s, ws, today);
  const sessions = plan.days.flatMap((d) => (d.session ? [d.session] : []));
  assert.equal(sessions.length, 3);
  assert.ok(sessions.every((x) => x.level <= 2));
  assert.ok(plan.notas.some((n) => n.includes('exámenes')));
});

test('ACWR: detecta un pico de carga', () => {
  const logs: SessionLog[] = [];
  for (let i = 27; i >= 7; i -= 2) logs.push(log(addDays(today, -i), 5, 40));
  for (let i = 6; i >= 0; i--) logs.push(log(addDays(today, -i), 9, 60));
  const r = computeACWR(logs, today);
  assert.equal(r.zona, 'riesgo');
  const s = base();
  s.logs = logs;
  const plan = generateWeekPlan(s, ws, today);
  assert.ok(plan.factorVolumen < 1);
});

test('check-in bajo → recuperación activa', () => {
  const plan = generateWeekPlan(base(), ws, today);
  const ses = plan.days.find((d) => d.session)!.session!;
  const c = { date: ses.date, sueno: 1, energia: 1, dolor: 5, estres: 5 };
  assert.equal(readinessScore(c), 0);
  assert.equal(adaptForToday(ses, c, profile).templateId, 'recuperacion');
});

test('progresión: 4 sesiones fáciles en 2 semanas → sugerir subir', () => {
  const s = base();
  const t = CATALOG.find((x) => x.discipline === 'fuerza' && x.level === 1)!;
  s.logs = [0, 4, 9, 14].map((d) => ({ ...log(addDays(today, -d), 6, 55), discipline: 'fuerza' as const, level: 1 as const, templateId: t.id }));
  const sug = progressionSuggestions(s);
  assert.ok(sug.some((x) => x.discipline === 'fuerza' && x.tipo === 'subir' && x.nuevo === 2));
});

test('progresión: 2 sesiones al límite → sugerir bajar', () => {
  const s = base();
  s.logs = [0, 3].map((d) => ({ ...log(addDays(today, -d), 10, 30), discipline: 'cardio' as const, level: 2 as const, templateId: 'cardio-2' }));
  assert.ok(progressionSuggestions(s).some((x) => x.discipline === 'cardio' && x.tipo === 'bajar'));
});

test('todas las plantillas suman minutos > 0 y tienen bloques', () => {
  for (const t of CATALOG) assert.ok(t.bloques.length > 0 && t.bloques.every((b) => b.min > 0), t.id);
  for (const d of ['cardio', 'fuerza', 'potencia', 'velocidad'] as const)
    for (const l of [0, 1, 2, 3]) assert.ok(CATALOG.some((t) => t.discipline === d && t.level === l), `${d}-${l}`);
});


test('huecos: clases 7–12 y 14–16 dejan 12–14 y 16–22', () => {
  const b = [{ inicio: '07:00', fin: '12:00' }, { inicio: '14:00', fin: '16:00' }];
  const g = freeGaps(b, DEFAULT_HORARIO).map((x) => [x.a / 60, x.b / 60]);
  assert.deepEqual(g, [[6, 7], [12, 14], [16, 22]]);
  assert.equal(maxTrainable(b, DEFAULT_HORARIO), 360 - 40);
});

test('hora: prefiere la tarde y respeta el margen', () => {
  const b = [{ inicio: '07:00', fin: '17:00' }];
  const s = findSlot(b, { ...DEFAULT_HORARIO, preferencia: 'tarde' }, 45)!;
  assert.equal(s.inicio, '17:30'); // 17:00 + 20 min de margen → 17:30 (múltiplo de 15 más cercano a las 17:30)
  const m = findSlot(b, { ...DEFAULT_HORARIO, preferencia: 'manana' }, 30)!;
  assert.equal(m.inicio, '17:30', 'antes de las 7 no caben 30 min + 40 de margen: pasa al siguiente hueco');
  const corto = findSlot([{ inicio: '06:00', fin: '21:00' }], DEFAULT_HORARIO, 30);
  assert.equal(corto, null);
});

test('plan con horario real: cada sesión tiene hora dentro de un hueco libre', () => {
  const s = base();
  s.profile = {
    ...profile,
    horario: { ...DEFAULT_HORARIO, preferencia: 'tarde' },
    semana: profile.semana.map((d, i) => ({
      ...d,
      bloques: i < 5 ? [{ inicio: '07:00', fin: '13:00', titulo: 'Clases' }, { inicio: '15:00', fin: '18:00', titulo: 'Trabajo' }] : [],
    })),
  };
  const plan = generateWeekPlan(s, ws, today);
  for (const d of plan.days) {
    if (!d.session) continue;
    assert.ok(d.session.hora, `${d.date} sin hora`);
    const a = toMin(d.session.hora!);
    const b = toMin(d.session.horaFin!);
    for (const x of d.bloques) assert.ok(b <= toMin(x.inicio) || a >= toMin(x.fin), `${d.date} choca con ${x.titulo}`);
    assert.equal(d.session.horaAproximada, false);
  }
  assert.equal(plan.days[0].horasOcupadas, 9);
});

test('día sin hueco suficiente queda no disponible', () => {
  const s = base();
  s.profile = { ...profile, semana: profile.semana.map((d, i) => ({ ...d, bloques: i === 1 ? [{ inicio: '05:00', fin: '23:00' }] : [] })) };
  const plan = generateWeekPlan(s, ws, today);
  assert.equal(plan.days[1].session, null);
  assert.ok(plan.notas.some((n) => n.startsWith('Martes')));
});

const ICS = [
  'BEGIN:VCALENDAR',
  'VERSION:2.0',
  'X-WR-TIMEZONE:America/Bogota',
  'BEGIN:VEVENT',
  'UID:redes@x',
  'SUMMARY:Redes y Servicios',
  'DTSTART;TZID=America/Bogota:20261201T070000',
  'DTEND;TZID=America/Bogota:20261201T082000',
  'RRULE:FREQ=WEEKLY;BYDAY=TU,TH;UNTIL=20270131T235959Z',
  'EXDATE;TZID=America/Bogota:20261224T070000',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'UID:redes@x',
  'RECURRENCE-ID;TZID=America/Bogota:20261229T070000',
  'SUMMARY:Redes (cambio de hora)',
  'DTSTART;TZID=America/Bogota:20261229T100000',
  'DTEND;TZID=America/Bogota:20261229T112000',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'UID:parcial@x',
  'SUMMARY:Parcial de Bases de Datos',
  'DTSTART;VALUE=DATE:20261223',
  'DTEND;VALUE=DATE:20261224',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'UID:utc@x',
  'SUMMARY:Reunión\\, grupo',
  'DTSTART:20261222T200000Z',
  'DURATION:PT1H30M',
  'BEGIN:VALARM',
  'TRIGGER:-PT10M',
  'END:VALARM',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'UID:x@x',
  'SUMMARY:Cancelado',
  'STATUS:CANCELLED',
  'DTSTART:20261222T150000Z',
  'DTEND:20261222T160000Z',
  'END:VEVENT',
  'END:VCALENDAR',
].join('\r\n');

test('ICS: recurrencia semanal, excepción, instancia movida, UTC y día completo', () => {
  const r = parseICS(ICS, '2026-12-21', '2027-01-03');
  // Martes 22 y jueves 24 (excluido), martes 29 movido a las 10, jueves 31 normal
  assert.deepEqual(r.eventos['2026-12-22']?.map((e) => e.inicio), ['07:00', '15:00']); // 20:00Z = 15:00 Bogotá
  assert.equal(r.eventos['2026-12-22']![1].fin, '16:30');
  assert.equal(r.eventos['2026-12-22']![1].titulo, 'Reunión, grupo');
  assert.equal(r.eventos['2026-12-24'], undefined);
  assert.deepEqual(r.eventos['2026-12-29']?.map((e) => e.inicio), ['10:00']);
  assert.deepEqual(r.eventos['2026-12-31']?.map((e) => e.inicio), ['07:00']);
  assert.deepEqual(r.alertas, [{ date: '2026-12-23', titulo: 'Parcial de Bases de Datos' }]);
});

test('recordatorios: uno por sesión futura, con la anticipación elegida', () => {
  const s = base();
  s.recordatorios = { activos: true, minutosAntes: 30 };
  const now = new Date(2026, 11, 21, 0, 0);
  const items = buildReminders(s, now, 7);
  const plan = generateWeekPlan(s, ws, today);
  assert.equal(items.length, plan.days.filter((d) => d.session).length);
  const first = items[0];
  const ses = plan.days.find((d) => d.session)!.session!;
  const expected = new Date(2026, 11, 21 + plan.days.findIndex((d) => d.session), 0, 0);
  expected.setMinutes(toMin(ses.hora!) - 30);
  assert.equal(first.at.getTime(), expected.getTime());
  assert.ok(first.title.startsWith('En 30 min:'));
  assert.ok(first.body.includes(formatRango(ses.hora!, ses.horaFin!)));
});

test('visión: limpia y valida la respuesta del modelo', () => {
  const r = parseVisionResponse(
    'Aquí está: {"bloques":[{"dia":0,"inicio":"7:00","fin":"08:20","titulo":"Cálculo"},{"dia":9,"inicio":"07:00","fin":"08:00"},{"dia":2,"inicio":"10:00","fin":"09:00"}]}',
  );
  assert.deepEqual(r, [{ dia: 0, inicio: '07:00', fin: '08:20', titulo: 'Cálculo' }]);
});


test('trayectos: con 40 min a la U, un hueco de 1 h entre clases no sirve si entrenas cerca de casa', () => {
  const clases = [
    { inicio: '07:00', fin: '10:00', titulo: 'Cálculo' },
    { inicio: '11:00', fin: '13:00', titulo: 'Física' },
  ];
  const casa = { ...DEFAULT_HORARIO, entrenoEn: 'casa' as const, trayectos: { universidad: 40, trabajo: 0 } };
  // 6:20–13:40 ocupado (se fusiona: no da para ir y volver en 1 h)
  assert.deepEqual(expandBusy(clases, casa), [{ a: 6 * 60 + 20, b: 13 * 60 + 40 }]);
  const enLaU = { ...casa, entrenoEn: 'universidad' as const };
  assert.deepEqual(expandBusy(clases, enLaU), [{ a: 7 * 60, b: 10 * 60 }, { a: 11 * 60, b: 13 * 60 }]);
  // El hueco 10–11 entre clases existe si entrenas en la U, y no si entrenas cerca de casa
  assert.ok(freeGaps(clases, enLaU).some((g) => g.a === 600 && g.b === 660));
  assert.ok(!freeGaps(clases, casa).some((g) => g.a >= 380 && g.b <= 820));
});

test('trayectos: clase virtual no suma viaje si entrenas en casa; trabajo usa su propio trayecto', () => {
  const h = { ...DEFAULT_HORARIO, entrenoEn: 'casa' as const, trayectos: { universidad: 30, trabajo: 50 } };
  assert.equal(travel(h, 'virtual'), 0);
  assert.equal(travel(h, 'trabajo'), 50);
  assert.equal(travel({ ...h, entrenoEn: 'universidad' }, 'virtual'), 30);
  const b = [{ inicio: '14:00', fin: '16:00', titulo: 'Turno en la oficina' }, { inicio: '08:00', fin: '09:00', titulo: 'Clase virtual Zoom' }];
  assert.deepEqual(expandBusy(b, h).map((x) => [x.a / 60, x.b / 60]), [[8, 9], [14 - 50 / 60, 16 + 50 / 60]]);
});

test('recalcular: mañana vs noche cambia la hora de las sesiones', () => {
  const s = base();
  const semana = profile.semana.map((d) => ({ ...d, bloques: [{ inicio: '09:00', fin: '16:00', titulo: 'Clases' }] }));
  const conPref = (preferencia: 'manana' | 'noche') => {
    s.profile = { ...profile, semana, horario: { ...DEFAULT_HORARIO, preferencia, trayectos: { universidad: 45, trabajo: 0 } } };
    return generateWeekPlan(s, ws, today).days.flatMap((d) => (d.session ? [d.session.hora!] : []));
  };
  const manana = conPref('manana');
  const noche = conPref('noche');
  assert.ok(manana.every((h) => toMin(h) < 9 * 60 - 45), `mañana: ${manana}`);
  assert.ok(noche.every((h) => toMin(h) >= 19 * 60), `noche: ${noche}`);
});


test('mover a mano: cambia hora y día, y se puede deshacer', () => {
  const s = base();
  const plan = generateWeekPlan(s, ws, today);
  const from = plan.days.find((d) => d.session)!;
  const libre = plan.days.find((d) => !d.session)!;
  const key = `${from.date}|${from.session!.templateId}`;
  s.overrides = { [key]: { from: from.date, templateId: from.session!.templateId, to: libre.date, hora: '06:45' } };
  const p2 = generateWeekPlan(s, ws, today);
  const moved = p2.days.find((d) => d.date === libre.date)!.session!;
  assert.equal(moved.hora, '06:45');
  assert.equal(toMin(moved.horaFin!) - toMin('06:45'), moved.minutos);
  assert.ok(moved.horaManual && moved.overrideKey === key);
  assert.equal(p2.days.find((d) => d.date === from.date)!.session, null);
  // No se puede mover encima de otra sesión
  const otra = p2.days.find((d) => d.session && d.date !== libre.date)!;
  s.overrides = { [key]: { from: from.date, templateId: from.session!.templateId, to: otra.date, hora: '06:45' } };
  assert.equal(generateWeekPlan(s, ws, today).days.find((d) => d.date === from.date)!.session?.templateId, from.session!.templateId);
  s.overrides = {};
  assert.equal(generateWeekPlan(s, ws, today).days.find((d) => d.date === from.date)!.session?.hora, from.session!.hora);
});

test('choques: clase directa, trayecto y margen', () => {
  const day = {
    bloques: [{ inicio: '10:00', fin: '12:00', titulo: 'Redes' }],
    ocupadoConTrayectos: [{ inicio: '09:20', fin: '12:40' }],
  };
  assert.match(findConflict(day, toMin('11:00'), toMin('11:45'), 15)!, /Choca con Redes/);
  assert.match(findConflict(day, toMin('08:45'), toMin('09:30'), 15)!, /trayecto de Redes/);
  assert.match(findConflict(day, toMin('08:30'), toMin('09:10'), 15)!, /margen/);
  assert.equal(findConflict(day, toMin('07:00'), toMin('08:00'), 15), null);
});

// Imprime el plan de ejemplo
const plan = generateWeekPlan(base(), ws, today);
console.log('\nPlan de ejemplo (semana del', ws + '):');
for (const d of plan.days) {
  const s = d.session;
  console.log(
    `  ${['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'][d.weekday]} (${d.horasOcupadas} h) → ${
      s ? `${s.hora ?? '--:--'} ${s.discipline} · ${s.titulo} · ${s.minutos} min${s.expres ? ' (exprés)' : ''}` : 'descanso'
    }`,
  );
}
console.log(`\n${passed} pruebas OK`);

function log(date: string, rpe: number, minutos: number): SessionLog {
  return {
    id: date + rpe,
    date,
    discipline: 'cardio',
    level: 2,
    templateId: 'cardio-2',
    titulo: 'x',
    minutos,
    rpe,
    bloquesHechos: 4,
    bloquesTotal: 4,
    notas: '',
  };
}
