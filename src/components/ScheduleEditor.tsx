import { Briefcase, GraduationCap, MapPin, Monitor, Plus, X, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { DIAS } from '../lib/dates';
import { busyHours, formatHora, formatRango, fromMin, LUGARES, lugarOf, toMin } from '../lib/time';
import type { DayAvailability, Lugar } from '../lib/types';
import { C, R } from '../theme';
import { Collapsible, PressableScale } from './anim';
import { Button, IconButton, Label, Row, Small, TimeStepper } from './ui';

const LUGAR_ICON: Record<Lugar, LucideIcon> = { universidad: GraduationCap, trabajo: Briefcase, virtual: Monitor, otro: MapPin };
const ORDEN: Lugar[] = ['universidad', 'trabajo', 'virtual', 'otro'];

/** Editor del horario semanal fijo (clases, trabajo). Toca el ícono de un bloque para cambiar dónde ocurre. */
export function ScheduleEditor({
  semana,
  set,
  lugarDefecto = 'universidad',
}: {
  semana: DayAvailability[];
  set: (s: DayAvailability[]) => void;
  lugarDefecto?: Lugar;
}) {
  const [adding, setAdding] = useState<number | null>(null);
  const [ini, setIni] = useState(7 * 60);
  const [fin, setFin] = useState(9 * 60);
  const [titulo, setTitulo] = useState('');

  const update = (i: number, patch: Partial<DayAvailability>) => set(semana.map((d, j) => (j === i ? { ...d, ...patch } : d)));

  const add = (i: number) => {
    if (fin <= ini) return;
    const bloques = [...(semana[i].bloques ?? []), { inicio: fromMin(ini), fin: fromMin(fin), titulo: titulo.trim() || undefined }].sort(
      (a, b) => (a.inicio < b.inicio ? -1 : 1),
    );
    update(i, { bloques, horasOcupadas: busyHours(bloques) });
    setTitulo('');
    setAdding(null);
  };

  return (
    <View style={{ borderRadius: R.md, borderWidth: 1, borderColor: C.border, overflow: 'hidden' }}>
      {semana.map((d, i) => {
        const bloques = d.bloques;
        return (
          <View key={DIAS[i]} style={{ padding: 14, gap: 10, backgroundColor: C.surface2, borderTopWidth: i ? 1 : 0, borderTopColor: C.border }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View>
                <Text style={{ color: C.text, fontWeight: '600', fontSize: 15 }}>{DIAS[i]}</Text>
                <Small style={{ fontSize: 12 }}>
                  {bloques === undefined
                    ? `Sin horario · ${d.horasOcupadas} h ocupadas (aprox.)`
                    : bloques.length
                      ? `${busyHours(bloques)} h ocupadas`
                      : 'Libre todo el día'}
                </Small>
              </View>
              <IconButton
                onPress={() => {
                  setAdding(adding === i ? null : i);
                  const last = bloques?.[bloques.length - 1];
                  const start = last ? toMin(last.fin) : 7 * 60;
                  setIni(Math.min(22 * 60, start));
                  setFin(Math.min(23 * 60 + 30, start + 90));
                }}
              >
                <Plus size={16} color={C.text} />
              </IconButton>
            </Row>

            {bloques?.length ? (
              <Row wrap gap={6}>
                {bloques.map((b, j) => (
                  <View
                    key={`${b.inicio}-${j}`}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 6,
                      paddingVertical: 5,
                      paddingLeft: 10,
                      paddingRight: 4,
                      borderRadius: R.pill,
                      backgroundColor: C.surface3,
                    }}
                  >
                    <PressableScale
                      scaleTo={0.85}
                      onPress={() => {
                        const cur = lugarOf(b, lugarDefecto);
                        const next = ORDEN[(ORDEN.indexOf(cur) + 1) % ORDEN.length];
                        update(i, { bloques: bloques.map((x, k) => (k === j ? { ...x, lugar: next } : x)) });
                      }}
                    >
                      {(() => {
                        const L = lugarOf(b, lugarDefecto);
                        const Icon = LUGAR_ICON[L];
                        return (
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingRight: 2 }}>
                            <Icon size={12} color={L === 'virtual' || L === 'otro' ? C.muted : C.text} />
                            <Text style={{ color: C.muted, fontSize: 11 }}>{LUGARES.find((x) => x.id === L)?.nombre}</Text>
                          </View>
                        );
                      })()}
                    </PressableScale>
                    <Text style={{ color: C.text, fontSize: 12, fontWeight: '500' }}>
                      {formatRango(b.inicio, b.fin)}
                      {b.titulo ? <Text style={{ color: C.muted }}> · {b.titulo}</Text> : null}
                    </Text>
                    <PressableScale
                      scaleTo={0.85}
                      onPress={() => {
                        const nb = bloques.filter((_, k) => k !== j);
                        update(i, { bloques: nb, horasOcupadas: busyHours(nb) });
                      }}
                    >
                      <View style={{ padding: 3 }}>
                        <X size={12} color={C.muted} />
                      </View>
                    </PressableScale>
                  </View>
                ))}
              </Row>
            ) : null}

            <Collapsible open={adding === i}>
              <View style={{ gap: 10, paddingTop: 4 }}>
                <Row wrap gap={16}>
                  <View style={{ gap: 6 }}>
                    <Label>Desde</Label>
                    <TimeStepper value={ini} onChange={setIni} step={15} min={4 * 60} max={23 * 60} format={(v) => formatHora(fromMin(v))} />
                  </View>
                  <View style={{ gap: 6 }}>
                    <Label>Hasta</Label>
                    <TimeStepper value={fin} onChange={setFin} step={15} min={ini + 15} max={24 * 60} format={(v) => formatHora(fromMin(v))} />
                  </View>
                </Row>
                <TextInput
                  value={titulo}
                  onChangeText={setTitulo}
                  placeholder="Nombre (opcional): Cálculo, trabajo…"
                  placeholderTextColor={C.faint}
                  style={{ backgroundColor: C.surface, color: C.text, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, borderWidth: 1, borderColor: C.border }}
                />
                <Row>
                  <Button title="Cancelar" variant="secondary" onPress={() => setAdding(null)} style={{ flex: 1 }} />
                  <Button title="Agregar bloque" onPress={() => add(i)} disabled={fin <= ini} style={{ flex: 2 }} />
                </Row>
              </View>
            </Collapsible>
          </View>
        );
      })}
    </View>
  );
}
