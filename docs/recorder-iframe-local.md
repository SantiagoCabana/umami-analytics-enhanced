# Prueba local de grabación con iframe

La función es experimental y está desactivada por defecto. No sustituye el consentimiento ni la configuración de privacidad de ambas aplicaciones.

En el script del grabador del padre, configure `data-frame-origins` con los orígenes de iframe permitidos. En el script del iframe, configure `data-frame-mode="child"` y `data-frame-origins` con los orígenes de padre permitidos. Las listas se separan por comas y deben incluir protocolo y puerto cuando corresponda. Un patrón como `https://*.ejemplo.com` incluye también `https://ejemplo.com` y solo coincide con el mismo protocolo y puerto.

Ambos sitios deben tener las repeticiones activadas y cumplir sus requisitos de consentimiento. Si alguno usa grabación manual, hay que iniciar su grabador manualmente. El iframe necesita recibir un `document.referrer` que contenga el origen permitido del padre; una política de referencia que lo suprima impedirá iniciar el enlace. El hijo envía los eventos de grabación al padre, no una segunda grabación a Umami. La captura de iframes anidados no está cubierta.

Los eventos analíticos del iframe siguen enviándose directamente y no se garantiza que compartan la sesión o visita del padre, incluso con el mismo ID distinto. La funcionalidad no comparte el token de sesión entre ventanas.

Prueba sintética aislada:

```sh
FRAME_PARENT_ATTRS='{"data-frame-origins":"http://child.test"}' FRAME_CHILD_ATTRS='{"data-frame-origins":"http://parent.test","data-frame-mode":"child"}' node --test tests/recorder-frame-browser.mjs
```

La prueba intercepta la red y usa datos ficticios. No equivale a probar la integración real ni la reproducción completa en Umami.
