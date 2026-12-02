# NEON RELAY · DevFest Edition

[![Run on Google Cloud](https://deploy.cloud.run/button.svg)](https://deploy.cloud.run/?git_repo=https://github.com/JesusRG21/neon-relay.git&revision=main)

## Desplegar en Google Cloud

Pulsa **Run on Google Cloud**, inicia sesión y selecciona un proyecto con facturación habilitada y una región. Autoriza las operaciones que te presente Cloud Shell. El asistente construye el `Dockerfile`, publica el servicio y ejecuta la configuración WebSocket. Este botón inicia el asistente; no despliega sin tu intervención.

Al finalizar, abre la URL HTTPS, crea una sala y comparte el QR. Los celulares **no necesitan estar en la misma Wi‑Fi** cuando juegas en Cloud Run. La aplicación detecta este modo automáticamente.

La configuración (`app.json` y `scripts/configure-cloud-run.sh`) establece 512 MiB, 1 CPU, concurrencia 80, máximo una instancia, HTTP/1, afinidad de sesión y timeout WebSocket de 60 minutos. Es adecuada para la prueba pequeña; no hace persistentes las salas. Cloud Run puede reemplazar instancias y reiniciarlas, y el límite de instancias no es una garantía de continuidad. Evita redesplegar durante el evento. Para un servicio de producción tolerante a reinicios se necesita almacenamiento compartido externo.

El servicio queda público para permitir el acceso de los participantes sin cuentas. Google Cloud puede generar cargos por cómputo, construcción y almacenamiento de imágenes. Al terminar, elimina el servicio y las imágenes si no quieres conservarlos. No se ha ejecutado un despliegue real como parte de la preparación del repositorio.

Referencias: [Cloud Run Button](https://github.com/GoogleCloudPlatform/cloud-run-button) y [WebSockets en Cloud Run](https://docs.cloud.google.com/run/docs/triggering/websockets).


Juego multijugador para un evento: el anfitrión proyecta una arena y los asistentes juegan desde sus celulares. Incluye seis rondas de reflejos, memoria y precisión, tres equipos automáticos, clasificación individual, podio, QR, sonido opcional, bots de ensayo y exportación de resultados.

## Arranque

Requiere Node.js 22 o superior.

```sh
npm install
npm start
```

En macOS también puedes abrir `Iniciar.command` con doble clic.

Abre **http://localhost:3001** en la computadora. Pulsa **Crear una sala**. Conecta los celulares a la misma Wi‑Fi y escanea el QR, o abre la dirección `http://IP-DE-TU-COMPUTADORA:3001` que aparece en la terminal. Elige en la sala la dirección correcta si tienes varias interfaces (por ejemplo, VPN y Wi‑Fi).

Después de instalar las dependencias, el juego no necesita internet: gráficos, fuentes del sistema, QR y Socket.IO se sirven desde la computadora. `localhost` solo funciona en la computadora anfitriona, nunca como dirección para otro dispositivo.

## Ensayo de cinco minutos

1. Enciende la computadora, desactiva su suspensión y conéctala a la red del evento.
2. Inicia el servidor, crea la sala y verifica el QR con un teléfono real.
3. Abre **Proyector** para mostrar una vista sin controles de administración; conserva la pestaña del anfitrión para controlar la partida. Activa pantalla completa con el botón superior.
4. Une a los cinco participantes. Cada uno escribe su nombre; no necesita cuenta.
5. Pulsa **Comenzar partida**. Entre rondas, comenta el marcador y pulsa **Siguiente ronda**.
6. Al terminar la sexta ronda, pulsa **Ver el podio**. Guarda el JSON de resultados o empieza la revancha.

Para ensayar solo, agrega tres bots. Están etiquetados como «Demo» y pueden retirarse con × antes de empezar. Una persona también puede jugar. Límite de aplicación: 12 participantes por sala; pensado para grupos pequeños. No representa una certificación de capacidad de la Wi‑Fi del recinto.

## Reglas

- **Reflejos:** espera a que el círculo cambie a «¡AHORA!». Adelantarte da cero puntos. El servidor calcula hasta 1,000 puntos según cuándo recibe la acción.
- **Memoria:** observa la secuencia durante seis segundos; luego repítela. Cada acierto suma una fracción de 1,000 puntos. Un error cierra tu turno.
- **Precisión:** toca «Detener pulso» cuando el indicador esté en la zona resaltada. El centro vale 1,000 puntos y el error reduce la puntuación.
- Hay seis rondas. Las rondas terminan al agotarse el tiempo o cuando todos respondieron. El anfitrión puede cerrarlas antes. La clasificación por equipos usa el **promedio por integrante** para compensar tamaños distintos; la individual usa el total. Se muestran empates entre equipos.

Los puntos y plazos se calculan en el servidor. La latencia de la red puede influir en reflejos y precisión: usa un punto de acceso cercano para la prueba. Los bots sirven para demostración, no para evaluar competitividad.

## Conexión y recuperación

La sesión se conserva en `sessionStorage` de la pestaña y se recupera al recargar o reconectar. La desconexión no borra puntos; el reloj de la ronda continúa. No cambies de navegador/pestaña para recuperar un jugador. Si el anfitrión recarga, recupera sus controles en esa misma pestaña. Una sala en curso no acepta jugadores nuevos hasta la revancha.

Si un celular no abre la dirección:

- Verifica que ambos dispositivos estén en la misma Wi‑Fi y que el QR no use `localhost`.
- Permite conexiones entrantes a Node en el firewall del sistema.
- Desactiva la VPN durante la prueba si está alterando la ruta local.
- La red de invitados puede aislar dispositivos. Usa una red o router que permita comunicación entre clientes. Compruébalo antes del evento.

## Verificación

```sh
npm test
npm run test:load
```

Las pruebas cubren reglas, puntos, datos públicos, secuencias, autorización de anfitrión, cinco clientes WebSocket, reconexión, seis rondas, revancha y respuestas HTTP. La prueba de concurrencia abre 12 clientes locales. Es una prueba del servidor, no una simulación de condiciones reales de radio o celulares.

## Arquitectura y límites

Node + Express + Socket.IO. Un proceso es la autoridad de cada sala; el cliente solo envía acciones. Emite estado a 10 Hz mientras se juega y sincroniza el reloj del cliente periódicamente. Credenciales de sala aleatorias, sin incluirlas en el estado público; límites de participantes, mensajes y payloads. Los nombres se escapan al renderizar. No requiere API keys ni servicios de IA.

Estado e historial en memoria: **reiniciar el servidor pierde las salas y resultados**. Exporta al terminar. Las salas expiran tras cuatro horas sin actividad; los tiempos entre rondas los controla el anfitrión. Es un juego para pruebas/eventos de confianza, no un sistema antitrampas de competición: la secuencia necesariamente se entrega al navegador durante su presentación.

Incluye Dockerfile para preparar un contenedor (`docker build -t neon-relay .`, `docker run --rm -p 8080:8080 neon-relay`). No se ha desplegado en la nube. Un despliegue público necesitaría HTTPS y una estrategia compartida/persistente de estado antes de habilitar varias instancias; no escales este proceso en memoria horizontalmente. La versión local satisface el ensayo sin configuración de cuentas ni facturación.

Referencia de partida: [codelab de Google sobre videojuegos web multijugador](https://codelabs.developers.google.com/codelabs/cloud-run/launch-your-web-based-video-game-with-ai?hl=es-419). Este proyecto toma la idea de salas y enlaces de acceso; implementa un juego original en red local, sin depender de Firebase o AI Studio.

## Comprobación realizada

- 8 pruebas automatizadas aprobadas, incluida una partida con cinco clientes y recuperación de sesión.
- 12 respuestas de 12 clientes locales en la prueba de concurrencia; no equivale a una prueba de Wi‑Fi real.
- Chrome: creación de sala, ingreso por enlace, bots, recarga con recuperación, rondas de reflejos/memoria/precisión y registro de respuesta desde otra pestaña.
- Diseño móvil inspeccionado en emulación de 440 × 956. No se usaron teléfonos físicos.
- Dependencias resueltas con `ws` 8.23.1; `npm audit` reportó cero vulnerabilidades conocidas tras actualizar.
- El servidor de ensayo se detuvo al entregar; ejecuta `npm start` para comenzar una sala nueva.
