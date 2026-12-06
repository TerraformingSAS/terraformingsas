# Escenarios de cotización

La rama feature/escenario-b-cotizadores incorpora pestañas A/B en ambos cotizadores internos. La calculadora pública usa únicamente B. No modifica las configuraciones existentes de Redis ni la lista de precios de SharePoint.

## Reglas comerciales

- A conserva su cálculo: cotizador fijo de 12 meses sin intereses y 24/36 con PAGO; dinámico hasta 12 mensualidades sin intereses y más de 12 con la tasa configurada.
- B reemplaza la separación por una cuota inicial total de $10.000.000 durante diciembre de 2026 (hora de Bogotá) y $15.000.000 fuera de esa promoción. No se repite automáticamente en diciembre de otros años.
- B programa mensualidades de $1.500.000 hasta 36 meses. En el fijo se conservan los plazos 12/24/36; dinámico y público admiten de 1 a 36.
- Hasta 24 meses: sin intereses. De 25 a 36: tasa mensual vigente sobre el saldo desde la primera mensualidad durante toda la financiación. No hay 24 cuotas de gracia dentro de un plan de 36 meses.
- Se toma el 100% del precio menos la cuota inicial. Los pagos cubren intereses y luego capital; los intereses que exceden el pago se capitalizan, como en el dinámico actual. El saldo remanente se paga a la entrega y se muestra expresamente en los reportes y en la calculadora pública.
- B permite abonos en el dinámico; las cuotas y abonos nunca superan la deuda. Se conservan las filas posteriores en cero al cancelar anticipadamente.
- En B la entrega coincide con la última mensualidad. Así el plazo de financiación y el límite de 36 meses quedan explícitos y no se prolonga un plan sin intereses mediante una fecha de entrega posterior.
- Cada cotizador conserva su tasa configurada. El público usa el 1% mensual que ya utilizaba. No se cambian los parámetros persistidos de A.
- El servidor valida escenario, inicial, mensualidad, porcentaje, plazo y fecha de oferta al guardar B dinámico. No acepta una promoción de diciembre presentada como vigente en enero. El envío del fijo recalcula con precio y tasa del servidor y valida la inicial vigente.
- Las cotizaciones históricas sin campo de escenario se interpretan como A; las copias dinámicas guardadas conservan escenario y condiciones al reabrirse. Editarlas genera una copia nueva con la oferta vigente.

## Ejemplo público

Precio $78.000.000 e inicial $10.000.000:

| Plazo          | Mensualidad | Intereses totales | Pago final  | Total proyectado |
| -------------- | ----------- | ----------------- | ----------- | ---------------- |
| 24 meses       | $1.500.000  | $0                | $32.000.000 | $78.000.000      |
| 25 meses al 1% | $1.500.000  | $14.340.576       | $44.840.576 | $92.340.576      |

La última mensualidad se ajusta si la deuda es menor. Importes de presentación redondeados al peso; cálculo sin redondeos intermedios.

## Verificación

- Suite de regresión y B: npm run terra:test. Incluye 360 combinaciones (5 precios, 2 iniciales y los 36 plazos), comparación de los motores, fórmula independiente, cambio de fecha en Bogotá, tasa cero, abonos, cancelación anticipada y rechazos del servidor.
- Compilación de producción: npm run build.
- Navegador con servicios locales simulados: fijo B a 24/36, dinámico B a 25 con intereses desde la primera fila, abono en el mes 12, emisión y reapertura de la copia, navegación con teclado entre escenarios, público B a 24/25, y revisión a 320 px.
- Los servicios reales de SharePoint/Redis y los envíos reales de correos no forman parte de las pruebas locales. No se enviaron correos a mercadeo ni solicitudes a Web3Forms. Se verificó el reporte HTML; no se completó el diálogo del sistema para guardar PDF.

### Resultado final (6 de diciembre de 2026)

- 108 pruebas aprobadas (8 de servidor/Excel y 100 de las suites de cotización y del sitio).
- Compilación de producción, ESLint de los 17 archivos TypeScript modificados/nuevos y comprobación de espacios del diff: correctos.
- TypeScript global: conserva 8 errores de la versión base; no añade errores. Se comparó contra una extracción exacta de main c4b0181, que presenta esos mismos 8 errores y otro error de la propiedad codigo ya corregido en el archivo de envío modificado.
- Los verificadores de huellas del visor y de su servidor fallan también en esa misma base sin cambios. Ninguno de los archivos protegidos por esas huellas se modifica en esta rama. No se ajustaron las huellas para ocultar ese fallo previo.
