# Control manual del grabador

El control manual usa el esquema existente y no necesita migración. Las capturas se agrupan por visita: detener y volver a iniciar dentro de una misma visita no garantiza filas independientes.

Para exigir una decisión explícita antes de capturar replay o mapas de calor, configure el grabador en modo manual:

```html
<script defer src="https://analytics.example.com/script.js" data-website-id="WEBSITE_ID"></script>
<script defer src="https://analytics.example.com/recorder.js" data-website-id="WEBSITE_ID" data-recording-mode="manual"></script>
```

Después de que se haya cargado `recorder.js`, la integración puede iniciar o detener ambas capturas:

```js
window.umamiRecorder.start(); // por ejemplo, después del consentimiento
window.umamiRecorder.stop();  // por ejemplo, cuando se retire
```

También se puede configurar `window.umamiConfig.recordingMode = 'manual'` antes de cargar el grabador. Las llamadas pueden realizarse mientras se carga la configuración remota o se espera la sesión del tracker; un `stop()` posterior cancela un inicio pendiente. Las llamadas repetidas son idempotentes. Al detenerse se envían los datos ya recogidos que queden pendientes; no se garantiza la entrega de red. Volver a iniciar crea un snapshot nuevo. El consentimiento no se conserva entre cargas: la integración debe decidir si vuelve a llamar a `start()`.

El modo manual no anula la configuración del sitio, el muestreo, el enmascaramiento ni los selectores de bloqueo. Si la configuración remota falla o el tracker no proporciona una sesión, no se inicia la captura. Sin `data-recording-mode="manual"` se mantiene el inicio automático existente. La API controla el grabador, no el seguimiento analítico independiente de `script.js`.

En modo manual, tras `start()` el replay se pausa después de cuatro minutos sin actividad y vuelve a iniciarse con la siguiente interacción; también rota al alcanzar la duración máxima configurada, limitada a 20 minutos. Esto se aplica aunque `autoActivity` esté desactivado. La búsqueda de sesión dura hasta cinco segundos por intento; si se agota, se puede volver a llamar a `start()` cuando el tracker esté disponible. Antes de `start()` no se busca la sesión en modo manual.

El transporte existente no reintenta los bloques perdidos; cerrar o navegar fuera de la página puede impedir que lleguen los envíos pendientes.
