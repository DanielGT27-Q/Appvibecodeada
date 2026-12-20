import { router, useLocalSearchParams } from 'expo-router';
import { CircleCheck, Flag } from 'lucide-react-native';
import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { Collapsible, FadeIn } from '../../components/anim';
import { DisciplineIcon } from '../../components/icons';
import { RoutineDetail } from '../../components/RoutineDetail';
import { Bar, Button, Card, Label, P, Row, Scale, Screen, Small, Stepper } from '../../components/ui';
import { SessionMeta } from '../../components/WeekCalendar';
import { DISCIPLINE_INFO } from '../../lib/catalog';
import { DIAS, formatShort, todayISO, weekdayOf } from '../../lib/dates';
import { useSessionFor } from '../../lib/hooks';
import { useStore } from '../../lib/store';
import { C, DCOLOR } from '../../theme';

const RPE_TEXT = ['', 'Muy fácil', 'Muy fácil', 'Suave', 'Suave', 'Moderado', 'Moderado', 'Duro', 'Muy duro', 'Casi al límite', 'Al límite'];

export default function Sesion() {
  const { fecha } = useLocalSearchParams<{ fecha: string }>();
  const today = todayISO();
  const date = typeof fecha === 'string' ? fecha : today;
  const { state, addLog, deleteLog } = useStore();
  const session = useSessionFor(date, today);
  const [done, setDone] = useState<boolean[]>([]);
  const [finishing, setFinishing] = useState(false);
  const [rpe, setRpe] = useState<number | null>(null);
  const [minutos, setMinutos] = useState<number>(session?.minutos ?? 30);
  const [notas, setNotas] = useState('');
  const existing = state.logs.find((l) => l.date === date);

  if (!session) {
    return (
      <Screen maxWidth={760}>
        <P muted>No hay sesión planificada para este día.</P>
      </Screen>
    );
  }

  const color = DCOLOR[session.discipline];
  const isFuture = date > today;
  const canCheck = !existing && !isFuture;
  const doneCount = done.filter(Boolean).length;

  const save = () => {
    if (rpe == null) return;
    addLog({
      date,
      discipline: session.discipline,
      level: session.level,
      templateId: session.templateId,
      titulo: session.titulo,
      minutos,
      rpe,
      bloquesHechos: doneCount,
      bloquesTotal: session.bloques.length,
      notas: notas.trim(),
    });
    router.back();
  };

  return (
    <Screen maxWidth={760}>
      <FadeIn from={10}>
        <View style={{ gap: 8 }}>
          <Row>
            <DisciplineIcon d={session.discipline} size={16} />
            <Text style={{ color, fontWeight: '600', fontSize: 13 }}>
              {DISCIPLINE_INFO[session.discipline].largo} · {DIAS[weekdayOf(date)]} {formatShort(date)}
            </Text>
          </Row>
          <Text style={{ color: C.text, fontSize: 30, fontWeight: '700', letterSpacing: -0.6 }}>{session.titulo}</Text>
          <SessionMeta s={session} />
          <Small>{session.enfoque}</Small>
        </View>
      </FadeIn>

      {canCheck ? (
        <FadeIn delay={60}>
          <View style={{ gap: 6 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Label>Progreso de la sesión</Label>
              <Small>
                {doneCount}/{session.bloques.length} bloques
              </Small>
            </Row>
            <Bar value={doneCount / session.bloques.length} color={color} />
          </View>
        </FadeIn>
      ) : null}

      <FadeIn delay={100}>
        <Card style={{ padding: 22 }}>
          <RoutineDetail
            session={session}
            done={canCheck ? done : undefined}
            onToggle={
              canCheck
                ? (i) =>
                    setDone((d) => {
                      const c = [...d];
                      c[i] = !c[i];
                      return c;
                    })
                : undefined
            }
          />
        </Card>
      </FadeIn>

      {existing ? (
        <FadeIn delay={140}>
          <Card>
            <Row gap={10}>
              <CircleCheck size={20} color={C.ok} />
              <P style={{ fontWeight: '600' }}>Sesión registrada</P>
            </Row>
            <Small>
              {existing.minutos} min · RPE {existing.rpe}/10 · {existing.bloquesHechos}/{existing.bloquesTotal} bloques
            </Small>
            {existing.notas ? <Small>“{existing.notas}”</Small> : null}
            <Button title="Borrar registro" variant="danger" onPress={() => deleteLog(existing.id)} />
          </Card>
        </FadeIn>
      ) : isFuture ? (
        <Card>
          <Small>Podrás registrar esta sesión el día que te toque.</Small>
        </Card>
      ) : (
        <FadeIn delay={140}>
          <View style={{ gap: 12 }}>
            {!finishing ? (
              <Button title="Terminar sesión" icon={<Flag size={15} color={C.bg} />} onPress={() => setFinishing(true)} />
            ) : null}
            <Collapsible open={finishing}>
              <Card>
                <P style={{ fontWeight: '600' }}>¿Qué tan dura fue?</P>
                <Small>Esfuerzo percibido (RPE) de 1 a 10. Objetivo de hoy: {session.rpeObjetivo}.</Small>
                <Scale value={rpe} onChange={setRpe} from={1} to={10} color={color} />
                <Small color={rpe ? color : C.muted}>{rpe ? RPE_TEXT[rpe] : ' '}</Small>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Label>Duración real</Label>
                  <Stepper value={minutos} onChange={setMinutos} min={5} max={180} step={5} suffix=" min" />
                </Row>
                <TextInput
                  value={notas}
                  onChangeText={setNotas}
                  placeholder="Notas (opcional): pesos, sensaciones…"
                  placeholderTextColor={C.faint}
                  multiline
                  style={{ backgroundColor: C.surface2, color: C.text, borderRadius: 12, padding: 12, minHeight: 72, fontSize: 15, borderWidth: 1, borderColor: C.border }}
                />
                <Row>
                  <Button title="Cancelar" variant="secondary" onPress={() => setFinishing(false)} style={{ flex: 1 }} />
                  <Button title="Guardar sesión" disabled={rpe == null} onPress={save} style={{ flex: 2 }} />
                </Row>
              </Card>
            </Collapsible>
          </View>
        </FadeIn>
      )}
    </Screen>
  );
}
