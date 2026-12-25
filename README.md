# Distraut

Distraut es una extensión de Chrome para reducir distracciones en YouTube. Puedes ocultar videos por palabras del título o por canal, agrupar filtros en colecciones y organizar sesiones de concentración con descansos.

## Privacidad

Al abrir Distraut por primera vez, una bienvenida explica qué lee y pide aceptarlo. Hasta entonces no se lee YouTube. Después, la extensión compara los títulos y canales de YouTube con tus filtros en el navegador. Si pides sugerencias, te propone palabras y canales que puedes guardar como reglas.

Las estadísticas son opcionales. Si activas el registro, Distraut guarda en este navegador los tiempos diarios de reproducción y concentración y los recuentos semanales de videos y Shorts ocultos. Estos totales se cifran y se conservan hasta 12 meses. Puedes borrarlos desde **Estadísticas**.

Consulta la [política de privacidad](https://matibenavides.github.io/Distraut/privacidad.html) desde **Sesión → Acerca de y privacidad**. Para cambiar el registro de estadísticas, entra en **Estadísticas → Ajustar registro**. Si está desactivado, elige **Activar registro** para abrir los ajustes sin iniciar la medición. La primera vez, Estadísticas muestra los ajustes directamente.

El sitio se publica en GitHub Pages desde la rama `gh-pages`: `index.html` es la portada y `privacidad.html`, la política.

## Probar la extensión en Chrome

Necesitas Node.js, pnpm y Chrome 116 o superior. Desde la raíz del proyecto, instala las dependencias e inicia Plasmo.

```bash
pnpm install
pnpm dev
```

1. Abre `chrome://extensions/` y activa el **Modo de desarrollador**.
2. Selecciona **Cargar descomprimida** y elige la carpeta `build/chrome-mv3-dev`.
3. Abre Distraut y pulsa **Aceptar y empezar** en la bienvenida.
4. En **Filtros**, añade una palabra que aparezca en el título de un video de YouTube y comprueba que la tarjeta se oculta.

Si modificas el código que se ejecuta en YouTube, espera a que Plasmo termine de compilar, recarga la extensión y actualiza la pestaña de YouTube.

## Comandos

| Comando          | Función                                                                                                                   |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `pnpm typecheck` | Comprueba los tipos de TypeScript.                                                                                        |
| `pnpm test`      | Ejecuta las pruebas locales y elimina los archivos temporales al terminar. Requiere la carpeta `tests/`, excluida de Git. |
| `pnpm build`     | Genera la versión de producción en `build/chrome-mv3-prod`.                                                               |
| `pnpm package`   | Empaqueta la compilación de producción en un archivo ZIP.                                                                 |
| `pnpm run clean` | Elimina `build/`, `.plasmo/`, `coverage/` y `.tsbuildinfo`.                                                               |

Después de limpiar, vuelve a ejecutar `pnpm dev` o `pnpm build` antes de recargar la extensión en Chrome.

## Estructura del proyecto

- [popup/](popup/) contiene la interfaz en React y Ant Design. La navegación se coordina en [index.tsx](popup/index.tsx) y los estilos se importan desde [popup.css](popup/popup.css).
- [content.ts](content.ts) aplica los filtros en YouTube y usa [youtube.css](styles/youtube.css) para ocultar las tarjetas de forma reversible.
- [background.ts](background.ts) gestiona las alarmas y los avisos de las sesiones.
- [lib/](lib/) reúne la lógica de filtrado, sesiones y estadísticas.
- [lib/storage/](lib/storage/) lee y guarda el estado. [state.ts](lib/storage/state.ts) concentra el acceso a Chrome Storage, [schema.ts](lib/storage/schema.ts) valida los datos y el resto de archivos agrupa las operaciones por tema.
- [types/](types/) contiene los tipos compartidos de TypeScript.
