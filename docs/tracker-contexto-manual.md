# Contexto analítico manual

Esta interfaz está implementada localmente; no está desplegada ni integrada con el Hub.
Es optativa y no cambia el comportamiento de los sitios que no la activen.

Configure el tracker con `data-tracking-mode="manual"` o `trackingMode: 'manual'` en `window.umamiConfig`. El seguimiento comienza pausado, incluyendo errores. El inicio manual no envía automáticamente la primera vista: la aplicación decide cuándo llamar a `track()`.

El Hub debe esperar su propia comprobación de sesión antes de activar el tracker. Un flujo para login sin usuario es:

```js
// Al confirmar que no hay sesión válida, o al cerrar/vencer una cuenta:
window.umamiRecorder?.stop();
window.umami.pauseTracking();
window.umami.newSession();
window.umami.startTracking();
await window.umami.track(); // página de login

// Después de confirmar el acceso de B:
await window.umami.identify(user.code, { name, roleCodes, roles });
await window.umami.track('login', { userId: user.code });
window.umamiRecorder?.start();
```

`newSession()` solo actúa en modo manual y con el tracker pausado. Genera un contexto nuevo; no lo llame por cada vista, pausa de grabación o recarga. Para una sesión ya autenticada tras una recarga, el Hub debe validar primero la cuenta, llamar a `startTracking()`, identificarla y luego registrar la vista; si está vencida, debe generar primero otro contexto. La atribución del tramo anónimo a B depende de que el servidor acepte reclamar esa sesión anónima.

El contexto y el token analítico se conservan en `sessionStorage` de la pestaña para permitir recargas. Son accesibles a scripts del mismo origen; no son credenciales de autenticación y no deben publicarse ni enviarse a iframes. Si el almacenamiento no está disponible se crea otro contexto en cada carga. No sincroniza ni revoca contextos de otras pestañas.

Las peticiones analíticas del modo manual se serializan; al cambiar de contexto se descartan las que aún no se han enviado y las respuestas anteriores no restauran la caché vieja. Las peticiones ya enviadas pueden llegar tarde, pero conservan su contexto anterior. Detenga el recorder **antes** de cambiarlo: sus fragmentos pendientes usan el token disponible al enviarse y no existe garantía de entrega. El control no verifica la autenticación: eso sigue siendo responsabilidad del Hub.

`track()` e `identify()` mantienen el comportamiento de mejor esfuerzo del tracker y no garantizan que el servidor haya guardado los datos. No se ha probado la integración real del Hub, varias pestañas, ni las condiciones de red y grabación en navegador real. Es necesario ensayar A → cierre/vencimiento → login anónimo → B, recargas y errores antes de desplegar.
