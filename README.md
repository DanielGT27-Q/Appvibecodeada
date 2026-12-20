# Ritmo 🏃🏋️💥⚡

App móvil de entrenamiento que adapta las rutinas de **cardio, fuerza, potencia y velocidad** a cada persona y a su **carga académica y laboral**.

Hecha con **Expo (React Native) + TypeScript + Expo Router**. Por ahora funciona 100% sin conexión: los datos se guardan en el teléfono con AsyncStorage.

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

> 💡 Windows Firewall puede preguntar si permites a Node.js en redes privadas. Acepta.
> 💡 Como el proyecto está en OneDrive, si `npm install` falla o va lento, pausa la sincronización de OneDrive mientras instala, o mueve el proyecto a una carpeta fuera de OneDrive (por ejemplo, `C:\dev\Appvibecodeada`).

### Otros comandos

```powershell
npm test            # pruebas del motor de personalización
npm run typecheck   # verificación de tipos (TypeScript)
```

---

## Qué hace

- **Onboarding** (4 pasos): experiencia, tiempo en 5 km, objetivos, sesiones por semana, minutos máximos por sesión y **semana tipo** (qué días puedes entrenar y cuántas horas de clase, estudio o trabajo tienes cada día).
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
│   └── sesion/[fecha].tsx  # Detalle y registro de una sesión
├── components/             # UI reutilizable
└── lib/
    ├── catalog.ts          # Rutinas (4 disciplinas × 4 niveles)
    ├── engine.ts           # Motor de personalización ⭐
    ├── store.tsx           # Estado global + persistencia (AsyncStorage)
    ├── dates.ts
    └── types.ts
scripts/test-engine.ts      # Pruebas del motor
```

## Siguientes pasos sugeridos

1. **Backend y cuentas** con Supabase (PostgreSQL + Auth), para sincronizar entre dispositivos.
2. **Calendario**: leer Google Calendar u Outlook para detectar parciales y entregas automáticamente.
3. **Wearables**: HealthKit (iOS) y Health Connect (Android) para sueño y HRV. Requieren un *development build* (`eas build --profile development`), porque Expo Go no los incluye.
4. **Notificaciones** con recordatorios de check-in y de sesión (expo-notifications).
5. **ML**: con datos reales, predecir la adherencia y ajustar la progresión (Python + scikit-learn).
6. **Publicar**: `npx eas-cli@latest build` compila para Android e iOS en la nube, sin necesidad de un Mac.

> ⚠️ Ritmo es una guía general y no reemplaza a un profesional de la salud.
