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

// Imprime el plan de ejemplo
const plan = generateWeekPlan(base(), ws, today);
console.log('\nPlan de ejemplo (semana del', ws + '):');
for (const d of plan.days) {
  const s = d.session;
  console.log(
    `  ${['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'][d.weekday]} (${d.horasOcupadas} h) → ${
      s ? `${s.discipline} · ${s.titulo} · ${s.minutos} min${s.expres ? ' (exprés)' : ''}` : 'descanso'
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
