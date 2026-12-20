import { router } from 'expo-router';
import { CalendarClock, ChevronDown, Clock, Moon, Play, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { DISCIPLINE_INFO, LEVEL_NAMES } from '../lib/catalog';
import { DIAS, DIAS_CORTOS, fromISO } from '../lib/dates';
import { formatHora, formatRango, mergeBusy, toMin } from '../lib/time';
import type { Busy, DayPlan, Horario, PlannedSession } from '../lib/types';
import { C, DCOLOR, R } from '../theme';
import { Collapsible, FadeIn, PressableScale, Rotate } from './anim';
import { DisciplineIcon } from './icons';
import { RoutineDetail } from './RoutineDetail';
import { Button, IconButton, LevelBars, Pill, Row, Small, useWide } from './ui';

export type CalendarDay = DayPlan & { session: PlannedSession | null; hecha: boolean };

const HOUR = 42;

/** Rango de horas visible: la ventana de entrenamiento ampliada a los bloques del día. */
function visibleRange(days: CalendarDay[], h: Horario): { lo: number; hi: number } {
  let lo = toMin(h.ventanaInicio);
  let hi = toMin(h.ventanaFin);
  for (const d of days) {
    for (const b of d.bloques) {
      lo = Math.min(lo, toMin(b.inicio));
      hi = Math.max(hi, toMin(b.fin));
    }
    if (d.session?.hora) {
      lo = Math.min(lo, toMin(d.session.hora));
      hi = Math.max(hi, toMin(d.session.horaFin!));
    }
  }
  return { lo: Math.max(0, Math.floor(lo / 60) * 60), hi: Math.min(24 * 60, Math.ceil(hi / 60) * 60) };
}

/** Calendario semanal: cuadrícula con eje de horas en escritorio, agenda en móvil. */
export function WeekCalendar({
  days,
  today,
  horario,
  onPanelOpen,
}: {
  days: CalendarDay[];
  today: string;
  horario: Horario;
  onPanelOpen?: (y: number) => void;
}) {
  const wide = useWide();
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => setOpen(null), [days[0]?.date]);
  const toggle = (d: string) => setOpen((o) => (o === d ? null : d));
  const range = visibleRange(days, horario);
  return wide ? (
    <TimeGrid days={days} today={today} open={open} toggle={toggle} range={range} onPanelOpen={onPanelOpen} />
  ) : (
    <Agenda days={days} today={today} open={open} toggle={toggle} range={range} />
  );
}

// ─────────────────────────── Escritorio ───────────────────────────

function TimeGrid({
  days,
  today,
  open,
  toggle,
  range,
  onPanelOpen,
}: {
  days: CalendarDay[];
  today: string;
  open: string | null;
  toggle: (d: string) => void;
  range: { lo: number; hi: number };
  onPanelOpen?: (y: number) => void;
}) {
  const selected = days.find((d) => d.date === open && d.session) ?? null;
  const [shown, setShown] = useState<CalendarDay | null>(selected);
  const [panelY, setPanelY] = useState(0);
  useEffect(() => {
    if (selected) {
      setShown(selected);
      const t = setTimeout(() => onPanelOpen?.(panelY), 60);
      return () => clearTimeout(t);
    }
  }, [selected?.date]); // eslint-disable-line react-hooks/exhaustive-deps

  const { lo, hi } = range;
  const height = ((hi - lo) / 60) * HOUR;
  const hours = Array.from({ length: (hi - lo) / 60 + 1 }, (_, i) => lo + i * 60);
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();

  return (
    <View style={{ gap: 16 }}>
      <View style={{ backgroundColor: C.surface, borderRadius: R.lg, borderWidth: 1, borderColor: C.border, padding: 16, paddingLeft: 8 }}>
        {/* Encabezados */}
        <View style={{ flexDirection: 'row', marginBottom: 12 }}>
          <View style={{ width: 52 }} />
          {days.map((d) => (
            <View key={d.date} style={{ flex: 1, paddingHorizontal: 4 }}>
              <DayHeader day={d} today={today} />
            </View>
          ))}
        </View>

        {/* Cuadrícula */}
        <View style={{ flexDirection: 'row' }}>
          <View style={{ width: 52, height }}>
            {hours.map((m) => (
              <Text
                key={m}
                style={{ position: 'absolute', top: ((m - lo) / 60) * HOUR - 7, right: 8, color: C.faint, fontSize: 11, fontVariant: ['tabular-nums'] }}
              >
                {formatHora(`${String(m / 60).padStart(2, '0')}:00`).replace(':00', '')}
              </Text>
            ))}
          </View>
          {days.map((d, i) => {
            const isToday = d.date === today;
            return (
              <View
                key={d.date}
                style={{
                  flex: 1,
                  height,
                  borderLeftWidth: 1,
                  borderLeftColor: C.border,
                  backgroundColor: isToday ? 'rgba(255,255,255,0.025)' : 'transparent',
                }}
              >
                {hours.map((m) => (
                  <View key={m} style={{ position: 'absolute', left: 0, right: 0, top: ((m - lo) / 60) * HOUR, height: 1, backgroundColor: C.border }} />
                ))}
                {!d.disponible && !d.session ? (
                  <View style={{ position: 'absolute', top: 6, left: 0, right: 0, alignItems: 'center' }}>
                    <Small style={{ fontSize: 11, color: C.faint }}>No disponible</Small>
                  </View>
                ) : null}
                {d.ocupadoConTrayectos.map((t, j) => (
                  <View
                    key={`t${j}`}
                    style={{
                      position: 'absolute',
                      top: ((toMin(t.inicio) - lo) / 60) * HOUR + 1,
                      left: 6,
                      right: 6,
                      height: Math.max(2, ((toMin(t.fin) - toMin(t.inicio)) / 60) * HOUR - 2),
                      borderRadius: 6,
                      borderWidth: 1,
                      borderStyle: 'dashed',
                      borderColor: 'rgba(255,255,255,0.10)',
                      backgroundColor: 'rgba(255,255,255,0.02)',
                    }}
                  />
                ))}
                {mergeBusyWithTitles(d.bloques).map((b, j) => (
                  <BusyBlock key={j} b={b} lo={lo} approx={!!d.session?.horaAproximada || isApprox(d)} />
                ))}
                {isToday && nowMin > lo && nowMin < hi ? (
                  <View style={{ position: 'absolute', left: -4, right: 0, top: ((nowMin - lo) / 60) * HOUR, height: 2, backgroundColor: C.text, opacity: 0.7, zIndex: 2 }}>
                    <View style={{ position: 'absolute', left: 0, top: -3, width: 8, height: 8, borderRadius: 4, backgroundColor: C.text }} />
                  </View>
                ) : null}
                {d.session ? (
                  <FadeIn delay={i * 60} from={6} style={sessionPos(d.session, lo)}>
                    <SessionBlock day={d} active={open === d.date} onPress={() => toggle(d.date)} />
                  </FadeIn>
                ) : null}
              </View>
            );
          })}
        </View>
        <Row gap={16} style={{ paddingLeft: 52, paddingTop: 12 }} wrap>
          <Legend color={C.surface2} border={C.border} label="Clases y trabajo" />
          <Legend color="rgba(255,255,255,0.02)" border="rgba(255,255,255,0.18)" dashed label="Trayectos" />
          <Legend color={C.text + '30'} border={C.text + '66'} label="Entrenamiento" />
        </Row>
      </View>

      <View onLayout={(e) => setPanelY(e.nativeEvent.layout.y)}>
        <Collapsible open={!!selected}>
          {shown?.session ? <DetailPanel key={shown.date} day={shown} onClose={() => toggle(shown.date)} /> : <View />}
        </Collapsible>
      </View>
    </View>
  );
}

function Legend({ color, border, label, dashed }: { color: string; border: string; label: string; dashed?: boolean }) {
  return (
    <Row gap={6}>
      <View style={{ width: 14, height: 10, borderRadius: 3, backgroundColor: color, borderWidth: 1, borderColor: border, borderStyle: dashed ? 'dashed' : 'solid' }} />
      <Small style={{ fontSize: 11 }}>{label}</Small>
    </Row>
  );
}

const isApprox = (d: CalendarDay) => d.bloques.length === 1 && d.bloques[0].titulo === 'Ocupado';

/** Fusiona bloques solapados conservando el título del primero. */
function mergeBusyWithTitles(blocks: Busy[]): (Busy & { a: number; b: number })[] {
  const merged = mergeBusy(blocks);
  return merged.map((m) => {
    const inside = blocks.filter((x) => toMin(x.inicio) < m.b && toMin(x.fin) > m.a);
    const titles = [...new Set(inside.map((x) => x.titulo).filter(Boolean))];
    return { a: m.a, b: m.b, inicio: '', fin: '', titulo: titles.join(' · ') };
  });
}

function BusyBlock({ b, lo, approx }: { b: Busy & { a: number; b: number }; lo: number; approx: boolean }) {
  const top = ((b.a - lo) / 60) * HOUR;
  const h = ((b.b - b.a) / 60) * HOUR;
  return (
    <View
      style={{
        position: 'absolute',
        top: top + 1,
        left: 3,
        right: 3,
        height: Math.max(4, h - 2),
        borderRadius: 6,
        backgroundColor: C.surface2,
        borderWidth: 1,
        borderColor: C.border,
        borderStyle: approx ? 'dashed' : 'solid',
        paddingHorizontal: 6,
        paddingVertical: 3,
        overflow: 'hidden',
      }}
    >
      {h >= 26 ? (
        <Text numberOfLines={h >= 44 ? 2 : 1} style={{ color: C.faint, fontSize: 11, fontWeight: '500' }}>
          {b.titulo || 'Ocupado'}
        </Text>
      ) : null}
    </View>
  );
}

function sessionPos(s: PlannedSession, lo: number) {
  const start = s.hora ? toMin(s.hora) : lo;
  const end = s.horaFin ? toMin(s.horaFin) : start + s.minutos;
  return {
    position: 'absolute' as const,
    top: ((start - lo) / 60) * HOUR + 1,
    left: 3,
    right: 3,
    height: Math.max(52, ((end - start) / 60) * HOUR - 2),
    zIndex: 4,
  };
}

function SessionBlock({ day, active, onPress }: { day: CalendarDay; active: boolean; onPress: () => void }) {
  const s = day.session!;
  const color = DCOLOR[s.discipline];
  return (
    <PressableScale onPress={onPress} scaleTo={0.96} style={{ flex: 1 }}>
      {({ hovered }) => (
        <View
          style={{
            height: '100%',
            borderRadius: 8,
            paddingVertical: 6,
            paddingHorizontal: 8,
            gap: 2,
            backgroundColor: active ? color + '40' : hovered ? color + '30' : color + '22',
            borderWidth: 1,
            borderColor: active ? color : color + '66',
            overflow: 'hidden',
          }}
        >
          <Row gap={5}>
            <DisciplineIcon d={s.discipline} size={12} />
            <Text numberOfLines={1} style={{ color, fontSize: 11, fontWeight: '600', flex: 1 }}>
              {s.hora ? formatHora(s.hora) : DISCIPLINE_INFO[s.discipline].nombre}
            </Text>
            {day.hecha ? <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: C.ok }} /> : null}
          </Row>
          <Text numberOfLines={2} style={{ color: C.text, fontSize: 12, fontWeight: '600', lineHeight: 15 }}>
            {s.titulo}
          </Text>
        </View>
      )}
    </PressableScale>
  );
}

function DayHeader({ day, today }: { day: CalendarDay; today: string }) {
  const isToday = day.date === today;
  return (
    <View style={{ gap: 6 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Small color={isToday ? C.text : C.muted}>{DIAS_CORTOS[day.weekday]}</Small>
        <View
          style={{
            minWidth: 28,
            height: 28,
            borderRadius: 14,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: isToday ? C.text : 'transparent',
          }}
        >
          <Text style={{ color: isToday ? C.bg : C.text, fontWeight: '700', fontSize: 14 }}>{fromISO(day.date).getDate()}</Text>
        </View>
      </Row>
      <Small style={{ fontSize: 11 }}>{day.horasOcupadas ? `${day.horasOcupadas} h ocupadas` : 'Día libre'}</Small>
    </View>
  );
}

function DetailPanel({ day, onClose }: { day: CalendarDay; onClose: () => void }) {
  const s = day.session!;
  const color = DCOLOR[s.discipline];
  return (
    <View style={{ backgroundColor: C.surface, borderRadius: R.lg, borderWidth: 1, borderColor: color + '55', overflow: 'hidden' }}>
      <View style={{ height: 3, backgroundColor: color }} />
      <View style={{ padding: 24, gap: 20 }}>
        <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View style={{ gap: 6, flex: 1 }}>
            <Row>
              <DisciplineIcon d={s.discipline} size={16} />
              <Text style={{ color, fontWeight: '600', fontSize: 13 }}>
                {DISCIPLINE_INFO[s.discipline].largo} · {DIAS[day.weekday]}
              </Text>
            </Row>
            <Text style={{ color: C.text, fontSize: 24, fontWeight: '700', letterSpacing: -0.4 }}>{s.titulo}</Text>
            <SessionMeta s={s} />
          </View>
          <IconButton onPress={onClose}>
            <X size={16} color={C.text} />
          </IconButton>
        </Row>
        <View style={{ flexDirection: 'row', gap: 32, alignItems: 'flex-start' }}>
          <View style={{ flex: 1.6 }}>
            <RoutineDetail session={s} />
          </View>
          <View style={{ flex: 1, gap: 12 }}>
            <View style={{ backgroundColor: C.surface2, borderRadius: R.md, borderWidth: 1, borderColor: C.border, padding: 16, gap: 12 }}>
              {[
                ['Hora', s.hora ? `${formatRango(s.hora, s.horaFin!)}${s.horaAproximada ? ' (aprox.)' : ''}` : 'Sin programar'],
                ['Enfoque', s.enfoque],
                ['Duración', `${s.minutos} min${s.expres ? ' (exprés)' : ''}`],
                ['Bloques', String(s.bloques.length)],
                ['Esfuerzo objetivo', `RPE ${s.rpeObjetivo}/10`],
              ].map(([k, v]) => (
                <Row key={k} style={{ justifyContent: 'space-between' }} gap={12}>
                  <Small>{k}</Small>
                  <Text style={{ color: C.text, fontSize: 14, fontWeight: '500', textAlign: 'right', flexShrink: 1 }}>{v}</Text>
                </Row>
              ))}
            </View>
            {s.horaAproximada ? (
              <Small style={{ fontSize: 12 }}>La hora es aproximada. Importa tu calendario en Horario para afinarla.</Small>
            ) : null}
            <Button
              title={day.hecha ? 'Ver registro' : 'Abrir sesión'}
              icon={<Play size={15} color={C.bg} fill={C.bg} />}
              onPress={() => router.push({ pathname: '/sesion/[fecha]', params: { fecha: day.date } })}
            />
          </View>
        </View>
      </View>
    </View>
  );
}

export function SessionMeta({ s }: { s: PlannedSession }) {
  const color = DCOLOR[s.discipline];
  return (
    <Row wrap gap={6}>
      {s.hora ? (
        <Pill text={`${s.horaAproximada ? '~ ' : ''}${formatRango(s.hora, s.horaFin!)}`} color={C.text} icon={<CalendarClock size={11} color={C.text} />} />
      ) : null}
      <Pill text={`Nivel ${s.level + 1}/4 · ${LEVEL_NAMES[s.level]}`} color={color} />
      <Pill text={`${s.minutos} min`} icon={<Clock size={11} color={C.muted} />} />
      <Pill text={`RPE ${s.rpeObjetivo}`} />
      {s.expres ? <Pill text="Exprés" color={C.warn} /> : null}
    </Row>
  );
}

// ─────────────────────────── Móvil ───────────────────────────

function Agenda({
  days,
  today,
  open,
  toggle,
  range,
}: {
  days: CalendarDay[];
  today: string;
  open: string | null;
  toggle: (d: string) => void;
  range: { lo: number; hi: number };
}) {
  return (
    <View style={{ gap: 10 }}>
      {days.map((d, i) => (
        <FadeIn key={d.date} delay={i * 45}>
          <Row style={{ alignItems: 'flex-start' }} gap={12}>
            <DateBadge day={d} today={today} />
            <View style={{ flex: 1 }}>
              {d.session ? (
                <AgendaBlock day={d} open={open === d.date} onPress={() => toggle(d.date)} range={range} />
              ) : (
                <View style={{ borderRadius: R.md, borderWidth: 1, borderStyle: 'dashed', borderColor: C.border, padding: 14, gap: 10 }}>
                  <Row>
                    <Moon size={14} color={C.faint} />
                    <Small style={{ color: C.faint }}>
                      {d.disponible ? `Descanso · ${d.horasOcupadas} h ocupadas` : d.bloques.length ? 'Sin hueco para entrenar' : 'Libre'}
                    </Small>
                  </Row>
                  {d.bloques.length ? <DayStrip day={d} range={range} /> : null}
                </View>
              )}
            </View>
          </Row>
        </FadeIn>
      ))}
    </View>
  );
}

/** Línea de tiempo mínima del día: ocupado en gris, entrenamiento en color. */
function DayStrip({ day, range }: { day: CalendarDay; range: { lo: number; hi: number } }) {
  const { lo, hi } = range;
  const pct = (m: number) => `${((Math.min(hi, Math.max(lo, m)) - lo) / (hi - lo)) * 100}%` as const;
  const s = day.session;
  return (
    <View style={{ gap: 4 }}>
      <View style={{ height: 6, borderRadius: 3, backgroundColor: C.surface3, overflow: 'hidden' }}>
        {day.ocupadoConTrayectos.map((t, i) => (
          <View
            key={`t${i}`}
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: pct(toMin(t.inicio)),
              width: `${((Math.min(hi, toMin(t.fin)) - Math.max(lo, toMin(t.inicio))) / (hi - lo)) * 100}%`,
              backgroundColor: C.faint,
              opacity: 0.45,
            }}
          />
        ))}
        {mergeBusy(day.bloques).map((b, i) => (
          <View
            key={i}
            style={{ position: 'absolute', top: 0, bottom: 0, left: pct(b.a), width: `${((Math.min(hi, b.b) - Math.max(lo, b.a)) / (hi - lo)) * 100}%`, backgroundColor: C.faint }}
          />
        ))}
        {s?.hora ? (
          <View
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: pct(toMin(s.hora)),
              width: `${(Math.max(8, toMin(s.horaFin!) - toMin(s.hora)) / (hi - lo)) * 100}%`,
              backgroundColor: DCOLOR[s.discipline],
            }}
          />
        ) : null}
      </View>
      <Row style={{ justifyContent: 'space-between' }}>
        <Small style={{ fontSize: 10, color: C.faint }}>{formatHora(`${String(lo / 60).padStart(2, '0')}:00`)}</Small>
        <Small style={{ fontSize: 10, color: C.faint }}>{formatHora(`${String(hi / 60 === 24 ? 23 : hi / 60).padStart(2, '0')}:${hi === 1440 ? '59' : '00'}`)}</Small>
      </Row>
    </View>
  );
}

function DateBadge({ day, today }: { day: CalendarDay; today: string }) {
  const isToday = day.date === today;
  return (
    <View style={{ width: 44, alignItems: 'center', paddingTop: 6, gap: 2 }}>
      <Small style={{ fontSize: 11, color: isToday ? C.text : C.muted }}>{DIAS_CORTOS[day.weekday]}</Small>
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: 17,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: isToday ? C.text : 'transparent',
        }}
      >
        <Text style={{ color: isToday ? C.bg : C.text, fontWeight: '700', fontSize: 16 }}>{fromISO(day.date).getDate()}</Text>
      </View>
    </View>
  );
}

function AgendaBlock({ day, open, onPress, range }: { day: CalendarDay; open: boolean; onPress: () => void; range: { lo: number; hi: number } }) {
  const s = day.session!;
  const color = DCOLOR[s.discipline];
  return (
    <View
      style={{
        borderRadius: R.md,
        backgroundColor: open ? '#16161A' : C.surface,
        borderWidth: 1,
        borderColor: open ? color + '88' : C.border,
        overflow: 'hidden',
      }}
    >
      <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 3, backgroundColor: color }} />
      <PressableScale onPress={onPress} scaleTo={0.985}>
        <View style={{ padding: 14, gap: 8 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Row>
              <DisciplineIcon d={s.discipline} size={15} />
              <Text style={{ color, fontSize: 12, fontWeight: '600' }}>
                {s.hora ? `${s.horaAproximada ? '~ ' : ''}${formatRango(s.hora, s.horaFin!)}` : DISCIPLINE_INFO[s.discipline].nombre}
              </Text>
              {day.hecha ? <Pill text="Hecha" color={C.ok} /> : null}
            </Row>
            <Rotate on={open}>
              <ChevronDown size={18} color={C.muted} />
            </Rotate>
          </Row>
          <Text style={{ color: C.text, fontSize: 16, fontWeight: '600' }}>{s.titulo}</Text>
          <Row gap={10}>
            <Small style={{ fontSize: 12 }}>{DISCIPLINE_INFO[s.discipline].nombre}</Small>
            <Row gap={5}>
              <Clock size={12} color={C.muted} />
              <Small style={{ fontSize: 12 }}>{s.minutos} min</Small>
            </Row>
            <LevelBars level={s.level} color={color} />
          </Row>
          <DayStrip day={day} range={range} />
        </View>
      </PressableScale>
      <Collapsible open={open}>
        <View style={{ paddingHorizontal: 14, paddingBottom: 14, gap: 14 }}>
          <View style={{ height: 1, backgroundColor: C.border }} />
          <RoutineDetail key={open ? 'abierto' : 'cerrado'} session={s} animate={open} />
          <Button
            title={day.hecha ? 'Ver registro' : 'Abrir sesión'}
            icon={<Play size={15} color={C.bg} fill={C.bg} />}
            onPress={() => router.push({ pathname: '/sesion/[fecha]', params: { fecha: day.date } })}
          />
        </View>
      </Collapsible>
    </View>
  );
}

