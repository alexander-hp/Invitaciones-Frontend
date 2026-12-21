# Configuracion frontend para staging y produccion

La compilacion de produccion toma sus opciones publicas desde
assets/runtime-config.js, cargado por index.html antes de Angular.
No contiene claves privadas ni tokens. No hace falta recompilar para
cambiar la direccion de la API o el Client ID publico de Google.

```js
window.VELISSE_CONFIG = {
  apiUrl: 'https://api.example.com/api',
  googleClientId: 'PUBLIC_GOOGLE_CLIENT_ID'
};
```

Por defecto apiUrl es /api. En CloudFront, configurar una ruta /api/*
hacia el backend o usar una URL HTTPS absoluta y configurar CORS en
el backend. El cliente nativo tambien necesita una URL HTTPS explicita
en el archivo de su paquete; no usar direcciones LAN en produccion.
El backend debe configurar GOOGLE_CLIENT_ID con el mismo identificador.
No usar localStorage para modificar la API de produccion.

El service worker no precarga runtime-config.js; el alojamiento debe
servir ese archivo con Cache-Control: no-store y no redirigirlo al
index.html. Servir index.html y ngsw.json sin cache prolongada, y
archivos versionados con hash con cache immutable. Configurar SPA
fallback exclusivamente para navegacion web, nunca para /api.

## Pruebas y seguridad

- jsPDF actualizado; prueba de PDF con paginas vertical y horizontal.
- Interceptor compara origen y ruta de API antes de adjuntar JWT.
- ExcelJS se carga cuando una persona solicita una exportacion,
  no cuando abre la aplicacion.
- CI ejecuta Angular tests en ChromeHeadless antes de build.
- Resultado local: 175 pruebas correctas, build correcto. Paquete
  inicial 7.58 MB (antes 8.51 MB), transferencia estimada 1.05 MB
  (antes 1.25 MB). ExcelJS queda en chunk diferido de 925.55 kB.
  Se verifico que runtime-config.js esta referenciado y no aparece
  en la tabla de hashes del service worker.
- Queda migracion de Angular 13 y revision de Capacitor/ExcelJS.
  No utilizar npm audit fix --force indiscriminadamente: propone
  saltos de versiones mayores y una degradacion de ExcelJS.

## Despliegue

Primero validar frontend y backend en staging con cuentas y secretos
independientes. Conectar Stripe Test, validar Google OAuth, WhatsApp y
S3, y ejecutar pruebas de navegador en movil, tablet y escritorio.
No considerar el build correcto como autorizacion para hacer publico
el producto mientras queden vulnerabilidades sin evaluar.
