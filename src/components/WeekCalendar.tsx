import { router } from 'expo-router';
import { CalendarClock, ChevronDown, Clock, Hand, Info, Moon, Pin, Play, RotateCcw, X } from 'lucide-react-native';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { PanResponder, Platform, ScrollView, Text, View } from 'react-native';
import { DISCIPLINE_INFO, LEVEL_NAMES } from '../lib/catalog';
import { DIAS, DIAS_CORTOS, fromISO } from '../lib/dates';
import { findConflict, formatHora, formatRango, fromMin, mergeBusy, toMin } from '../lib/time';
import type { Busy, DayPlan, Horario, PlannedSession, SessionOverride } from '../lib/types';
import { C, DCOLOR, R } from '../theme';
import { Collapsible, FadeIn, PressableScale, Rotate } from './anim';
import { DisciplineIcon } from './icons';
import { RoutineDetail } from './RoutineDetail';
import { Button, IconButton, LevelBars, Pill, Row, Small, TimeStepper, useWide } from './ui';

export type CalendarDay = DayPlan & { session: PlannedSession | null; hecha: boolean };

const HOUR = 42;

interface Actions {
  margen: number;
  onMove: (o: SessionOverride) => void;
  onReset: (key: string) => void;
}
const ActionsCtx = createContext<Actions>({ margen: 15, onMove: () => {}, onReset: () => {} });

/** Día en que el plan automático puso la sesión (para guardar el ajuste manual). */
const originOf = (day: CalendarDay) => (day.session?.overrideKey ? day.session.overrideKey.split('|')[0] : day.date);

/** Valida y guarda un cambio de hora/día. Devuelve el mensaje de error o null. */
function tryMove(days: CalendarDay[], from: CalendarDay, toIndex: number, start: number, a: Actions): string | null {
  const s = from.session!;
  const target = days[toIndex];
  if (target.date !== from.date && target.session) return `El ${DIAS[target.weekday].toLowerCase()} ya tiene un entrenamiento.`;
  const err = findConflict(target, start, start + s.minutos, a.margen);
  if (err) return err;
  a.onMove({ from: originOf(from), templateId: s.templateId, to: target.date, hora: fromMin(start) });
  return null;
}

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
  onMove,
  onReset,
}: {
  days: CalendarDay[];
  today: string;
  horario: Horario;
  onPanelOpen?: (y: number) => void;
  onMove: (o: SessionOverride) => void;
  onReset: (key: string) => void;
}) {
  const wide = useWide();
  const [vista, setVista] = useState<'agenda' | 'calendario'>('agenda');
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => setOpen(null), [days[0]?.date]);
  const toggle = (d: string) => setOpen((o) => (o === d ? null : d));
  const range = visibleRange(days, horario);
  return (
    <ActionsCtx.Provider value={{ margen: horario.margen, onMove, onReset }}>
      {wide ? (
        <TimeGrid days={days} today={today} open={open} toggle={toggle} range={range} onPanelOpen={onPanelOpen} />
      ) : (
        <View style={{ gap: 12 }}>
          <Row gap={0} style={{ backgroundColor: C.surface, borderRadius: R.pill, borderWidth: 1, borderColor: C.border, padding: 3, alignSelf: 'center' }}>
            {(['agenda', 'calendario'] as const).map((v) => (
              <PressableScale key={v} onPress={() => setVista(v)} scaleTo={0.95}>
                <View style={{ paddingVertical: 7, paddingHorizontal: 18, borderRadius: R.pill, backgroundColor: vista === v ? C.surface3 : 'transparent' }}>
                  <Text style={{ color: vista === v ? C.text : C.muted, fontWeight: '600', fontSize: 13 }}>{v === 'agenda' ? 'Agenda' : 'Calendario'}</Text>
                </View>
              </PressableScale>
            ))}
          </Row>
          {vista === 'agenda' ? (
            <Agenda days={days} today={today} open={open} toggle={toggle} range={range} />
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={{ minWidth: 820 }}>
              <View style={{ width: 820 }}>
                <TimeGrid days={days} today={today} open={open} toggle={toggle} range={range} onPanelOpen={onPanelOpen} compact />
              </View>
            </ScrollView>
          )}
        </View>
      )}
    </ActionsCtx.Provider>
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
  compact,
}: {
  days: CalendarDay[];
  today: string;
  open: string | null;
  toggle: (d: string) => void;
  range: { lo: number; hi: number };
  onPanelOpen?: (y: number) => void;
  compact?: boolean;
}) {
  const selected = days.find((d) => d.date === open && d.session) ?? null;
  const [shown, setShown] = useState<CalendarDay | null>(selected);
  const [panelY, setPanelY] = useState(0);
  const [colW, setColW] = useState(120);
  const [dragging, setDragging] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ texto: string; ok: boolean; id: number } | null>(null);
  const actions = useContext(ActionsCtx);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 4000);
    return () => clearTimeout(t);
  }, [msg]);
  const drop = (from: CalendarDay, toIndex: number, start: number) => {
    const s = from.session!;
    const fromIndex = days.indexOf(from);
    if (toIndex === fromIndex && fromMin(start) === s.hora) return;
    const err = tryMove(days, from, toIndex, start, actions);
    const to = days[toIndex];
    setMsg(
      err
        ? { texto: err, ok: false, id: Date.now() }
        : { texto: `${s.titulo} movido al ${DIAS[to.weekday].toLowerCase()} a las ${formatHora(fromMin(start))}`, ok: true, id: Date.now() },
    );
  };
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
      {msg ? (
        <FadeIn key={msg.id} from={-6}>
          <Row
            gap={10}
            style={{
              paddingVertical: 10,
              paddingHorizontal: 14,
              borderRadius: R.md,
              borderWidth: 1,
              borderColor: (msg.ok ? C.ok : C.danger) + '55',
              backgroundColor: (msg.ok ? C.ok : C.danger) + '14',
            }}
          >
            <Info size={15} color={msg.ok ? C.ok : C.danger} />
            <Text style={{ color: C.text, fontSize: 14, flex: 1 }}>{msg.texto}</Text>
          </Row>
        </FadeIn>
      ) : null}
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
          <View style={{ flex: 1, flexDirection: 'row' }} onLayout={(e) => setColW(e.nativeEvent.layout.width / 7)}>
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
                  <FadeIn delay={i * 60} from={6} style={[sessionPos(d.session, lo), { zIndex: dragging === d.date ? 100 : 20 }]}>
                    <DraggableSession
                      day={d}
                      index={i}
                      days={days}
                      lo={lo}
                      hi={hi}
                      colW={colW}
                      active={open === d.date}
                      onPress={() => toggle(d.date)}
                      onDrop={drop}
                      onDragChange={(on) => setDragging(on ? d.date : null)}
                    />
                  </FadeIn>
                ) : null}
              </View>
            );
          })}
          </View>
        </View>
        <Row gap={16} style={{ paddingLeft: 52, paddingTop: 12 }} wrap>
          <Row gap={6}>
            <Hand size={12} color={C.muted} />
            <Small style={{ fontSize: 11 }}>
              {compact ? 'Mantén presionado un entrenamiento y arrástralo para cambiar su hora o su día' : 'Arrastra un entrenamiento para cambiar su hora o su día'}
            </Small>
          </Row>
          <Legend color={C.surface2} border={C.border} label="Clases y trabajo" />
          <Legend color="rgba(255,255,255,0.02)" border="rgba(255,255,255,0.18)" dashed label="Trayectos" />
          <Legend color={C.text + '30'} border={C.text + '66'} label="Entrenamiento" />
        </Row>
      </View>

      <View onLayout={(e) => setPanelY(e.nativeEvent.layout.y)}>
        <Collapsible open={!!selected}>
          {shown?.session ? <DetailPanel key={shown.date} day={shown} onClose={() => toggle(shown.date)} compact={compact} /> : <View />}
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

/** Bloque de entrenamiento que se puede tocar (desplegar) o arrastrar (cambiar hora/día). */
function DraggableSession({
  day,
  index,
  days,
  lo,
  hi,
  colW,
  active,
  onPress,
  onDrop,
  onDragChange,
}: {
  day: CalendarDay;
  index: number;
  days: CalendarDay[];
  lo: number;
  hi: number;
  colW: number;
  active: boolean;
  onPress: () => void;
  onDrop: (from: CalendarDay, toIndex: number, start: number) => void;
  onDragChange: (on: boolean) => void;
}) {
  const s = day.session!;
  const { margen } = useContext(ActionsCtx);
  const start = s.hora ? toMin(s.hora) : lo;
  const [drag, setDrag] = useState<{ col: number; st: number } | null>(null);
  // Evita que soltar después de arrastrar cuente como un toque
  const justDragged = useRef(false);
  // En pantallas táctiles: mantener presionado ~250 ms antes de arrastrar (si no, se desplaza la página)
  const touchStart = useRef<number | null>(null);
  const [armed, setArmed] = useState(false);
  const armTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // null = mouse (arrastra de inmediato) · -1 = toque cancelado (era un desplazamiento)
  const canDrag = () => touchStart.current == null || (touchStart.current > 0 && Date.now() - touchStart.current >= 250);

  // Valores recientes para los manejadores del PanResponder (que se crea una sola vez)
  const live = useRef({ start, index, lo, hi, colW, minutos: s.minutos, day, onDrop, onDragChange });
  live.current = { start, index, lo, hi, colW, minutos: s.minutos, day, onDrop, onDragChange };
  const target = (dx: number, dy: number) => {
    const v = live.current;
    const col = Math.max(0, Math.min(6, v.index + Math.round(dx / v.colW)));
    const st = Math.max(v.lo, Math.min(v.hi - v.minutos, v.start + Math.round(((dy / HOUR) * 60) / 15) * 15));
    return { col, st };
  };
  const canDragRef = useRef(canDrag);
  canDragRef.current = canDrag;
  const endTouchRef = useRef(() => {});
  const endTouch = () => {
    touchStart.current = null;
    if (armTimer.current) clearTimeout(armTimer.current);
    setArmed(false);
  };
  endTouchRef.current = endTouch;
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponderCapture: (_, g) => (Math.abs(g.dx) > 4 || Math.abs(g.dy) > 4) && canDragRef.current(),
      onMoveShouldSetPanResponder: (_, g) => (Math.abs(g.dx) > 4 || Math.abs(g.dy) > 4) && canDragRef.current(),
      onPanResponderGrant: () => {
        setDrag({ col: live.current.index, st: live.current.start });
        live.current.onDragChange(true);
      },
      onPanResponderMove: (_, g) => setDrag(target(g.dx, g.dy)),
      onPanResponderRelease: (_, g) => {
        const t = target(g.dx, g.dy);
        justDragged.current = true;
        setTimeout(() => (justDragged.current = false), 350);
        setDrag(null);
        live.current.onDragChange(false);
        live.current.onDrop(live.current.day, t.col, t.st);
        endTouchRef.current();
      },
      onPanResponderTerminate: () => {
        setDrag(null);
        live.current.onDragChange(false);
        endTouchRef.current();
      },
      onPanResponderTerminationRequest: () => false,
    }),
  ).current;

  const color = DCOLOR[s.discipline];
  const moving = !!drag && (drag.col !== index || drag.st !== start);
  const conflict =
    drag && moving
      ? drag.col !== index && days[drag.col].session
        ? 'Ocupado'
        : findConflict(days[drag.col], drag.st, drag.st + s.minutos, margen)
      : null;
  const bad = !!conflict;
  const web =
    Platform.OS === 'web'
      ? ({ userSelect: 'none', cursor: drag ? 'grabbing' : 'grab', touchAction: armed || drag ? 'none' : 'pan-x pan-y' } as object)
      : {};

  return (
    <View
      {...pan.panHandlers}
      onTouchStart={() => {
        touchStart.current = Date.now();
        armTimer.current = setTimeout(() => setArmed(true), 250);
      }}
      onTouchMove={() => {
        // Si se mueve antes de mantener presionado, es un desplazamiento: no se arma el arrastre
        if (!armed && touchStart.current != null && touchStart.current > 0 && Date.now() - touchStart.current < 250) {
          if (armTimer.current) clearTimeout(armTimer.current);
          touchStart.current = -1;
        }
      }}
      onTouchEnd={() => {
        if (!drag) endTouch();
      }}
      style={[
        { flex: 1 },
        drag
          ? {
              transform: [{ translateX: (drag.col - index) * colW }, { translateY: ((drag.st - start) / 60) * HOUR }],
              zIndex: 50,
            }
          : null,
        web,
      ]}
    >
      <PressableScale
        onPress={() => {
          if (!justDragged.current) onPress();
        }}
        scaleTo={0.96}
        style={{ flex: 1 }}
      >
        {({ hovered }) => (
          <View
            style={{
              height: '100%',
              borderRadius: 8,
              paddingVertical: 6,
              paddingHorizontal: 8,
              gap: 2,
              backgroundColor: bad ? C.danger + '33' : active || drag ? color + '40' : hovered ? color + '30' : color + '22',
              borderWidth: drag || armed ? 2 : 1,
              borderColor: bad ? C.danger : active || drag || armed ? color : color + '66',
              overflow: 'hidden',
              shadowColor: '#000',
              shadowOpacity: drag ? 0.5 : 0,
              shadowRadius: 16,
              shadowOffset: { width: 0, height: 8 },
            }}
          >
            <Row gap={5}>
              {s.horaManual && !drag ? <Pin size={11} color={color} /> : <DisciplineIcon d={s.discipline} size={12} />}
              <Text numberOfLines={1} style={{ color: bad ? C.danger : color, fontSize: 11, fontWeight: '700', flex: 1 }}>
                {drag ? `${moving && drag.col !== index ? DIAS_CORTOS[days[drag.col].weekday] + ' ' : ''}${formatHora(fromMin(drag.st))}` : s.hora ? formatHora(s.hora) : DISCIPLINE_INFO[s.discipline].nombre}
              </Text>
              {day.hecha && !drag ? <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: C.ok }} /> : null}
            </Row>
            <Text numberOfLines={2} style={{ color: C.text, fontSize: 12, fontWeight: '600', lineHeight: 15 }}>
              {bad && conflict !== 'Ocupado' ? 'No cabe aquí' : bad ? 'Día ocupado' : s.titulo}
            </Text>
          </View>
        )}
      </PressableScale>
    </View>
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

function DetailPanel({ day, onClose, compact }: { day: CalendarDay; onClose: () => void; compact?: boolean }) {
  const s = day.session!;
  const color = DCOLOR[s.discipline];
  const { onReset } = useContext(ActionsCtx);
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
        <View style={{ flexDirection: compact ? 'column' : 'row', gap: compact ? 16 : 32, alignItems: compact ? 'stretch' : 'flex-start' }}>
          <View style={compact ? undefined : { flex: 1.6 }}>
            <RoutineDetail session={s} />
          </View>
          <View style={[{ gap: 12 }, compact ? null : { flex: 1 }]}>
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
            {s.horaManual && s.overrideKey ? (
              <Button
                title="Volver a la hora automática"
                variant="secondary"
                icon={<RotateCcw size={15} color={C.text} />}
                onPress={() => {
                  onReset(s.overrideKey!);
                  onClose();
                }}
              />
            ) : (
              <Small style={{ fontSize: 12 }}>Para cambiar la hora, arrastra el bloque en el calendario.</Small>
            )}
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
      {s.horaManual ? <Pill text="Hora elegida por ti" color={C.info} icon={<Pin size={11} color={C.info} />} /> : null}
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
                <AgendaBlock day={d} days={days} open={open === d.date} onPress={() => toggle(d.date)} range={range} />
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

function AgendaBlock({
  day,
  days,
  open,
  onPress,
  range,
}: {
  day: CalendarDay;
  days: CalendarDay[];
  open: boolean;
  onPress: () => void;
  range: { lo: number; hi: number };
}) {
  const s = day.session!;
  const color = DCOLOR[s.discipline];
  const actions = useContext(ActionsCtx);
  const [err, setErr] = useState<string | null>(null);
  const start = s.hora ? toMin(s.hora) : range.lo;
  const change = (v: number) => {
    const e = tryMove(days, day, days.indexOf(day), v, actions);
    setErr(e);
  };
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
          <View style={{ backgroundColor: C.surface2, borderRadius: R.md, borderWidth: 1, borderColor: C.border, padding: 12, gap: 8 }}>
            <Row style={{ justifyContent: 'space-between' }} wrap>
              <Small>Cambiar hora</Small>
              <TimeStepper value={start} onChange={change} step={15} min={range.lo} max={range.hi - s.minutos} format={(v) => formatHora(fromMin(v))} />
            </Row>
            {err ? <Small color={C.danger}>{err}</Small> : null}
            {s.horaManual && s.overrideKey ? (
              <Button
                title="Volver a la hora automática"
                variant="ghost"
                icon={<RotateCcw size={14} color={C.muted} />}
                onPress={() => {
                  setErr(null);
                  actions.onReset(s.overrideKey!);
                }}
              />
            ) : null}
          </View>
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

