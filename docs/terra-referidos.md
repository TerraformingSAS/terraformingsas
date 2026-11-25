# Seguimiento de referidos en /terra

El formulario captura `?ref=diego` al abrir `/terra` y cuando cambia la consulta de la URL dentro de la página. Guarda `{ value, expiresAt }` en la clave `terra_referral` de **localStorage**, con vigencia de 30 días desde la visita con un código no vacío.

Los accesos sin `ref` conservan el referido vigente sin extender su vencimiento. Un enlace nuevo reemplaza el código y comienza otros 30 días. Un parámetro vacío no borra el referido existente. Al vencer, se elimina el registro y se usa **Sin referido**.

El campo oculto `referido_por` muestra el valor capturado. Como el formulario construye sus datos de envío manualmente, también se asigna explícitamente a `FormData` antes de llamar a Web3Forms, comprobando nuevamente la vigencia. Esto cubre un formulario que permanece abierto hasta después del vencimiento y un referido actualizado en otra pestaña.

Se conserva el campo visible «¿Cómo nos conociste?» y su respuesta se envía como `como_nos_conociste`. No se cambian estilos, textos visibles, validaciones, consentimiento, hCaptcha, parámetros de campaña ni el cotizador.

## Pruebas automatizadas

- `node --experimental-strip-types --test src/lib/terra/referral.test.ts`: captura, persistencia, reemplazo, plazo exacto, acceso directo, parámetros vacíos, nombres codificados y registros inválidos. Estas pruebas también están incluidas en `npm run terra:test`.
- `npm run build`: compilación del sitio.
- Con el sitio local en `http://127.0.0.1:8081`, ejecutar `node scripts/test-terra-referrals.mjs` usando una instalación de Playwright. Se puede indicar `PLAYWRIGHT_MODULE` para una instalación externa, `CHROME_PATH` para un navegador existente y `TERRA_TEST_URL` para otra dirección local.

La prueba de navegador simula exclusivamente hCaptcha y la respuesta de Web3Forms. Intercepta los envíos y comprueba el contenido real del formulario sin generar solicitudes comerciales ni resolver un CAPTCHA real. Incluye cambios de consulta sin recarga, navegación a otra página, regreso desde otra pestaña, vencimiento con el formulario abierto y las validaciones existentes.

## Comprobación manual

1. Borrar `terra_referral` y abrir `/terra`: el campo oculto y el envío deben usar `Sin referido`.
2. Abrir `/terra?ref=diego`: ambos deben usar `diego`.
3. Navegar a otra página y regresar directamente a `/terra`, incluso desde una pestaña nueva: debe conservar `diego`.
4. Abrir `/terra?ref=ana`: debe reemplazar a `diego` y renovar la vigencia.
5. Abrir `/terra?ref=`: debe conservar a `ana` mientras siga vigente.
6. Establecer un `expiresAt` anterior al momento actual y enviar o volver a `/terra`: debe usar `Sin referido` y eliminar el registro vencido.
7. Enviar completando los datos, el consentimiento y hCaptcha: verificar que Web3Forms recibe un único `referido_por` y que la respuesta de «¿Cómo nos conociste?» llega por separado.
