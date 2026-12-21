import type { ReactNode } from 'react';
import { router } from 'expo-router';
import { BookOpen, CalendarClock, ChevronLeft, ChevronRight, Hourglass, Info } from 'lucide-react-native';
import { useMemo, useRef, useState } from 'react';
import { Text, View, type ScrollViewInstance } from 'react-native';
import { FadeIn } from '../../components/anim';
import { Header } from '../../components/Header';
import { DisciplineIcon } from '../../components/icons';
import { Button, Card, Chip, IconButton, Row, Screen, Small, Toggle, useWide } from '../../components/ui';
import { WeekCalendar } from '../../components/WeekCalendar';
import { DISCIPLINE_INFO } from '../../lib/catalog';
import { addDays, DIAS, formatShort, startOfWeek, todayISO, weekdayOf } from '../../lib/dates';
import { DEFAULT_HORARIO, MOMENTOS } from '../../lib/time';
import { adaptForToday, generateWeekPlan } from '../../lib/engine';
import { useStore } from '../../lib/store';
import type { Discipline } from '../../lib/types';
import { C, DCOLOR } from '../../theme';

export default function Semana() {
  const { state, setWeekFlags, saveProfile, moveSession, resetSession } = useStore();
  const horario = { ...DEFAULT_HORARIO, ...state.profile?.horario };
  const wide = useWide();
  const today = todayISO();
  const scrollRef = useRef<ScrollViewInstance | null>(null);
  const calY = useRef(0);
  const [offset, setOffset] = useState(0);
  const ws = addDays(startOfWeek(today), offset * 7);
  const plan = useMemo(() => generateWeekPlan(state, ws, today), [state, ws, today]);
  const flags = state.weekFlags[ws] ?? { examenes: false, pesada: false };
  const doneDates = useMemo(() => new Set(state.logs.map((l) => l.date)), [state.logs]);

  const days = useMemo(
    () =>
      plan.days.map((d) => ({
        ...d,
        session: d.session && state.profile ? adaptForToday(d.session, state.checkins[d.date], state.profile) : null,
        hecha: doneDates.has(d.date),
      })),
    [plan, state.profile, state.checkins, doneDates],
  );
  const sessions = days.flatMap((d) => (d.session ? [d.session] : []));
  const total = sessions.reduce((s, x) => s + x.minutos, 0);
  const byDiscipline = sessions.reduce<Partial<Record<Discipline, number>>>((m, s) => ({ ...m, [s.discipline]: (m[s.discipline] ?? 0) + 1 }), {});
  const alertas = (state.calendario?.alertas ?? []).filter((a) => a.date >= ws && a.date <= addDays(ws, 6));
  const label = offset === 0 ? 'Esta semana' : offset === 1 ? 'Próxima semana' : offset === -1 ? 'Semana pasada' : offset > 0 ? `En ${offset} semanas` : `Hace ${-offset} semanas`;

  const nav = (
    <Row gap={10}>
      <IconButton onPress={() => setOffset(offset - 1)} disabled={offset <= -4}>
        <ChevronLeft size={18} color={C.text} />
      </IconButton>
      <View style={{ alignItems: 'center', minWidth: 130 }}>
        <Text style={{ color: C.text, fontWeight: '600', fontSize: 15 }}>
          {formatShort(ws)} – {formatShort(addDays(ws, 6))}
        </Text>
        <Small style={{ fontSize: 12 }}>{label}</Small>
      </View>
      <IconButton onPress={() => setOffset(offset + 1)} disabled={offset >= 4}>
        <ChevronRight size={18} color={C.text} />
      </IconButton>
      <Button title="Horario" variant="secondary" icon={<CalendarClock size={15} color={C.text} />} onPress={() => router.push('/horario')} />
    </Row>
  );

  return (
    <Screen maxWidth={1280} scrollRef={scrollRef}>
      <Header title="Semana" status={`${sessions.length} sesiones · ${total} min planificados`} right={wide ? nav : undefined} />
      {!wide ? <View style={{ alignItems: 'center' }}>{nav}</View> : null}

      <FadeIn delay={60}>
        <View style={{ flexDirection: wide ? 'row' : 'column', gap: 12 }}>
          <Card style={{ flex: wide ? 1.3 : undefined, gap: 14 }}>
            <FlagRow
              icon={<BookOpen size={16} color={C.warn} />}
              title="Semana de exámenes o entregas"
              hint="Menos sesiones, −30% de volumen, sin Modo Diablo"
              value={flags.examenes}
              onChange={(v) => setWeekFlags(ws, { examenes: v, pesada: v ? false : flags.pesada })}
            />
            <View style={{ height: 1, backgroundColor: C.border }} />
            <FlagRow
              icon={<Hourglass size={16} color={C.warn} />}
              title="Semana pesada"
              hint="Una sesión menos y −15% de volumen"
              value={flags.pesada}
              disabled={flags.examenes}
              onChange={(v) => setWeekFlags(ws, { ...flags, pesada: v })}
            />
          </Card>
          <Card style={{ flex: wide ? 1 : undefined, justifyContent: 'center' }}>
            <View style={{ gap: 8 }}>
              <Small style={{ fontSize: 12 }}>Prefiero entrenar en la</Small>
              <Row wrap gap={6}>
                {MOMENTOS.filter((m) => m.id !== 'cualquiera').map((m) => (
                  <Chip
                    key={m.id}
                    label={m.nombre}
                    selected={horario.preferencia === m.id}
                    onPress={() => state.profile && saveProfile({ ...state.profile, horario: { ...horario, preferencia: m.id } })}
                  />
                ))}
              </Row>
            </View>
            <View style={{ height: 1, backgroundColor: C.border }} />
            <Row wrap gap={18}>
              {(Object.keys(byDiscipline) as Discipline[]).map((d) => (
                <Row key={d} gap={8}>
                  <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: DCOLOR[d] + '1F', alignItems: 'center', justifyContent: 'center' }}>
                    <DisciplineIcon d={d} size={14} />
                  </View>
                  <View>
                    <Text style={{ color: C.text, fontWeight: '700', fontSize: 16 }}>{byDiscipline[d]}</Text>
                    <Small style={{ fontSize: 11 }}>{DISCIPLINE_INFO[d].nombre}</Small>
                  </View>
                </Row>
              ))}
              {sessions.length === 0 ? <Small>Sin sesiones esta semana.</Small> : null}
            </Row>
          </Card>
        </View>
      </FadeIn>

      {alertas.length && !flags.examenes ? (
        <FadeIn delay={80}>
          <Card style={{ borderColor: C.warn + '55' }}>
            <Row gap={12} style={{ alignItems: 'flex-start' }}>
              <BookOpen size={18} color={C.warn} style={{ marginTop: 2 }} />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={{ color: C.text, fontSize: 15, fontWeight: '600' }}>Encontramos evaluaciones en tu calendario</Text>
                <Small>{alertas.map((a) => `${a.titulo} (${DIAS[weekdayOf(a.date)].toLowerCase()})`).join(' · ')}</Small>
              </View>
            </Row>
            <Button title="Marcar como semana de exámenes" variant="secondary" onPress={() => setWeekFlags(ws, { examenes: true, pesada: false })} />
          </Card>
        </FadeIn>
      ) : null}

      {plan.notas.length ? (
        <FadeIn delay={100}>
          <View style={{ gap: 6, paddingHorizontal: 4 }}>
            {plan.notas.map((n) => (
              <Row key={n} style={{ alignItems: 'flex-start' }}>
                <Info size={14} color={C.warn} style={{ marginTop: 2 }} />
                <Small color={C.warn} style={{ flex: 1 }}>
                  {n}
                </Small>
              </Row>
            ))}
          </View>
        </FadeIn>
      ) : null}

      <View key={ws} onLayout={(e) => (calY.current = e.nativeEvent.layout.y)}>
        <WeekCalendar
          days={days}
          today={today}
          horario={horario}
          onMove={moveSession}
          onReset={resetSession}
          onPanelOpen={(y) => scrollRef.current?.scrollTo({ y: Math.max(0, 36 + calY.current + y - 220), animated: true })}
        />
      </View>
    </Screen>
  );
}

function FlagRow({
  icon,
  title,
  hint,
  value,
  onChange,
  disabled,
}: {
  icon: ReactNode;
  title: string;
  hint: string;
  value: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <Row style={{ justifyContent: 'space-between' }} gap={12}>
      <Row style={{ flex: 1 }} gap={12}>
        {icon}
        <View style={{ flex: 1 }}>
          <Text style={{ color: C.text, fontSize: 15, fontWeight: '500' }}>{title}</Text>
          <Small style={{ fontSize: 12 }}>{hint}</Small>
        </View>
      </Row>
      <Toggle value={value} onChange={onChange} disabled={disabled} color={C.warn} />
    </Row>
  );
}
