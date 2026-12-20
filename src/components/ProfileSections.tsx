import { Briefcase, Check, GraduationCap } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';
import { DISCIPLINE_INFO } from '../lib/catalog';
import { DIAS } from '../lib/dates';
import type { Discipline, Experience, Occupation, Profile } from '../lib/types';
import { DISCIPLINES } from '../lib/types';
import { DCOLOR } from '../theme';
import { DisciplineIcon } from './icons';
import { C, Chip, Field, Label, Row, Small, Stepper } from './ui';

export type Draft = Omit<Profile, 'creadoEn'>;
type Props = { draft: Draft; set: (d: Draft) => void };

export const DEFAULT_DRAFT: Draft = {
  nombre: '',
  ocupacion: 'estudiante',
  experiencia: 'principiante',
  tiempo5k: null,
  objetivos: ['cardio', 'fuerza'],
  principal: 'fuerza',
  sesionesSemana: 4,
  minutosMax: 60,
  semana: [
    { disponible: true, horasOcupadas: 8 },
    { disponible: true, horasOcupadas: 8 },
    { disponible: true, horasOcupadas: 8 },
    { disponible: true, horasOcupadas: 8 },
    { disponible: true, horasOcupadas: 8 },
    { disponible: true, horasOcupadas: 3 },
    { disponible: false, horasOcupadas: 0 },
  ],
};

export function BasicSection({ draft, set }: Props) {
  return (
    <View style={{ gap: 16 }}>
      <Field label="¿Cómo te llamas?" value={draft.nombre} onChangeText={(nombre) => set({ ...draft, nombre })} placeholder="Tu nombre" />
      <View style={{ gap: 8 }}>
        <Label>¿A qué te dedicas?</Label>
        <Row wrap>
          {(
            [
              ['estudiante', 'Estudio'],
              ['trabajo', 'Trabajo'],
              ['ambos', 'Ambos'],
            ] as [Occupation, string][]
          ).map(([v, l]) => (
            <Chip
              key={v}
              label={l}
              icon={
                v === 'trabajo' ? (
                  <Briefcase size={14} color={draft.ocupacion === v ? C.text : C.muted} />
                ) : (
                  <GraduationCap size={14} color={draft.ocupacion === v ? C.text : C.muted} />
                )
              }
              selected={draft.ocupacion === v}
              onPress={() => set({ ...draft, ocupacion: v })}
            />
          ))}
        </Row>
      </View>
      <View style={{ gap: 8 }}>
        <Label>Experiencia entrenando</Label>
        <Row wrap>
          {(
            [
              ['principiante', 'Menos de 6 meses'],
              ['intermedio', '6 meses – 2 años'],
              ['avanzado', 'Más de 2 años'],
            ] as [Experience, string][]
          ).map(([v, l]) => (
            <Chip key={v} label={l} selected={draft.experiencia === v} onPress={() => set({ ...draft, experiencia: v })} />
          ))}
        </Row>
      </View>
      <View style={{ gap: 8 }}>
        <Field
          label="Tiempo en 5 km (minutos, opcional)"
          value={draft.tiempo5k == null ? '' : String(draft.tiempo5k)}
          onChangeText={(t) => {
            const n = Number(t.replace(',', '.'));
            set({ ...draft, tiempo5k: t.trim() === '' || !Number.isFinite(n) || n <= 0 ? null : n });
          }}
          placeholder="Ej: 27"
          keyboardType="numeric"
        />
        <Small>Lo usamos para calcular tus velocidades en la trotadora.</Small>
      </View>
    </View>
  );
}

export function GoalsSection({ draft, set }: Props) {
  const toggle = (d: Discipline) => {
    const has = draft.objetivos.includes(d);
    const objetivos = has ? draft.objetivos.filter((x) => x !== d) : [...draft.objetivos, d];
    if (objetivos.length === 0) return;
    set({ ...draft, objetivos, principal: objetivos.includes(draft.principal) ? draft.principal : objetivos[0] });
  };
  return (
    <View style={{ gap: 16 }}>
      <View style={{ gap: 8 }}>
        <Label>¿Qué quieres entrenar?</Label>
        <Row wrap>
          {DISCIPLINES.map((d) => (
            <Chip
              key={d}
              label={DISCIPLINE_INFO[d].nombre}
              icon={<DisciplineIcon d={d} size={14} color={draft.objetivos.includes(d) ? DCOLOR[d] : C.muted} />}
              selected={draft.objetivos.includes(d)}
              color={DCOLOR[d]}
              onPress={() => toggle(d)}
            />
          ))}
        </Row>
      </View>
      <View style={{ gap: 8 }}>
        <Label>Objetivo principal</Label>
        <Row wrap>
          {draft.objetivos.map((d) => (
            <Chip
              key={d}
              label={DISCIPLINE_INFO[d].nombre}
              selected={draft.principal === d}
              color={DCOLOR[d]}
              onPress={() => set({ ...draft, principal: d })}
            />
          ))}
        </Row>
      </View>
      <Row style={{ justifyContent: 'space-between' }}>
        <Label>Sesiones por semana</Label>
        <Stepper value={draft.sesionesSemana} min={1} max={7} onChange={(sesionesSemana) => set({ ...draft, sesionesSemana })} />
      </Row>
      <Row style={{ justifyContent: 'space-between' }}>
        <Label>Minutos máx. por sesión</Label>
        <Stepper value={draft.minutosMax} min={20} max={120} step={5} suffix=" min" onChange={(minutosMax) => set({ ...draft, minutosMax })} />
      </Row>
    </View>
  );
}

export function WeekSection({ draft, set }: Props) {
  const update = (i: number, patch: Partial<Draft['semana'][number]>) =>
    set({ ...draft, semana: draft.semana.map((d, j) => (j === i ? { ...d, ...patch } : d)) });
  return (
    <View style={{ gap: 12 }}>
      <Small>
        Marca los días en que puedes entrenar y cuántas horas tienes ocupadas con clases, estudio o trabajo. Las sesiones más
        exigentes irán a los días más livianos. Para que programemos la hora exacta, importa tu Google Calendar o una captura de
        tu horario en Horario.
      </Small>
      <View style={{ borderRadius: 16, borderWidth: 1, borderColor: C.border, overflow: 'hidden' }}>
        {draft.semana.map((d, i) => (
          <View
            key={DIAS[i]}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingVertical: 10,
              paddingHorizontal: 14,
              backgroundColor: C.surface2,
              borderTopWidth: i ? 1 : 0,
              borderTopColor: C.border,
            }}
          >
            <Pressable onPress={() => update(i, { disponible: !d.disponible })}>
              <Row gap={12}>
                <View
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 7,
                    borderWidth: 1.5,
                    borderColor: d.disponible ? C.text : C.faint,
                    backgroundColor: d.disponible ? C.text : 'transparent',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {d.disponible ? <Check size={14} color={C.bg} strokeWidth={3} /> : null}
                </View>
                <Text style={{ color: d.disponible ? C.text : C.faint, fontWeight: '500', fontSize: 15, width: 92 }}>{DIAS[i]}</Text>
              </Row>
            </Pressable>
            {d.bloques !== undefined ? (
              <Small style={{ paddingVertical: 9 }}>{d.horasOcupadas} h · desde tu horario</Small>
            ) : (
              <Stepper value={d.horasOcupadas} min={0} max={16} suffix=" h" onChange={(h) => update(i, { horasOcupadas: h })} />
            )}
          </View>
        ))}
      </View>
    </View>
  );
}
