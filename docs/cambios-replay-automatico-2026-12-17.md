# Cambios reales: grabación automática por actividad

Fecha: 17 de diciembre de 2026. Este documento describe el **estado de los cambios locales**, no una funcionalidad ya desplegada.

## Objetivo acordado

Mantener la forma actual de Umami de agrupar y reproducir las grabaciones por visita. El cambio solicitado es que el grabador se detenga y vuelva a arrancar automáticamente:

1. Con actividad continuada, al alcanzar la duración máxima configurada, detiene rrweb e inicia otra captura inmediatamente.
2. Tras cuatro minutos sin interacción detectada, detiene la captura y espera.
3. Al detectar una nueva interacción, inicia otra captura.
4. El sitio debe tener activado el modo automático; de lo contrario, se conserva el comportamiento anterior de duración máxima.

Los reinicios utilizan el protocolo existente y no crean una entidad nueva de fragmento en la base de datos. Cada arranque solicita un snapshot nuevo a rrweb. El muestreo existente sigue aplicándose al inicio de la captura; seleccionar el 100 % no garantiza una grabación sin pérdidas.

## Archivos modificados

### Configuración de cada sitio

- `src/app/(main)/websites/[websiteId]/settings/WebsiteReplaySettings.tsx`: añade el interruptor **Repetición automática por actividad**, visible cuando las repeticiones están activadas, y explica la pausa de cuatro minutos. La duración se muestra como máxima por fragmento cuando el modo está activado, con opciones de 5, 10, 15 y 20 minutos. Si se activa sin una duración previamente configurada, se propone 20 minutos; si ya hay una configurada, se conserva dentro del máximo permitido.
- El guardado del interruptor se hace mediante la actualización de la configuración del sitio. Si falla la petición, se revierte el estado visual y se muestra un aviso de error. Esto corrige el fallo de ausencia de aviso; **no identifica por sí solo por qué falló una petición concreta en otro entorno**.
- `public/intl/messages/en-US.json`, `public/intl/messages/es-ES.json` y `src/components/messages.ts`: textos para el interruptor, su explicación, la duración por fragmento y las unidades.

### API y configuración existente

- `src/app/api/websites/request-schema.ts` y `response-schema.ts`: incorporan el campo booleano opcional `autoActivity` al contrato de configuración.
- `src/lib/recorder.ts`: reconoce el modo automático cuando está explícitamente en `true`; si está activo, limita la duración normalizada a 1.200.000 ms (20 minutos). Con el modo desactivado se mantiene el tratamiento previo de duración.
- `src/app/api/websites/[websiteId]/route.ts`: combina la configuración recibida con la actual antes de normalizarla, para que las actualizaciones parciales respeten la opción y el límite correspondiente.
- `src/app/api/websites/[websiteId]/recorder/route.ts`: entrega `autoActivity` al grabador junto con las opciones existentes. La respuesta conserva su política de caché; los cambios de configuración pueden tardar en llegar a los clientes.

La preferencia se guarda en el JSON de configuración del sitio que ya existía. **No se requiere una columna nueva para guardar el interruptor.**

### Grabador

- `src/recorder/activity-capture.js`: controlador de estados y temporizadores para alternar entre captura, rotación y espera por inactividad. Si coinciden los límites, da prioridad a la inactividad. Al reanudar tras un retraso comprueba los plazos antes de seguir.
- `src/recorder/index.js`: conecta el controlador con `record` y la función de parada de rrweb, manteniendo el envío actual por visita. Detecta actividad mediante interacciones confiables de puntero, teclado, rueda y toque; no considera actividad cuando el documento está oculto. El manejador de `pagehide` intenta vaciar los eventos y contempla el regreso desde bfcache.
- Al desactivar el modo automático se mantiene el modo legado: la duración se comprueba cuando rrweb emite un evento y no hay reinicio automático.

## Base de datos y migración

La primera propuesta incluía una migración `37_replay_segments` para dar identidad y metadatos propios a cada segmento. **Esa propuesta se retiró de los cambios locales** después de aclarar que se quiere conservar la agrupación existente por visita.

Durante la investigación anterior, esa migración se probó únicamente en el contenedor Docker local aislado `umami-replay-test-20261217`, en la base `replay_test`, con datos ficticios. Allí se verificó que un registro anterior se conservaba y que un índice rechazaba una secuencia duplicada. Ese ensayo corresponde al diseño descartado; no demuestra el funcionamiento de la solución actual.

**No se aplicó la migración a la base externa o de producción.** No hay cambios actuales al esquema Prisma ni a las tablas para esta funcionalidad. El contenedor aislado conserva la migración experimental aplicada; no se ha eliminado ni usado como base de producción.

## Pruebas realizadas

- Pasaron **47 pruebas focalizadas en 8 archivos**: recorder, controlador de actividad, utilidades de replay, configuración, esquema y rutas de configuración del sitio.
- Las pruebas del recorder usan temporizadores simulados y comprueban rotación con actividad durante 40 minutos, el umbral de inactividad de 3:59/4:00, reanudación con nuevo snapshot, protocolo de envío existente, modo desactivado y casos de `pagehide`/bfcache.
- Pasó `pnpm exec tsc --noEmit`.
- El grabador se compiló con Rollup en `/tmp/opencode/umami-recorder-auto-check.js`; no se sobrescribió el archivo público desplegado.

Estas son pruebas automatizadas y una compilación local; **no equivalen a una prueba de reproducción en navegador real ni a una prueba integral contra una aplicación y base reales**.

## Límites y trabajo pendiente

- Falta comprobar en un navegador real que los snapshots de varios reinicios se reproducen correctamente dentro de una misma visita, incluyendo pausas y reanudaciones. No se añadieron marcas persistentes ni una interfaz nueva para señalar la hora exacta de cada pausa o reanudación.
- La agrupación existente depende de la identidad de visita que entregue Umami; no garantiza unir automáticamente todas las pestañas, dispositivos, recargas o toda una jornada bajo una misma visita.
- Los temporizadores pueden retrasarse cuando el navegador suspende una pestaña o el equipo; 20 minutos y 4 minutos no son cortes físicamente garantizados al segundo.
- Se mantiene el transporte anterior: no se implementaron confirmaciones persistentes ni reintentos idempotentes nuevos. Un cierre inesperado, pérdida de red o envío fallido puede causar pérdidas. El reproductor existente puede consumir más memoria al cargar una visita de muchas horas.
- No se ha comprobado el funcionamiento del interruptor contra la instancia que observó el usuario ni identificado la base usada por ese proceso. No se han realizado escrituras de prueba allí.
- Al preparar este documento la funcionalidad aún no se había publicado ni desplegado. No se accedió al VPS. Los archivos y cambios locales ajenos se conservaron.
