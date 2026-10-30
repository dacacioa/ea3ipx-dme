# DME: Diploma de Municipios Españoles

Extensión de Ham2K Halo para activar municipios españoles del Diploma DME de URE.

La versión publicada actualmente es `0.1.1` y está disponible en el canal `unstable` del catálogo de extensiones.

## Contenido

- `src/`: código fuente y snapshots oficiales de municipios y endosos.
- `manifest.json`: metadatos de la extensión.
- `dme.h2kext`: paquete instalable de la versión publicada.
- `build/`: bundle compilado.
- `scripts/`: actualización de los snapshots desde URE.

## Desarrollo

La compilación actual se realiza dentro del repositorio Halo, que proporciona el SDK y las herramientas de extensiones. Copia esta carpeta a `extensions/samples/ea3ipx-dme` de un clon de Halo y ejecuta:

```text
node scripts/build-references.mjs
node scripts/build-endorsements.mjs
node build.mjs
npx -p @ham2k/extension-tools h2kext-pack build -o dme.h2kext
```

Los límites municipales no forman parte de esta versión; la extensión conserva únicamente las funciones publicadas: búsqueda GPS, endosos, validación DME, intercambio y exportación ADIF.
