# CloudFront: despliegue de Angular

La funcion de viewer-request `deploy/cloudfront-spa-routes.js` resuelve las
rutas Angular conocidas a `/index.html` y conserva las paginas legales
estaticas, los assets y las consultas de las invitaciones. No convierte
errores del origin en respuestas exitosas. Ejecutar `node deploy/test-cloudfront-spa.cjs`
antes de publicar la funcion y al agregar rutas a Angular.

## Configuracion de staging

1. Usar bucket S3 privado dedicado al frontend (sin website endpoint),
   bloquear acceso publico y crear un origin access control (OAC).
   No mezclar assets de usuarios con el frontend.
2. Subir el directorio de salida del build de Angular, incluyendo
   `assets/runtime-config.js`. No subir archivos `.env`, claves ni secretos.
   Si el API esta en otro host HTTPS, configurar su URL publica y el
   client ID de Google en el runtime. Si se usa `/api`, enrutar `/api` y
   `/api/*` a la API por un origin separado, sin cache, reenviando metodos,
   autorizacion y query strings. No adjuntar la funcion SPA a esos behaviors.
   Los webhooks se publican en el host del backend.
3. Asociar la funcion al behavior estatico, con metodos GET/HEAD, sin
   respuestas de error globales `403/404 -> 200 index.html`. Configurar
   certificado ACM, HTTPS y DNS.
4. Index, runtime-config, ngsw.json y service-worker requieren revalidacion
   (TTL minimo 0). Assets con hash se pueden cachear a largo plazo. Publicar
   primero los assets nuevos, despues los archivos de entrada y conservar
   los bundles de la version anterior durante el rollback.
5. Mantener la distribucion legal actual hasta verificar el despliegue.
   Si se reutiliza el dominio legal, conservar los objetos de privacidad,
   eliminacion y `robots.txt`; no reemplazarlos por el SPA ni eliminar
   los objetos durante una sincronizacion general.

## Verificacion remota antes de promover

- Recargar `/new/login`, `/new/dashboard`, una invitacion de prueba, editor,
  ruta de check-in y enlace de acceso de invitado; confirmar que la consulta
  se conserva. Probar login y permisos a traves de la API configurada.
- Confirmar que un archivo que no existe y una ruta API que no existe
  no devuelven `index.html` como respuesta exitosa.
- Confirmar privacidad y eliminacion de datos antes y despues del cambio.
- Verificar una actualizacion de Angular con service worker y una sesion
  vieja abierta; confirmar que rollback no deja bundles inexistentes.

Las pruebas locales validan la funcion, no una distribucion remota. No se
ha publicado esta funcion sobre la distribucion legal existente.
