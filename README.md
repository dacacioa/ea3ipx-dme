# DME: Diploma de Municipios Españoles

Extensión de Ham2K Halo para activar municipios españoles del Diploma DME de URE.

La versión publicada anteriormente es `0.1.1`. La versión `0.1.2` añade anuncios de actividad mediante DX Cluster.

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

Los límites municipales no forman parte de esta versión; la extensión conserva las funciones publicadas: búsqueda GPS, endosos, validación DME, intercambio, exportación ADIF y anuncio por DX Cluster.

## Anuncio por DX Cluster

Cuando una actividad DME está activa, la fuente `DME` aparece en el botón de Spot de Halo. El anuncio incluye la referencia al principio del comentario, por ejemplo `DME 08003 ALLELLA`. Halo solicita el permiso de publicación en DX Cluster durante la instalación o actualización de la extensión.
