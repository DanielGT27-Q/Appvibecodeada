import { Pressable, Text, View } from 'react-native';
import { DISCIPLINE_INFO } from '../lib/catalog';
import { DIAS } from '../lib/dates';
import type { Discipline, Experience, Occupation, Profile } from '../lib/types';
import { DISCIPLINES } from '../lib/types';
import { C, Card, Chip, Field, Label, P, Row, Stepper } from './ui';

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
              ['estudiante', '🎓 Estudio'],
              ['trabajo', '💼 Trabajo'],
              ['ambos', '🎓💼 Ambos'],
            ] as [Occupation, string][]
          ).map(([v, l]) => (
            <Chip key={v} label={l} selected={draft.ocupacion === v} onPress={() => set({ ...draft, ocupacion: v })} />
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
        <P muted style={{ fontSize: 13 }}>
          Lo usamos para calcular tus velocidades en la trotadora.
        </P>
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
              label={`${DISCIPLINE_INFO[d].emoji} ${DISCIPLINE_INFO[d].nombre}`}
              selected={draft.objetivos.includes(d)}
              color={DISCIPLINE_INFO[d].color}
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
              color={DISCIPLINE_INFO[d].color}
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
    <View style={{ gap: 10 }}>
      <P muted>
        Marca los días en que puedes entrenar y cuántas horas tienes ocupadas con clases, estudio o trabajo. Las sesiones más
        exigentes irán a los días más livianos.
      </P>
      {draft.semana.map((d, i) => (
        <Card key={DIAS[i]} style={{ paddingVertical: 12, opacity: d.disponible ? 1 : 0.6 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Pressable onPress={() => update(i, { disponible: !d.disponible })}>
              <Row>
                <View
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 6,
                    borderWidth: 2,
                    borderColor: d.disponible ? C.ok : C.border,
                    backgroundColor: d.disponible ? C.ok : 'transparent',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {d.disponible ? <Text style={{ color: C.bg, fontWeight: '900', fontSize: 13 }}>✓</Text> : null}
                </View>
                <Text style={{ color: C.text, fontWeight: '700', fontSize: 15, width: 90 }}>{DIAS[i]}</Text>
              </Row>
            </Pressable>
            <Stepper value={d.horasOcupadas} min={0} max={16} suffix=" h" onChange={(h) => update(i, { horasOcupadas: h })} />
          </Row>
        </Card>
      ))}
    </View>
  );
}
