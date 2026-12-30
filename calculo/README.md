# Cuanti 3.0

[Practicar en Cuanti](https://gads4532.github.io/Finanzas-personales/calculo/)

La **Ruta de cálculo** tiene 30 unidades y 268 temas. Empieza con cantidades, operaciones y fracciones. Después trabaja propiedades, factorización, ecuaciones, trigonometría, funciones, límites, derivadas, integrales y series. Las unidades avanzadas incluyen varias variables, campos vectoriales, ecuaciones diferenciales, Laplace y Fourier.

Resuelve un ejercicio o elige **No sé cómo empezar**. Cuanti muestra el resultado, los pasos y la propiedad que los justifica. Luego ofrece otro ejercicio del mismo tema. Con dos aciertos seguidos queda completado. El botón **Continuar** te lleva al primer tema pendiente de la ruta. Siempre puedes buscar y elegir otro tema.

En respuestas numéricas puedes usar punto, coma o una fracción como `3/4`. Tienes botones para el signo y las fracciones, además de una pizarra táctil. En las preguntas de selección elige la opción que satisface todas las condiciones.

## Cuenta y progreso

Puedes practicar sin cuenta. Tus avances quedan en el almacenamiento local del navegador o la app. Si borras ese almacenamiento perderás los datos que solo existan allí.

En **Cuenta → Crear cuenta**, confirma tu correo y vuelve a Cuanti para iniciar sesión. El servicio de correo predeterminado de Supabase admite únicamente direcciones del equipo del proyecto. El registro para otras direcciones requiere configurar un proveedor SMTP.

Al iniciar sesión se sincronizan los avances con el proyecto Cuanti de Supabase. **Combinar mi progreso** incorpora el historial previo sin cuenta desde este dispositivo con tu confirmación. Las marcas se conservan por máximo al combinar. Las nuevas prácticas sin conexión se sincronizan al volver a tener red. Espera a ver **Guardado en la nube** antes de borrar datos locales o cambiar de dispositivo.

La app utiliza el SDK de autenticación de Supabase integrado en `index.html`. La clave publicada es la de cliente. Las políticas de la tabla `cuanti_progress` limitan el acceso a la cuenta autenticada. La aplicación guarda una copia local por perfil para recuperar cambios pendientes. En **Más → Tus datos y archivo** puedes copiar el progreso del perfil activo. El reinicio de una cuenta afecta al resto de sus dispositivos cuando se sincronizan.

## Práctica libre

Elige el área, el tema y la dificultad inicial, difícil o experta. Puedes mezclar temas y usar cuatro modalidades.

- **Práctica libre** permite resolver ejercicios hasta terminar la ronda.
- **Contrarreloj** da 90 segundos para conseguir puntos.
- **Precisión** propone cinco ejercicios y premia los aciertos consecutivos.
- **Detecta el error** presenta cinco soluciones para juzgar y explica cada respuesta.

Los XP se guardan al responder. Al terminar la ronda se registra la mejor puntuación por modo, tema y dificultad.

**Razonar.** Situaciones reales con una conclusión. En cada una se responde en
dos capas (¿se sostiene? y ¿qué regla está en juego?) y se declara la confianza (50/65/80/95%).
La regla vale 75 puntos y la conclusión 25. La confianza se puntúa con Brier y alimenta una
curva propia de calibración. Cada corrección nombra la regla, explica en tres líneas por qué
falla y da el dato concreto que habría vuelto válida la conclusión.

- 16 reglas en 4 áreas (evidencia, causalidad, probabilidad, magnitudes), elegidas porque
  describen cómo funciona el mundo, reaparecen en dominios sin relación y un universitario
  capaz las pasa por alto.
- 80 situaciones: cada regla en negocios, salud, política, dinero y relaciones, con una
  variante válida y otra no válida.
- Variación de superficie forzada: se registra cada combinación regla × contexto y se
  priorizan las nunca vistas. Métrica aparte: acierto de la regla en contexto nuevo.
- Sesión: calentamiento de 90 s como máximo + 8 situaciones. El calentamiento tiene su propia
  métrica («automaticidad»), que nunca se mezcla con la de razonamiento.

**Pista de cálculo.** Todo lo que la app tenía: 15 temas, cinco dificultades, Sprint 60 s,
10 preguntas, Libre, Mixto esencial y Desafío total (solo de cálculo), meta diaria, racha,
mejores marcas y 13 lecciones. Sus métricas no tocan las de razonamiento.

**Más.** Trucos (× 11, × 99, cuadrados que terminan en 5, cuadrados hasta 130, cubos…) y
Patrones (series de examen), sin nivel adaptativo y sin métrica; y «Tus datos y archivo».

La versión 2 migra los datos anteriores sin borrar nada: guarda una copia íntegra
(`cuanti.backup.v1`) y archiva lo que ya no encaja (estadísticas de Series, la marca del
Desafío total que incluía series).

Puedes instalar la versión web desde Chrome.

## Actualización automática

Cada cambio que llega a `main` se publica en Pages y **los teléfonos lo reciben solos**,
sin reinstalar nada:

- **Web instalada**: al abrir o volver a la app busca la versión publicada; si cambió, se
  recarga sola (si hay una sesión en curso, espera a que termine). El progreso no se toca.
- **APK**: abre la versión publicada en Pages y guarda una copia de cada archivo. Sin
  internet usa la última copia descargada; en el primer arranque sin red, la que trae el
  APK. El APK y Chrome mantienen almacenamientos locales separados. Para compartir el avance, inicia sesión con la misma cuenta en ambos.

Regla: **sube `APP_VERSION`** en `index.html` (y `CACHE` en `sw.js`) en cada cambio; así
es como los teléfonos notan que hay versión nueva. Reinstalar el APK solo hace falta si
cambia algo de Android (`android/`: icono, nombre, permisos).

## APK

`android/` es una app Android mínima (WebView). El workflow `.github/workflows/cuanti-apk.yml`
la compila en cada cambio de `calculo/`:

1. GitHub → **Actions** → «APK de Cuanti» → la última ejecución → **Artifacts** →
   `Cuanti-apk` (un .zip con el APK). En el teléfono, ábrelo y permite «instalar apps de
   origen desconocido».
2. Sin secretos, el APK es **de prueba** (firma de depuración que cambia en cada
   ejecución): una nueva firma de prueba no puede sustituir la instalación anterior. Las actualizaciones del contenido llegan por internet. Conserva la app instalada para mantener tus datos locales.
3. Para un APK con firma fija (que actualiza encima, sin perder datos), crea la clave
   **en tu portátil**, nunca en el repo:

   ```bash
   keytool -genkeypair -v -keystore cuanti.keystore -alias cuanti -keyalg RSA -keysize 2048 -validity 10000
   base64 -w0 cuanti.keystore
   ```

   y añade en Settings → Secrets and variables → Actions: `CUANTI_KEYSTORE_B64` (la
   salida de base64), `CUANTI_KEYSTORE_PASSWORD`, `CUANTI_KEY_ALIAS` (`cuanti`) y
   `CUANTI_KEY_PASSWORD`. Guarda copias de la clave como dice `../ANDROID.md` §2.
   A partir de ahí, cada cambio en `main` publica el APK firmado en la Release
   `cuanti-latest`.

`applicationId` = `io.github.gads4532.cuanti`, fijo para siempre. Sube `versionCode` en
`android/app/build.gradle` cada vez que repartas un APK nuevo.
