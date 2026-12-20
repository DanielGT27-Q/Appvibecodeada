import { useMemo } from 'react';
import { Text, View } from 'react-native';
import { Badge, Bar, C, Card, H1, H2, Label, P, Row, Screen } from '../../components/ui';
import { DISCIPLINE_INFO, LEVEL_EMOJI, LEVEL_NAMES } from '../../lib/catalog';
import { formatShort, todayISO } from '../../lib/dates';
import { computeACWR, sessionLoad, weeklyLoads } from '../../lib/engine';
import { useStore } from '../../lib/store';
import { DISCIPLINES } from '../../lib/types';

const ZONA_COLOR = { 'sin datos': C.muted, baja: '#4DA3FF', óptima: C.ok, precaución: C.warn, riesgo: C.danger };
const ZONA_TEXTO = {
  'sin datos': 'Necesitamos al menos 2 semanas de registros para calcularla.',
  baja: 'Estás entrenando menos que tu promedio. Buen momento para retomar.',
  óptima: 'Carga equilibrada: progresas con bajo riesgo de lesión.',
  precaución: 'La carga está subiendo rápido. El plan ya la recorta un poco.',
  riesgo: 'Pico de carga. El plan programa una descarga automática.',
};

export default function Progreso() {
  const { state } = useStore();
  const today = todayISO();
  const acwr = useMemo(() => computeACWR(state.logs, today), [state.logs, today]);
  const weeks = useMemo(() => weeklyLoads(state.logs, today, 6), [state.logs, today]);
  const maxWeek = Math.max(1, ...weeks.map((w) => w.carga));
  const recent = [...state.logs].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 15);
  const totalMin = state.logs.reduce((s, l) => s + l.minutos, 0);

  return (
    <Screen>
      <H1>Progreso</H1>

      <Row>
        <Card style={{ flex: 1 }}>
          <Label>Sesiones</Label>
          <H1>{state.logs.length}</H1>
        </Card>
        <Card style={{ flex: 1 }}>
          <Label>Horas</Label>
          <H1>{(totalMin / 60).toFixed(1)}</H1>
        </Card>
      </Row>

      <Card accent={ZONA_COLOR[acwr.zona]}>
        <Label>Relación carga aguda / crónica (ACWR)</Label>
        <Row style={{ justifyContent: 'space-between' }}>
          <H1>{acwr.ratio == null ? '—' : acwr.ratio.toFixed(2)}</H1>
          <Badge text={acwr.zona.toUpperCase()} color={ZONA_COLOR[acwr.zona]} />
        </Row>
        <P muted>{ZONA_TEXTO[acwr.zona]}</P>
        <P muted style={{ fontSize: 12 }}>
          Carga = RPE × minutos. Últimos 7 días: {Math.round(acwr.aguda)} · promedio semanal (28 días): {Math.round(acwr.cronica)}. Zona
          ideal 0,8–1,3.
        </P>
      </Card>

      <Card>
        <Label>Carga semanal</Label>
        <Row style={{ alignItems: 'flex-end', height: 120, gap: 10 }}>
          {weeks.map((w) => (
            <View key={w.weekStart} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
              <Text style={{ color: C.muted, fontSize: 10 }}>{w.carga ? Math.round(w.carga) : ''}</Text>
              <View
                style={{
                  width: '100%',
                  height: Math.max(4, (w.carga / maxWeek) * 90),
                  backgroundColor: w.carga ? C.accent : C.cardAlt,
                  borderRadius: 6,
                }}
              />
              <Text style={{ color: C.muted, fontSize: 10 }}>{formatShort(w.weekStart)}</Text>
            </View>
          ))}
        </Row>
      </Card>

      <Card>
        <Label>Niveles</Label>
        {DISCIPLINES.map((d) => (
          <View key={d} style={{ gap: 4 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <P>
                {DISCIPLINE_INFO[d].emoji} {DISCIPLINE_INFO[d].nombre}
              </P>
              <P style={{ color: C.levels[state.levels[d]], fontWeight: '700' }}>
                {LEVEL_EMOJI[state.levels[d]]} {LEVEL_NAMES[state.levels[d]]}
              </P>
            </Row>
            <Bar value={(state.levels[d] + 1) / 4} color={DISCIPLINE_INFO[d].color} />
          </View>
        ))}
      </Card>

      <H2>Historial</H2>
      {recent.length === 0 ? <P muted>Aún no has registrado sesiones. ¡La primera es la más importante!</P> : null}
      {recent.map((l) => (
        <Card key={l.id} accent={DISCIPLINE_INFO[l.discipline].color} style={{ paddingVertical: 12 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <P style={{ fontWeight: '700', flex: 1 }}>{l.titulo}</P>
            <P muted style={{ fontSize: 13 }}>
              {formatShort(l.date)}
            </P>
          </Row>
          <P muted style={{ fontSize: 13 }}>
            {l.minutos} min · RPE {l.rpe} · carga {sessionLoad(l)} · {l.bloquesHechos}/{l.bloquesTotal} bloques
          </P>
        </Card>
      ))}
    </Screen>
  );
}
