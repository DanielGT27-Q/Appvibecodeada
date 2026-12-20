import { router } from 'expo-router';
import { ArrowUpRight, Clock, Moon, Play, TrendingDown, TrendingUp } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { FadeIn, PressableScale } from '../../components/anim';
import { Avatar, Header } from '../../components/Header';
import { DisciplineIcon } from '../../components/icons';
import { Ring } from '../../components/Ring';
import { Button, Card, Columns, Inset, Label, P, Row, Scale, Screen, Small } from '../../components/ui';
import { DISCIPLINE_INFO, LEVEL_NAMES } from '../../lib/catalog';
import { addDays, DIAS, DIAS_CORTOS, startOfWeek, todayISO, weekdayOf } from '../../lib/dates';
import { generateWeekPlan, levelProgress, progressionSuggestions, readinessLabel, readinessScore } from '../../lib/engine';
import { useSessionFor } from '../../lib/hooks';
import { useStore } from '../../lib/store';
import { formatRango } from '../../lib/time';
import type { Checkin, Discipline, PlannedSession } from '../../lib/types';
import { DISCIPLINES } from '../../lib/types';
import { C, DCOLOR } from '../../theme';

const QUESTIONS: { key: keyof Omit<Checkin, 'date'>; label: string; low: string; high: string }[] = [
  { key: 'sueno', label: 'Sueño', low: 'Fatal', high: 'Excelente' },
  { key: 'energia', label: 'Energía', low: 'Sin energía', high: 'A tope' },
  { key: 'dolor', label: 'Dolor muscular', low: 'Nada', high: 'Mucho' },
  { key: 'estres', label: 'Estrés', low: 'Tranquilo', high: 'Muy alto' },
];

export default function Hoy() {
  const { state, saveCheckin, setLevel } = useStore();
  const today = todayISO();
  const session = useSessionFor(today, today);
  const checkin = state.checkins[today];
  const [draft, setDraft] = useState<Partial<Checkin>>({});
  const [editing, setEditing] = useState(false);
  const doneToday = state.logs.some((l) => l.date === today);
  const suggestions = useMemo(() => progressionSuggestions(state), [state]);
  const ws = startOfWeek(today);
  const week = useMemo(() => generateWeekPlan(state, ws, today), [state, ws, today]);
  const flags = state.weekFlags[ws];

  const next = useMemo(() => {
    if (session) return null;
    for (let i = 1; i <= 7; i++) {
      const d = addDays(today, i);
      const s = generateWeekPlan(state, startOfWeek(d), today).days[weekdayOf(d)].session;
      if (s) return { date: d, s };
    }
    return null;
  }, [session, state, today]);

  const score = checkin ? readinessScore(checkin) : null;
  const ready = score != null ? readinessLabel(score) : null;
  const objetivos = state.profile?.objetivos ?? DISCIPLINES;
  const ordered: Discipline[] = [...objetivos, ...DISCIPLINES.filter((d) => !objetivos.includes(d))];
  const complete = QUESTIONS.every((q) => typeof draft[q.key] === 'number');

  const status = flags?.examenes
    ? 'Semana de exámenes · plan liviano'
    : ready
      ? ready.texto
      : 'Check-in pendiente';

  return (
    <Screen>
      <Header
        title={state.profile?.nombre ?? 'Hola'}
        status={`${DIAS[weekdayOf(today)]} · ${status}`}
        statusColor={ready?.color ?? C.muted}
        right={<Avatar name={state.profile?.nombre ?? '?'} />}
      />

      <Columns
        left={
          <>
            <FadeIn delay={40}>
              <Label>Fitness</Label>
            </FadeIn>
            {!session ? (
              <FadeIn delay={80}>
                <Card>
                  <Row gap={12}>
                    <Moon size={18} color={C.muted} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <P style={{ fontWeight: '600' }}>Hoy toca descanso</P>
                      <Small>
                        {next
                          ? `Próxima sesión: ${DIAS[weekdayOf(next.date)]} · ${DISCIPLINE_INFO[next.s.discipline].nombre} · ${next.s.titulo}`
                          : 'La adaptación ocurre mientras te recuperas.'}
                      </Small>
                    </View>
                  </Row>
                </Card>
              </FadeIn>
            ) : null}
            {ordered.map((d, i) => (
              <FadeIn key={d} delay={100 + i * 70}>
                <DisciplineCard
                  d={d}
                  level={state.levels[d]}
                  progress={levelProgress(state, d)}
                  dim={!objetivos.includes(d)}
                  session={session?.discipline === d ? session : null}
                  done={doneToday}
                  delay={200 + i * 90}
                />
              </FadeIn>
            ))}
          </>
        }
        right={
          <>
            <FadeIn delay={120}>
              {checkin && !editing ? (
                <Card>
                  <Row gap={16}>
                    <Ring progress={(score ?? 0) / 100} size={64} color={ready!.color}>
                      <Text style={{ color: C.text, fontWeight: '700', fontSize: 16 }}>{score}</Text>
                    </Ring>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Label>Disponibilidad de hoy</Label>
                      <P style={{ color: ready!.color, fontWeight: '600' }}>{ready!.texto}</P>
                    </View>
                  </Row>
                  <Button
                    title="Editar check-in"
                    variant="secondary"
                    onPress={() => {
                      setDraft(checkin);
                      setEditing(true);
                    }}
                  />
                </Card>
              ) : (
                <Card>
                  <View style={{ gap: 2 }}>
                    <P style={{ fontWeight: '600' }}>Check-in de hoy</P>
                    <Small>Treinta segundos para ajustar la sesión a cómo llegas.</Small>
                  </View>
                  {QUESTIONS.map((q) => (
                    <View key={q.key} style={{ gap: 8 }}>
                      <Row style={{ justifyContent: 'space-between' }}>
                        <Label>{q.label}</Label>
                        <Small style={{ fontSize: 11 }}>
                          {q.low} → {q.high}
                        </Small>
                      </Row>
                      <Scale value={draft[q.key] ?? null} onChange={(v) => setDraft({ ...draft, [q.key]: v })} />
                    </View>
                  ))}
                  <Button
                    title="Guardar check-in"
                    disabled={!complete}
                    onPress={() => {
                      saveCheckin({ ...(draft as Checkin), date: today });
                      setEditing(false);
                    }}
                  />
                </Card>
              )}
            </FadeIn>

            {suggestions.map((s, i) => (
              <FadeIn key={s.discipline} delay={200 + i * 60}>
                <Card>
                  <Row gap={10}>
                    {s.tipo === 'subir' ? <TrendingUp size={18} color={C.ok} /> : <TrendingDown size={18} color={C.warn} />}
                    <P style={{ fontWeight: '600', flex: 1 }}>
                      {DISCIPLINE_INFO[s.discipline].nombre}: ¿{s.tipo} a {LEVEL_NAMES[s.nuevo]}?
                    </P>
                  </Row>
                  <Small>{s.razon}</Small>
                  <Button title={`Sí, ${s.tipo} de nivel`} variant="secondary" onPress={() => setLevel(s.discipline, s.nuevo)} />
                </Card>
              </FadeIn>
            ))}

            <FadeIn delay={260}>
              <PressableScale onPress={() => router.push('/semana')}>
                {({ hovered }) => (
                  <Card style={hovered ? { borderColor: 'rgba(255,255,255,0.16)' } : undefined}>
                    <Row style={{ justifyContent: 'space-between' }}>
                      <Label>Esta semana</Label>
                      <ArrowUpRight size={16} color={C.muted} />
                    </Row>
                    <Row style={{ justifyContent: 'space-between' }}>
                      {week.days.map((d) => {
                        const s = d.session;
                        const isToday = d.date === today;
                        return (
                          <View key={d.date} style={{ alignItems: 'center', gap: 8 }}>
                            <Small style={{ fontSize: 11, color: isToday ? C.text : C.muted }}>{DIAS_CORTOS[d.weekday][0]}</Small>
                            <View
                              style={{
                                width: 30,
                                height: 30,
                                borderRadius: 15,
                                alignItems: 'center',
                                justifyContent: 'center',
                                backgroundColor: s ? DCOLOR[s.discipline] + '22' : 'transparent',
                                borderWidth: 1,
                                borderColor: isToday ? C.text : s ? DCOLOR[s.discipline] + '55' : C.border,
                              }}
                            >
                              {s ? <DisciplineIcon d={s.discipline} size={13} /> : null}
                            </View>
                          </View>
                        );
                      })}
                    </Row>
                  </Card>
                )}
              </PressableScale>
            </FadeIn>
          </>
        }
      />
    </Screen>
  );
}

function DisciplineCard({
  d,
  level,
  progress,
  session,
  done,
  dim,
  delay,
}: {
  d: Discipline;
  level: number;
  progress: number;
  session: PlannedSession | null;
  done: boolean;
  dim: boolean;
  delay: number;
}) {
  const color = DCOLOR[d];
  const open = () => session && router.push({ pathname: '/sesion/[fecha]', params: { fecha: session.date } });
  return (
    <Card selected={!!session} style={dim ? { opacity: 0.55 } : undefined}>
      <Row style={{ justifyContent: 'space-between' }} gap={14}>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={{ color, fontSize: 16, fontWeight: '600' }}>{DISCIPLINE_INFO[d].largo}</Text>
          <Small>
            Nivel {level + 1}/4 · {LEVEL_NAMES[level]}
          </Small>
        </View>
        <Ring progress={progress} color={color} delay={delay}>
          <DisciplineIcon d={d} size={18} color={C.text} />
        </Ring>
      </Row>
      {session ? (
        done ? (
          <Inset>
            <Row style={{ justifyContent: 'space-between' }}>
              <P style={{ fontWeight: '500', flex: 1 }}>Entrenamiento terminado.{'\n'}Descansa y recupera.</P>
              <Clock size={18} color={C.muted} />
            </Row>
          </Inset>
        ) : (
          <PressableScale onPress={open} scaleTo={0.98}>
            {({ hovered }) => (
              <Inset style={hovered ? { borderColor: 'rgba(255,255,255,0.18)' } : undefined}>
                <Row style={{ justifyContent: 'space-between' }} gap={12}>
                  <View style={{ flex: 1, gap: 3 }}>
                    <Small>{session.hora ? `Hoy · ${session.horaAproximada ? '~ ' : ''}${formatRango(session.hora, session.horaFin!)}` : 'Sesión de hoy'}</Small>
                    <P style={{ fontWeight: '600' }}>{session.titulo}</P>
                    <Small>
                      {session.minutos} min · RPE {session.rpeObjetivo}
                      {session.expres ? ' · exprés' : ''}
                    </Small>
                  </View>
                  <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: C.text, alignItems: 'center', justifyContent: 'center' }}>
                    <Play size={16} color={C.bg} fill={C.bg} />
                  </View>
                </Row>
                {session.notas.map((n) => (
                  <Small key={n} color={C.warn}>
                    {n}
                  </Small>
                ))}
              </Inset>
            )}
          </PressableScale>
        )
      ) : null}
    </Card>
  );
}
