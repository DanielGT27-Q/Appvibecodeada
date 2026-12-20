import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Badge, Button, C, Card, H1, H2, Label, P, Row, Scale, Screen, Stepper } from '../../components/ui';
import { DISCIPLINE_INFO, LEVEL_EMOJI, LEVEL_NAMES } from '../../lib/catalog';
import { DIAS, formatShort, todayISO, weekdayOf } from '../../lib/dates';
import { useSessionFor } from '../../lib/hooks';
import { useStore } from '../../lib/store';

const RPE_TEXT: Record<number, string> = {
  1: 'Muy fácil',
  3: 'Suave',
  5: 'Moderado',
  7: 'Duro',
  8: 'Muy duro',
  9: 'Casi al límite',
  10: 'Al límite',
};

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
      <Screen>
        <P>No hay sesión planificada para este día.</P>
      </Screen>
    );
  }

  const info = DISCIPLINE_INFO[session.discipline];
  const isFuture = date > today;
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
    <Screen>
      <View style={{ gap: 6 }}>
        <Text style={{ color: info.color, fontWeight: '800' }}>
          {info.emoji} {info.nombre.toUpperCase()} · {DIAS[weekdayOf(date)]} {formatShort(date)}
        </Text>
        <H1>{session.titulo}</H1>
        <Row wrap>
          <Badge text={`${LEVEL_EMOJI[session.level]} ${LEVEL_NAMES[session.level]}`} color={C.levels[session.level]} />
          <Badge text={`⏱ ${session.minutos} min`} color={C.muted} />
          <Badge text={`RPE objetivo ${session.rpeObjetivo}/10`} color={C.muted} />
          {session.expres ? <Badge text="Exprés" color={C.warn} /> : null}
        </Row>
        <P muted>{session.enfoque}</P>
      </View>

      {session.notas.length ? (
        <Card accent={C.warn}>
          {session.notas.map((n) => (
            <P key={n} style={{ fontSize: 14 }}>
              • {n}
            </P>
          ))}
        </Card>
      ) : null}

      {session.bloques.map((b, i) => (
        <Pressable
          key={`${b.nombre}-${i}`}
          disabled={!!existing || isFuture}
          onPress={() => setDone((d) => {
            const copy = [...d];
            copy[i] = !copy[i];
            return copy;
          })}
        >
          <Card style={{ opacity: done[i] ? 0.55 : 1 }}>
            <Row style={{ alignItems: 'flex-start' }}>
              <View
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 12,
                  borderWidth: 2,
                  borderColor: done[i] ? C.ok : C.border,
                  backgroundColor: done[i] ? C.ok : 'transparent',
                  marginTop: 2,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {done[i] ? <Text style={{ color: C.bg, fontWeight: '900', fontSize: 12 }}>✓</Text> : null}
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <H2 style={{ fontSize: 16, flex: 1 }}>{b.nombre}</H2>
                  <P muted style={{ fontSize: 13 }}>
                    {b.min} min
                  </P>
                </Row>
                {b.series || b.reps ? (
                  <P style={{ color: info.color, fontWeight: '700' }}>
                    {[b.series ? `${b.series} ${b.reps ? 'series' : 'rondas'}` : null, b.reps ? `× ${b.reps}` : null, b.descanso ? `· descanso ${b.descanso}` : null]
                      .filter(Boolean)
                      .join(' ')}
                  </P>
                ) : null}
                {b.detalle ? <P muted>{b.detalle}</P> : null}
              </View>
            </Row>
          </Card>
        </Pressable>
      ))}

      {session.avisos.length ? (
        <Card>
          <Label>Seguridad</Label>
          {session.avisos.map((a) => (
            <P key={a} muted style={{ fontSize: 14 }}>
              ⚠️ {a}
            </P>
          ))}
        </Card>
      ) : null}

      {existing ? (
        <Card accent={C.ok}>
          <H2>✓ Sesión registrada</H2>
          <P muted>
            {existing.minutos} min · RPE {existing.rpe}/10 · {existing.bloquesHechos}/{existing.bloquesTotal} bloques
          </P>
          {existing.notas ? <P muted>“{existing.notas}”</P> : null}
          <Button title="Borrar registro" variant="danger" onPress={() => deleteLog(existing.id)} />
        </Card>
      ) : isFuture ? (
        <Card>
          <P muted>Podrás registrar esta sesión el día que te toque.</P>
        </Card>
      ) : !finishing ? (
        <Button title={`Terminar sesión (${doneCount}/${session.bloques.length} bloques)`} onPress={() => setFinishing(true)} />
      ) : (
        <Card>
          <H2>¿Qué tan dura fue? (RPE)</H2>
          <Scale value={rpe} onChange={setRpe} from={1} to={10} />
          {rpe ? (
            <P style={{ color: C.accent, fontWeight: '700' }}>
              {RPE_TEXT[rpe] ?? RPE_TEXT[rpe - 1] ?? ''} · objetivo {session.rpeObjetivo}
            </P>
          ) : null}
          <Row style={{ justifyContent: 'space-between' }}>
            <Label>Duración real</Label>
            <Stepper value={minutos} onChange={setMinutos} min={5} max={180} step={5} suffix=" min" />
          </Row>
          <TextInput
            value={notas}
            onChangeText={setNotas}
            placeholder="Notas (opcional): pesos, sensaciones…"
            placeholderTextColor="#5C6370"
            multiline
            style={{ backgroundColor: C.cardAlt, color: C.text, borderRadius: 10, padding: 12, minHeight: 70, fontSize: 15 }}
          />
          <Button title="Guardar sesión" disabled={rpe == null} onPress={save} />
        </Card>
      )}
    </Screen>
  );
}
