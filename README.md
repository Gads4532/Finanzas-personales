# Billuyo

Billuyo («mis billetes y yo», suena como el criollo *biyuyo*): finanzas personales para quien maneja dólares, bolívares y USDT a la vez, inspirada en
[Rial](https://apps.apple.com/us/app/rial-finanzas-personales/id6755372307): saldo total
consolidado, tasa BCV del día, cuentas, gastos por categoría, presupuesto, pagos
programados y metas de ahorro. Un solo archivo, sin dependencias.

Se instala desde Chrome («Instalar aplicación») y funciona sin conexión y sin Claude.
Los datos se guardan en el teléfono; «Guardar copia» exporta todo a un archivo .json y
«Exportar a Excel» saca los movimientos en .csv. Las tasas (dólar BCV, USDT Binance, euro BCV y paralelo) se actualizan solas cada
minuto desde ve.dolarapi.com y criptoya.com; sin internet se escriben a mano.

Con una cuenta (correo y contraseña) los datos se sincronizan entre teléfonos a
través de Supabase; `supabase.sql` prepara la tabla `finanzas` una sola vez (mismo
proyecto que el Habit Tracker). Billuyo sincroniza al guardar, al abrir Movimientos,
al recuperar la conexión, al volver a la app y cada 15 segundos mientras está visible.
La hora bajo la fecha indica la última sincronización completada.

Si empezaste sin cuenta, **Sincronizar mis datos** permite crear una o iniciar sesión.
Antes de subir los datos locales puedes revisar los saldos, unir cuentas en la misma
moneda o mantenerlas separadas. Al unirlas se conserva el saldo inicial de la nube.
Cada movimiento se identifica por su ID. Si dos copias del mismo movimiento difieren,
puedes elegir cuál conservar en **Ajustes → Revisar movimientos**. Al elegir
**Seguir sin cuenta**, los datos se quedan en el dispositivo.

La app busca actualizaciones al abrirla, al volver a ella, al recuperar la conexión
y cada cinco minutos mientras está visible. Las aplica automáticamente cuando
terminas de editar y se guardan los cambios. En **Ajustes** puedes consultar la versión
y el estado de sincronización. Abierta como página de Claude, guarda en la nube de Claude.

Tiene un plan opcional **Billuyo Plus** (análisis completo, historial, categorías
propias, más metas y Excel), ligado a la cuenta; `plus.sql` crea su tabla. La política de
privacidad y los términos están en `privacidad.html`.

Desarrollada con Claude con la misma estructura que
[Habit-tracker](https://github.com/Gads4532/Habit-tracker); el banco de ideas vive en
[Gads4532/Skills](https://github.com/Gads4532/Skills/tree/main/apps/finanzas).
Instalable desde https://gads4532.github.io/Finanzas-personales/ (repo público
[Gads4532/finanzas-personales](https://github.com/Gads4532/Finanzas-personales)).

**Cuanti** (`calculo/`): entrenador de cálculo mental con lecciones, en el mismo repo.
Web en https://gads4532.github.io/Finanzas-personales/calculo/ y APK compilado por
GitHub Actions; detalles en [calculo/README.md](calculo/README.md).
