# Ritmo

App móvil de entrenamiento que adapta las rutinas de **cardio, fuerza, potencia y velocidad** a cada persona y a su **carga académica y laboral**.

Hecha con **Expo (React Native) + TypeScript + Expo Router**, con íconos de `lucide-react-native` y gráficos en `react-native-svg`. Por ahora funciona 100% sin conexión: los datos se guardan en el teléfono con AsyncStorage.

---

## Cómo correrla en tu PC (Windows)

### 1. Requisitos (una sola vez)

- **Node.js LTS** (22 o superior): <https://nodejs.org>. Para comprobarlo, abre una terminal y ejecuta `node -v`.
- **Expo Go** en tu celular (Play Store / App Store), si quieres probarla en el teléfono.

### 2. Instalar dependencias

Abre una terminal (PowerShell o la de VS Code) dentro de la carpeta del proyecto:

```powershell
cd C:\Users\xdani\OneDrive\Documentos\GitHub\Appvibecodeada
npm install
```

### 3. Arrancar

```powershell
npx expo start
```

Aparece un código QR en la terminal. Desde ahí tienes tres opciones:

| Dónde | Cómo |
|---|---|
| **Celular** | Abre Expo Go y escanea el QR (en iPhone se escanea con la cámara). El PC y el celular deben estar en la **misma red Wi-Fi**. |
| **Navegador** | Presiona `w` en la terminal y se abre en `http://localhost:8081`. |
| **Emulador Android** | Con Android Studio y un emulador abierto, presiona `a`. |

Si el celular no conecta (por ejemplo, en la red de la universidad, que suele bloquear estas conexiones), usa:

```powershell
npx expo start --tunnel
```

> Windows Firewall puede preguntar si permites a Node.js en redes privadas. Acepta.
> Como el proyecto está en OneDrive, si `npm install` falla o va lento, pausa la sincronización de OneDrive mientras instala, o mueve el proyecto a una carpeta fuera de OneDrive (por ejemplo, `C:\dev\Appvibecodeada`).

### Otros comandos

```powershell
npm test            # pruebas del motor de personalización
npm run typecheck   # verificación de tipos (TypeScript)
```

---

## Horario, Google Calendar y recordatorios

En **Semana → Horario** (o **Perfil → Configurar horario**):

1. **Google Calendar**: en Google Calendar desde el computador, ve a Configuración → elige tu calendario → *Integrar el calendario* → copia la **Dirección secreta en formato iCal** y pégala en la app. En el celular se sincroniza directo y se vuelve a leer una vez al día. En la versión web el navegador bloquea esa descarga: abre el enlace en otra pestaña (se descarga un `.ics`) y súbelo con **Subir archivo .ics**. También funciona con Outlook y Apple Calendar.
   - Lee eventos recurrentes, excepciones y cambios de hora. Los eventos de día completo no ocupan horas.
   - Si encuentra "Parcial", "Examen", "Quiz", "Entrega"…, la vista Semana propone marcarla como semana de exámenes.
2. **Captura de tu horario**: la IA (API de Claude) convierte la imagen en bloques que revisas antes de guardar. La llamada pasa por **tu servidor** (`src/app/api/horario+api.ts`): la clave nunca llega a la app ni a la página. Ver "Clave de la API (lectura de capturas)" abajo.
3. **Horario semanal fijo**: agrega o borra bloques a mano (clases, trabajo).
4. **Recalcular horas de entrenamiento**: eliges cuándo prefieres entrenar (mañana, mediodía, tarde o noche), **dónde entrenas** (cerca de casa, en la universidad o cerca del trabajo) y **cuánto tardas** de casa a la U y al trabajo. Una vista previa muestra la hora actual → la nueva de cada sesión de los próximos 7 días antes de aplicar. En Semana hay un selector rápido Mañana / Mediodía / Tarde / Noche.
   - Cada bloque del horario tiene un lugar (Universidad, Trabajo, Virtual, Otro). Se deduce del nombre ("Turno en la oficina" → Trabajo, "Clase por Zoom" → Virtual) y se cambia tocando su ícono.
   - Los trayectos se suman antes y después de cada compromiso. Si dos clases quedan tan cerca que no da para ir y volver, el hueco entre ellas no se usa (salvo que entrenes en la U). En el calendario los trayectos se ven como un borde punteado.
5. **Mover sesiones a mano**: en el calendario de escritorio arrastra un entrenamiento arriba o abajo para cambiar la hora (de 15 en 15 min) y hacia los lados para cambiar de día. Mientras arrastras se ve la nueva hora; si choca con una clase, su trayecto o el margen, el bloque se pone rojo y al soltarlo vuelve a su sitio con el motivo. Las sesiones movidas llevan una chincheta, se respetan al recalcular y se pueden devolver a la hora automática desde su panel (o todas a la vez en Horario). En el celular, despliega la sesión y usa "Cambiar hora".
6. **Recordatorios**: un aviso 10, 15, 30 o 60 min antes de cada sesión. En el celular llegan aunque la app esté cerrada (funcionan en Expo Go); en la web sólo con la pestaña abierta.

El motor busca para cada sesión el hueco libre más cercano a tu momento preferido. Si el hueco es corto, recorta la sesión; si un día no tiene al menos 20 min libres, no programa nada ese día.

## Clave de la API (lectura de capturas)

La clave vive **sólo en el servidor** como `ANTHROPIC_API_KEY` (sin el prefijo `EXPO_PUBLIC_`, así que no se mete en la app). La app manda la captura a `/api/horario` y recibe sólo los bloques. El servidor además limita el tamaño de la imagen (~5 MB) y el número de capturas por persona (8 cada 10 min).

**En tu PC (desarrollo)** — en `.env`:
```
ANTHROPIC_API_KEY=sk-ant-...
```
y `npx expo start -c`. El propio servidor de Expo atiende `/api/horario`.

**Publicar la web con la API** (EAS Hosting):
```powershell
eas env:set --name ANTHROPIC_API_KEY --value sk-ant-... --environment production --visibility sensitive
npx expo export --platform web -c
eas deploy --prod --environment production
```
Si cambias la clave, vuelve a exportar y desplegar (los despliegues son inmutables).

**APK**: el APK no tiene servidor propio; usa el de tu web. En `eas.json` cambia `EXPO_PUBLIC_API_URL` por la dirección que te dio `eas deploy` (por ejemplo `https://ritmo.expo.app`) y compila con `eas build -p android --profile preview`. Esa dirección no es un secreto.

Recomendado: en console.anthropic.com pon un **límite de gasto mensual** y no actives la recarga automática.

## Qué hace

- **Onboarding** (4 pasos): experiencia, tiempo en 5 km, objetivos, sesiones por semana, minutos máximos por sesión y **semana tipo** (qué días puedes entrenar y cuántas horas de clase, estudio o trabajo tienes cada día).
- **Calendario semanal**: en escritorio es una cuadrícula de 7 columnas con bloques de entrenamiento; al hacer clic en un bloque se despliega abajo la rutina completa. En móvil es una agenda vertical y cada bloque se despliega en su lugar.
- **Diseño**: oscuro y minimalista, con anillos de progreso por disciplina, barra lateral en escritorio (≥ 900 px) y barra inferior en móvil. Animaciones de entrada, despliegue y presión con la API `Animated` de React Native.
- **Plan semanal automático**:
  - Reparte las sesiones según tus objetivos (el principal pesa el doble).
  - Pone las sesiones más exigentes en los días con menos horas ocupadas.
  - Evita dos días seguidos de piernas o de alta intensidad, y nunca pone sprints o potencia el día después de pierna.
  - En días de 8 h ocupadas recorta la sesión, y en días de 10 h o más la deja en versión exprés (≤ 25 min).
  - Interruptores para **semana de exámenes** (menos sesiones, −30% de volumen, sin Modo Diablo) y **semana pesada**.
- **Check-in diario** (sueño, energía, dolor y estrés): con ese puntaje se mantiene la sesión, se baja un nivel o se cambia por recuperación activa.
- **Velocidades personalizadas** en la trotadora, calculadas desde tu tiempo en 5 km.
- **Registro de sesiones** con RPE (esfuerzo de 1 a 10), duración y bloques completados.
- **Progreso**: ACWR (relación entre la carga aguda y la crónica, para prevenir lesiones), carga semanal, niveles e historial.
- **Progresión automática**: sugiere subir de nivel tras 4 sesiones completas y cómodas en unas 2 semanas, o bajar si las últimas 2 fueron al límite.

## Estructura

```
src/
├── app/                    # Pantallas (Expo Router: cada archivo es una ruta)
│   ├── _layout.tsx         # Navegación raíz + proveedor de estado
│   ├── index.tsx           # Redirige a onboarding u hoy
│   ├── onboarding.tsx
│   ├── (tabs)/             # Hoy · Semana · Progreso · Perfil
│   ├── api/horario+api.ts  # Servidor: lee capturas con la API de Claude (guarda la clave)
│   └── sesion/[fecha].tsx  # Detalle y registro de una sesión
├── components/
│   ├── WeekCalendar.tsx    # Calendario con eje de horas (escritorio) y agenda (móvil)
│   ├── ScheduleEditor.tsx  # Editor del horario semanal fijo
│   ├── ReminderSync.tsx    # Reprograma recordatorios y resincroniza el calendario
│   ├── RoutineDetail.tsx   # Rutina completa como línea de tiempo
│   ├── Ring.tsx            # Anillo de progreso (SVG animado)
│   ├── anim.tsx            # FadeIn, Collapsible, PressableScale, Rotate
│   └── ui.tsx              # Componentes base y layout responsivo
├── theme.ts                # Colores y constantes de diseño
└── lib/
    ├── catalog.ts          # Rutinas (4 disciplinas × 4 niveles)
    ├── engine.ts           # Motor de personalización (incluye asignación de horas)
    ├── time.ts             # Huecos libres y búsqueda de la mejor hora
    ├── ics.ts              # Lector de calendarios iCal (.ics)
    ├── vision.ts           # Cliente: envía la captura a /api/horario
    ├── visionCore.ts       # Prompt, llamada a Claude y validación (lo usa el servidor)
    ├── reminders.ts        # Qué avisar y cuándo
    ├── notifications.ts    # Avisos en web (navegador)
    ├── notifications.native.ts # Avisos en iOS/Android (expo-notifications)
    ├── store.tsx           # Estado global + persistencia (AsyncStorage)
    ├── dates.ts
    └── types.ts
scripts/test-engine.ts      # Pruebas del motor
```

## Siguientes pasos sugeridos

1. **Backend y cuentas** con Supabase (PostgreSQL + Auth), para sincronizar entre dispositivos.
2. **Google Calendar con inicio de sesión (OAuth)** en lugar del enlace secreto, para no tener que copiar el enlace.
3. **Wearables**: HealthKit (iOS) y Health Connect (Android) para sueño y HRV. Requieren un *development build* (`eas build --profile development`), porque Expo Go no los incluye.
4. **Notificación de check-in** por la mañana.
5. **ML**: con datos reales, predecir la adherencia y ajustar la progresión (Python + scikit-learn).
6. **Publicar**: `npx eas-cli@latest build` compila para Android e iOS en la nube, sin necesidad de un Mac.

> Ritmo es una guía general y no reemplaza a un profesional de la salud.
