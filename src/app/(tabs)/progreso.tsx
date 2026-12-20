import { useMemo } from 'react';
import { Text, View } from 'react-native';
import { FadeIn, useAnimatedNumber } from '../../components/anim';
import { Header } from '../../components/Header';
import { DisciplineIcon } from '../../components/icons';
import { Ring } from '../../components/Ring';
import { Card, Columns, Label, P, Pill, Row, Screen, Small, useWide } from '../../components/ui';
import { DISCIPLINE_INFO, LEVEL_NAMES } from '../../lib/catalog';
import { formatShort, todayISO } from '../../lib/dates';
import { computeACWR, levelProgress, sessionLoad, weeklyLoads } from '../../lib/engine';
import { useStore } from '../../lib/store';
import { DISCIPLINES } from '../../lib/types';
import { C, DCOLOR } from '../../theme';

const ZONA_COLOR = { 'sin datos': C.muted, baja: C.info, óptima: C.ok, precaución: C.warn, riesgo: C.danger };
const ZONA_TEXTO = {
  'sin datos': 'Se necesitan al menos 2 semanas de registros para calcularla.',
  baja: 'Estás entrenando menos que tu promedio. Buen momento para retomar.',
  óptima: 'Carga equilibrada: progresas con bajo riesgo de lesión.',
  precaución: 'La carga sube rápido. El plan ya la recorta un poco.',
  riesgo: 'Pico de carga. El plan programa una descarga automática.',
};

export default function Progreso() {
  const { state } = useStore();
  const wide = useWide();
  const today = todayISO();
  const acwr = useMemo(() => computeACWR(state.logs, today), [state.logs, today]);
  const weeks = useMemo(() => weeklyLoads(state.logs, today, 8), [state.logs, today]);
  const maxWeek = Math.max(1, ...weeks.map((w) => w.carga));
  const recent = [...state.logs].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 12);
  const totalMin = state.logs.reduce((s, l) => s + l.minutos, 0);

  return (
    <Screen>
      <Header title="Progreso" status={`${state.logs.length} sesiones · ${(totalMin / 60).toFixed(1)} h entrenadas`} />

      <FadeIn delay={40}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {DISCIPLINES.map((d, i) => (
            <Card key={d} style={{ flexGrow: 1, flexBasis: wide ? 0 : '45%', alignItems: 'center', gap: 10 }}>
              <Ring progress={levelProgress(state, d)} color={DCOLOR[d]} size={72} delay={i * 120}>
                <DisciplineIcon d={d} size={22} color={C.text} />
              </Ring>
              <View style={{ alignItems: 'center', gap: 2 }}>
                <Text style={{ color: DCOLOR[d], fontWeight: '600' }}>{DISCIPLINE_INFO[d].nombre}</Text>
                <Small>
                  Nivel {state.levels[d] + 1}/4 · {LEVEL_NAMES[state.levels[d]]}
                </Small>
              </View>
            </Card>
          ))}
        </View>
      </FadeIn>

      <Columns
        left={
          <FadeIn delay={100}>
            <Card>
              <Row style={{ justifyContent: 'space-between' }}>
                <Label>Carga semanal (RPE × minutos)</Label>
                <Small>8 semanas</Small>
              </Row>
              <Row style={{ alignItems: 'flex-end', height: 170, gap: 10 }}>
                {weeks.map((w, i) => (
                  <WeekBar key={w.weekStart} label={formatShort(w.weekStart)} value={w.carga} ratio={w.carga / maxWeek} delay={i * 60} current={i === weeks.length - 1} />
                ))}
              </Row>
            </Card>
          </FadeIn>
        }
        right={
          <FadeIn delay={140}>
            <Card>
              <Label>Carga aguda / crónica (ACWR)</Label>
              <Row style={{ justifyContent: 'space-between' }}>
                <Text style={{ color: C.text, fontSize: 40, fontWeight: '700', letterSpacing: -1 }}>
                  {acwr.ratio == null ? '—' : acwr.ratio.toFixed(2)}
                </Text>
                <Pill text={acwr.zona} color={ZONA_COLOR[acwr.zona]} />
              </Row>
              <AcwrScale ratio={acwr.ratio} />
              <Small>{ZONA_TEXTO[acwr.zona]}</Small>
              <Small style={{ fontSize: 12, color: C.faint }}>
                Últimos 7 días: {Math.round(acwr.aguda)} · promedio semanal (28 días): {Math.round(acwr.cronica)} · zona ideal 0,8–1,3
              </Small>
            </Card>
          </FadeIn>
        }
      />

      <FadeIn delay={180}>
        <Card>
          <Label>Historial</Label>
          {recent.length === 0 ? <Small>Aún no has registrado sesiones.</Small> : null}
          {recent.map((l, i) => (
            <View key={l.id} style={{ gap: 0 }}>
              {i > 0 ? <View style={{ height: 1, backgroundColor: C.border, marginBottom: 12 }} /> : null}
              <Row gap={12}>
                <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: DCOLOR[l.discipline] + '1F', alignItems: 'center', justifyContent: 'center' }}>
                  <DisciplineIcon d={l.discipline} size={15} />
                </View>
                <View style={{ flex: 1 }}>
                  <P style={{ fontWeight: '500' }}>{l.titulo}</P>
                  <Small style={{ fontSize: 12 }}>
                    {l.minutos} min · RPE {l.rpe} · {l.bloquesHechos}/{l.bloquesTotal} bloques
                  </Small>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Small>{formatShort(l.date)}</Small>
                  <Small style={{ fontSize: 12, color: C.faint }}>carga {sessionLoad(l)}</Small>
                </View>
              </Row>
            </View>
          ))}
        </Card>
      </FadeIn>
    </Screen>
  );
}

function WeekBar({ label, value, ratio, delay, current }: { label: string; value: number; ratio: number; delay: number; current: boolean }) {
  const h = useAnimatedNumber(ratio, 900, delay);
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 6 }}>
      <Small style={{ fontSize: 10 }}>{value ? Math.round(value) : ''}</Small>
      <View
        style={{
          width: '100%',
          maxWidth: 44,
          height: Math.max(4, h * 120),
          backgroundColor: value ? (current ? C.text : C.surface3) : C.surface2,
          borderRadius: 8,
        }}
      />
      <Small style={{ fontSize: 10 }}>{label}</Small>
    </View>
  );
}

function AcwrScale({ ratio }: { ratio: number | null }) {
  const pos = useAnimatedNumber(ratio == null ? 0 : Math.min(2, ratio) / 2, 1000, 200);
  const seg = [
    { w: 0.4, c: C.info },
    { w: 0.25, c: C.ok },
    { w: 0.1, c: C.warn },
    { w: 0.25, c: C.danger },
  ];
  return (
    <View style={{ height: 14, justifyContent: 'center' }}>
      <Row gap={3}>
        {seg.map((s, i) => (
          <View key={i} style={{ flex: s.w, height: 4, borderRadius: 2, backgroundColor: s.c, opacity: 0.6 }} />
        ))}
      </Row>
      {ratio != null ? (
        <View
          style={{
            position: 'absolute',
            left: `${pos * 100}%`,
            marginLeft: -6,
            width: 12,
            height: 12,
            borderRadius: 6,
            backgroundColor: C.text,
            borderWidth: 2,
            borderColor: C.bg,
          }}
        />
      ) : null}
    </View>
  );
}
