import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { Bell, CalendarDays, Check, FileUp, ImageUp, Link2, RefreshCw, Trash2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, TextInput, View } from 'react-native';
import { FadeIn } from '../components/anim';
import { Header } from '../components/Header';
import { ScheduleEditor } from '../components/ScheduleEditor';
import { Button, Card, Chip, Columns, Label, Row, Screen, Small, Stepper, TimeStepper, Toggle } from '../components/ui';
import { importIcsText, syncFromUrl } from '../lib/calendarSync';
import { formatShort } from '../lib/dates';
import { ensurePermission, notificationsNote, sendTest } from '../lib/notifications';
import { useStore } from '../lib/store';
import { busyHours, DEFAULT_HORARIO, formatHora, fromMin, MOMENTOS, toMin } from '../lib/time';
import type { DayAvailability, Horario } from '../lib/types';
import { horarioDesdeImagen, visionDisponible } from '../lib/vision';
import { C } from '../theme';

type Status = { tipo: 'ok' | 'error' | 'info'; texto: string } | null;

export default function HorarioScreen() {
  const { state, saveProfile, setCalendario, setRecordatorios } = useStore();
  const p = state.profile;
  const [semana, setSemana] = useState<DayAvailability[]>(p?.semana ?? []);
  const [horario, setHorario] = useState<Horario>(p?.horario ?? DEFAULT_HORARIO);
  const [url, setUrl] = useState(state.calendario?.url ?? '');
  const [busy, setBusy] = useState<'link' | 'file' | 'image' | null>(null);
  const [calStatus, setCalStatus] = useState<Status>(null);
  const [imgStatus, setImgStatus] = useState<Status>(null);
  const [notifStatus, setNotifStatus] = useState<Status>(null);
  const [dirty, setDirty] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (p && !dirty) {
      setSemana(p.semana);
      setHorario(p.horario ?? DEFAULT_HORARIO);
    }
  }, [p, dirty]);

  if (!p) return null;

  const setSemanaDirty = (s: DayAvailability[]) => {
    setSemana(s);
    setDirty(true);
  };
  const setHorarioDirty = (h: Horario) => {
    setHorario(h);
    setDirty(true);
  };

  const save = () => {
    saveProfile({ ...p, semana, horario });
    setDirty(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 1600);
  };

  const sync = async () => {
    setBusy('link');
    setCalStatus(null);
    try {
      const cal = await syncFromUrl(url);
      setCalendario(cal);
      setCalStatus({ tipo: 'ok', texto: `Calendario sincronizado: ${cal.totalEventos} eventos en las próximas semanas.` });
    } catch (e) {
      setCalStatus({ tipo: 'error', texto: e instanceof Error ? e.message : 'No se pudo sincronizar.' });
    } finally {
      setBusy(null);
    }
  };

  const uploadIcs = async () => {
    setBusy('file');
    setCalStatus(null);
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: ['text/calendar', '.ics', 'application/octet-stream', '*/*'], copyToCacheDirectory: true });
      if (res.canceled) return;
      const asset = res.assets[0];
      const text = asset.file ? await asset.file.text() : await (await fetch(asset.uri)).text();
      const cal = importIcsText(text, 'archivo');
      setCalendario(cal);
      setCalStatus({ tipo: 'ok', texto: `Archivo importado: ${cal.totalEventos} eventos en las próximas semanas.` });
    } catch (e) {
      setCalStatus({ tipo: 'error', texto: e instanceof Error ? e.message : 'No se pudo leer el archivo.' });
    } finally {
      setBusy(null);
    }
  };

  const fromScreenshot = async () => {
    setImgStatus(null);
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], base64: true, quality: 0.8 });
    if (res.canceled) return;
    const a = res.assets[0];
    let data = a.base64 ?? null;
    let mime = a.mimeType ?? 'image/jpeg';
    if (!data && a.uri.startsWith('data:')) {
      const m = /^data:([^;]+);base64,(.*)$/.exec(a.uri);
      if (m) {
        mime = m[1];
        data = m[2];
      }
    }
    if (!data) {
      setImgStatus({ tipo: 'error', texto: 'No se pudo leer la imagen.' });
      return;
    }
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(mime)) mime = 'image/jpeg';
    setBusy('image');
    try {
      const bloques = await horarioDesdeImagen(data, mime);
      if (!bloques.length) {
        setImgStatus({ tipo: 'error', texto: 'No encontramos un horario en la imagen. Prueba con una captura más nítida.' });
        return;
      }
      setSemanaDirty(
        semana.map((d, i) => {
          const b = bloques.filter((x) => x.dia === i).map(({ inicio, fin, titulo }) => ({ inicio, fin, titulo }));
          return { ...d, bloques: b, horasOcupadas: busyHours(b) };
        }),
      );
      setImgStatus({ tipo: 'ok', texto: `Encontramos ${bloques.length} bloques. Revísalos en "Horario semanal" y guarda.` });
    } catch (e) {
      setImgStatus({ tipo: 'error', texto: e instanceof Error ? e.message : 'No se pudo analizar la imagen.' });
    } finally {
      setBusy(null);
    }
  };

  const toggleReminders = async (v: boolean) => {
    setNotifStatus(null);
    if (v) {
      const ok = await ensurePermission();
      if (!ok) {
        setNotifStatus({ tipo: 'error', texto: 'No hay permiso para mostrar notificaciones. Actívalo en los ajustes del sistema o del navegador.' });
        return;
      }
    }
    setRecordatorios({ ...state.recordatorios, activos: v });
  };

  const cal = state.calendario;
  const ventanaIni = toMin(horario.ventanaInicio);
  const ventanaFin = toMin(horario.ventanaFin);

  return (
    <Screen>
      <Header title="Horario" status="De aquí salen las horas de tus entrenamientos" />

      <Columns
        left={
          <>
            <FadeIn delay={40}>
              <Card>
                <Row gap={10}>
                  <CalendarDays size={18} color={C.text} />
                  <Text style={{ color: C.text, fontSize: 16, fontWeight: '600' }}>Google Calendar</Text>
                </Row>
                <Small>
                  En Google Calendar (en el computador) ve a Configuración, elige tu calendario y copia la "Dirección secreta en formato
                  iCal". Pégala aquí. Funciona también con Outlook y Apple Calendar.
                </Small>
                <TextInput
                  value={url}
                  onChangeText={setUrl}
                  autoCapitalize="none"
                  autoCorrect={false}
                  placeholder="https://calendar.google.com/calendar/ical/…/basic.ics"
                  placeholderTextColor={C.faint}
                  style={{ backgroundColor: C.surface2, color: C.text, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, borderWidth: 1, borderColor: C.border }}
                />
                <Row wrap>
                  <Button
                    title={busy === 'link' ? 'Sincronizando…' : 'Sincronizar'}
                    icon={busy === 'link' ? <ActivityIndicator size="small" color={C.bg} /> : <Link2 size={15} color={C.bg} />}
                    onPress={sync}
                    disabled={!url.trim() || !!busy}
                    style={{ flexGrow: 1 }}
                  />
                  <Button
                    title={busy === 'file' ? 'Leyendo…' : 'Subir archivo .ics'}
                    variant="secondary"
                    icon={<FileUp size={15} color={C.text} />}
                    onPress={uploadIcs}
                    disabled={!!busy}
                    style={{ flexGrow: 1 }}
                  />
                </Row>
                <StatusLine s={calStatus} />
                {cal ? (
                  <View style={{ backgroundColor: C.surface2, borderRadius: 12, padding: 12, gap: 8, borderWidth: 1, borderColor: C.border }}>
                    <Row style={{ justifyContent: 'space-between' }}>
                      <Row gap={8}>
                        <Check size={14} color={C.ok} />
                        <Small color={C.text}>
                          {cal.fuente === 'enlace' ? 'Enlace sincronizado' : 'Archivo importado'} el {formatShort(cal.importadoEn)}
                        </Small>
                      </Row>
                      <Row gap={4}>
                        {cal.fuente === 'enlace' ? (
                          <Button title="" variant="ghost" icon={<RefreshCw size={15} color={C.muted} />} onPress={sync} />
                        ) : null}
                        <Button title="" variant="ghost" icon={<Trash2 size={15} color={C.muted} />} onPress={() => setCalendario(null)} />
                      </Row>
                    </Row>
                    <Small style={{ fontSize: 12 }}>
                      {cal.totalEventos} eventos entre el {formatShort(cal.desde)} y el {formatShort(cal.hasta)}
                      {cal.alertas.length ? ` · ${cal.alertas.length} posibles parciales o entregas` : ''}
                      {cal.fuente === 'enlace' ? ' · se actualiza al abrir la app cada día' : ''}
                    </Small>
                  </View>
                ) : null}
              </Card>
            </FadeIn>

            <FadeIn delay={80}>
              <Card>
                <Row gap={10}>
                  <ImageUp size={18} color={C.text} />
                  <Text style={{ color: C.text, fontSize: 16, fontWeight: '600' }}>Desde una captura</Text>
                </Row>
                <Small>Sube una captura de tu horario de clases o de turnos. La IA lo convierte en bloques que puedes revisar antes de guardar.</Small>
                <Button
                  title={busy === 'image' ? 'Analizando la imagen…' : 'Elegir captura'}
                  variant="secondary"
                  icon={busy === 'image' ? <ActivityIndicator size="small" color={C.text} /> : <ImageUp size={15} color={C.text} />}
                  onPress={fromScreenshot}
                  disabled={!visionDisponible || !!busy}
                />
                {!visionDisponible ? (
                  <Small style={{ fontSize: 12 }}>
                    Para activarla, crea un archivo .env en la carpeta del proyecto con EXPO_PUBLIC_ANTHROPIC_API_KEY=tu_clave y reinicia
                    npx expo start.
                  </Small>
                ) : null}
                <StatusLine s={imgStatus} />
              </Card>
            </FadeIn>

            <FadeIn delay={120}>
              <Card>
                <Label>Horario semanal fijo</Label>
                <Small>Clases, trabajo y otros compromisos que se repiten cada semana. Se suman a los eventos de tu calendario.</Small>
                <ScheduleEditor semana={semana} set={setSemanaDirty} />
              </Card>
            </FadeIn>
          </>
        }
        right={
          <>
            <FadeIn delay={60}>
              <Card>
                <Label>Cuándo prefieres entrenar</Label>
                <Row wrap gap={6}>
                  {MOMENTOS.map((m) => (
                    <Chip key={m.id} label={m.nombre} selected={horario.preferencia === m.id} onPress={() => setHorarioDirty({ ...horario, preferencia: m.id })} />
                  ))}
                </Row>
                <Row style={{ justifyContent: 'space-between' }} wrap>
                  <Small>Desde</Small>
                  <TimeStepper
                    value={ventanaIni}
                    onChange={(v) => setHorarioDirty({ ...horario, ventanaInicio: fromMin(v) })}
                    min={4 * 60}
                    max={ventanaFin - 60}
                    format={(v) => formatHora(fromMin(v))}
                  />
                </Row>
                <Row style={{ justifyContent: 'space-between' }} wrap>
                  <Small>Hasta</Small>
                  <TimeStepper
                    value={ventanaFin}
                    onChange={(v) => setHorarioDirty({ ...horario, ventanaFin: fromMin(v) })}
                    min={ventanaIni + 60}
                    max={24 * 60}
                    format={(v) => formatHora(fromMin(Math.min(v, 23 * 60 + 59)))}
                  />
                </Row>
                <Row style={{ justifyContent: 'space-between' }} wrap>
                  <View style={{ flex: 1, minWidth: 140 }}>
                    <Small>Margen antes y después</Small>
                    <Small style={{ fontSize: 11, color: C.faint }}>Desplazamiento, cambiarse, ducha</Small>
                  </View>
                  <Stepper value={horario.margen} onChange={(v) => setHorarioDirty({ ...horario, margen: v })} min={0} max={60} step={5} suffix=" min" />
                </Row>
              </Card>
            </FadeIn>

            <FadeIn delay={100}>
              <Card>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Row gap={10}>
                    <Bell size={18} color={C.text} />
                    <Text style={{ color: C.text, fontSize: 16, fontWeight: '600' }}>Recordatorios</Text>
                  </Row>
                  <Toggle value={state.recordatorios.activos} onChange={toggleReminders} />
                </Row>
                <Small>Te avisamos antes de cada sesión programada. {notificationsNote}</Small>
                <Row wrap gap={6}>
                  {[10, 15, 30, 60].map((m) => (
                    <Chip
                      key={m}
                      label={m === 60 ? '1 h antes' : `${m} min antes`}
                      selected={state.recordatorios.minutosAntes === m}
                      onPress={() => setRecordatorios({ ...state.recordatorios, minutosAntes: m })}
                    />
                  ))}
                </Row>
                <Button
                  title="Enviar aviso de prueba"
                  variant="secondary"
                  onPress={async () => {
                    const ok = await sendTest('Ritmo', 'Así te avisaremos antes de cada entrenamiento.');
                    setNotifStatus(ok ? { tipo: 'ok', texto: 'Aviso enviado.' } : { tipo: 'error', texto: 'No hay permiso para mostrar notificaciones.' });
                  }}
                />
                <StatusLine s={notifStatus} />
              </Card>
            </FadeIn>

            <FadeIn delay={140}>
              <View style={{ gap: 10 }}>
                <Button title={saved ? 'Guardado' : dirty ? 'Guardar horario' : 'Sin cambios'} onPress={save} disabled={!dirty && !saved} />
                <Button title="Ver mi semana" variant="secondary" onPress={() => router.push('/semana')} />
              </View>
            </FadeIn>
          </>
        }
      />
    </Screen>
  );
}

function StatusLine({ s }: { s: Status }) {
  if (!s) return null;
  const color = s.tipo === 'ok' ? C.ok : s.tipo === 'error' ? C.danger : C.muted;
  return <Small color={color}>{s.texto}</Small>;
}
