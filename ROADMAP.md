# 🎨 GW Colors — Roadmap del plugin de Obsidian

> Plugin para documentar guías de pintura de miniaturas Warhammer mostrando muestras de color, recetas de capas y metadatos de pintura directamente en las notas.

---

## 1. La idea

Cuando escribo una guía de pintura quiero que, al mencionar un color (p. ej. `Dark Reaper` o `Mephiston Red`), aparezca una **muestra visual del color real** junto al nombre, en lugar de solo texto. La idea original era escribir algo como `/color:dark reaper` y que se renderizara un recuadro con ese color.

El objetivo final es que mis notas de pintura sean **visuales, buscables y estandarizadas**: que de un vistazo vea qué pinturas lleva cada paso y en qué orden.

---

## 2. Estado actual (dónde estamos)

### ✅ Lo que ya existe y funciona
- Base de datos de **~130 colores** de Games Workshop con sus códigos hex (`GW_COLORS` en `src/main.ts`), organizada por gama (Base, Layer, Shade, Dry).
- Configuración de build con **esbuild + TypeScript** (`esbuild.config.mjs`, `tsconfig.json`).
- Lógica de renderizado del recuadro de color + tooltip con nombre y hex.
- Un comando `Insert Games Workshop Color` que detecta la palabra bajo el cursor.

### ❌ Por qué NUNCA apareció en la lista de plugins de Obsidian
Estos son los bloqueadores reales, por orden de importancia:

| # | Problema | Consecuencia | Solución |
|---|----------|--------------|----------|
| 1 | **Falta `manifest.json`** | Obsidian **ignora la carpeta entera**. No aparece en la lista de plugins. Este es EL motivo. | Crear `manifest.json` en la raíz de la carpeta del plugin. |
| 2 | **Falta `main.js` compilado** | Aunque hubiera manifest, no hay nada que ejecutar. Solo existe `main.ts` (código fuente). | Ejecutar `npm run build` para generar `main.js`. |
| 3 | La carpeta no está en el vault | Obsidian solo carga plugins desde `<vault>/.obsidian/plugins/<id>/` | Copiar/enlazar la carpeta dentro del vault. |

> **Conclusión:** El código no es el problema principal. Faltan los archivos de "empaquetado" que Obsidian exige. Con solo añadir `manifest.json` + compilar, ya aparecería.

### ⚠️ Problemas de diseño del código actual
- **El post-processor es frágil y agresivo:** escanea *todo* el texto de cada nota con regex y reescribe `innerHTML`. Esto puede:
  - Romper enlaces internos `[[...]]`, fórmulas LaTeX, tablas y otros plugins.
  - Colorear palabras aunque no quieras (cualquier aparición de "white" o "fire" se marca).
  - Degradar el rendimiento en notas largas.
- **El comando `/color:` no existe realmente.** No hay un disparador tipo autocompletado; solo un comando que actúa sobre la palabra bajo el cursor.
- **Errores en los datos** detectados:
  - `warplock bronze` = `#ab5889` → es un **rosa**, debería ser un bronce oscuro (~`#5a4632`).
  - `palid wych flesh` → falta letra, es `pallid wych flesh`.
  - `hashut copper` y `runelord brass` comparten el mismo hex `#b7410e` (revisar).
- **Estilos inyectados con `<style>` en `document.head`** en lugar de un `styles.css` (que Obsidian carga y limpia automáticamente).

---

## 3. Arquitectura recomendada (cómo implementarla bien)

En lugar de escanear todo el texto, usar los mecanismos oficiales de Obsidian, que son más robustos y predecibles.

### Opción de sintaxis (recomendada): **inline code**
Escribir el color entre acentos graves con un prefijo:

```
La capa base es `gw:mephiston red` y luego lavado con `gw:nuln oil`.
```

Ventajas: el inline code nunca lo tocan otros plugins, es fácil de parsear y no colorea texto por accidente. Se procesa con `registerMarkdownPostProcessor` buscando solo `code` que empiecen por `gw:`.

### Disparador `/color:` con autocompletado
Para la experiencia "escribo y me sugiere", usar **`EditorSuggest`** de la API de Obsidian:
- Al escribir el disparador (p. ej. `gw:` o `/color:`), se abre un desplegable con búsqueda difusa entre los ~130 colores.
- Cada sugerencia muestra el **nombre + un mini-swatch del color** en la propia lista.
- Al seleccionar, inserta `` `gw:mephiston red` `` automáticamente.

Esto sustituye al comando actual y es mucho más cómodo.

### Piezas técnicas
| Componente | API de Obsidian | Función |
|------------|-----------------|---------|
| Autocompletado al escribir | `EditorSuggest` | Sugerir colores con muestra en vivo |
| Render en Lectura | `registerMarkdownPostProcessor` | Convertir `` `gw:...` `` en swatch |
| Render en Live Preview | `registerEditorExtension` (CodeMirror) | Ver el swatch también mientras editas |
| Estilos | `styles.css` (archivo aparte) | En vez de inyectar `<style>` |
| Colores propios / marcas | `PluginSettingTab` + `saveData` | Añadir pinturas de otras marcas |

---

## 4. Mejoras visuales (mejor que un simple recuadro)

El recuadro está bien, pero para **guías de pintura** hay ideas mucho más útiles:

### 4.1 Swatch enriquecido (evolución directa del recuadro)
En lugar de solo un cuadradito, una "píldora" con:
- Muestra de color redondeada.
- Nombre de la pintura.
- **Badge de la gama** (Base / Layer / Shade / Contrast / Dry / Technical) con color propio.
- Texto en negro o blanco **automático** según la luminancia del color (legibilidad).
- Tooltip con hex y gama al pasar el ratón.

### 4.2 🌟 Recetas de capas (la mejor idea para guías de pintura)
En pintura de miniaturas **no usas un color, usas una secuencia**: base → lavado → capa → luces. Un bloque de código dedicado que renderice la receta como una tira visual:

```gw-recipe
Cara del space marine
- base: rhinox hide
- shade: nuln oil
- layer: cadian fleshtone
- highlight: kislev flesh
```

Se renderiza como una **tira horizontal de muestras en orden**, con la etiqueta del paso debajo de cada una. De un vistazo ves toda la receta y en qué orden pintar. Esto es lo que de verdad convierte tus notas en guías profesionales.

### 4.3 Degradado de mezcla / highlight
Mostrar la transición entre dos colores (p. ej. base → luz) como un gradiente, para ilustrar el blending.

### 4.4 Panel de "paleta del proyecto"
Una vista lateral o bloque que recopila automáticamente **todas las pinturas usadas en la nota** — como una lista de la compra para saber qué botes necesitas antes de empezar.

### 4.5 Otras marcas
Soporte para **Vallejo, Army Painter, Scale75, AK** además de Citadel, seleccionable en ajustes. Muy útil si combinas gamas.

### 4.6 Gamas que faltan en la base de datos
Añadir las gamas modernas que hoy no están: **Contrast** (Black Templar, Blood Angels Red…), **Technical** (Nihilakh Oxide, Typhus Corrosion, Blood for the Blood God), **Air** y **Spray**.

---

## 5. Roadmap por fases

### ✅ Fase 0 — Hacer que cargue (COMPLETADA)
Sin esto nada aparece. Es lo mínimo para verlo en Obsidian.
- [x] Crear `manifest.json` (id, name, version, minAppVersion, description, author).
- [x] Crear `versions.json`.
- [x] Ejecutar `npm run build` → generar `main.js`.
- [x] Mover estilos a `styles.css`.
- [x] **Corregir `format: 'esm'` → `'cjs'` en esbuild** (Obsidian carga plugins como CommonJS; con ESM aparecía en la lista pero daba "No se pudo cargar").
- [x] Colocar la carpeta en `<vault>/.obsidian/plugins/gw-colors/` y activarlo.
- [x] **Verificado: aparece en la lista, carga y renderiza en modo Lectura.**

### ✅ Fase 1 — Render robusto (COMPLETADA)
- [x] Sustituir el escaneo de todo el texto por procesado de inline code `` `gw:...` ``.
- [x] Implementar el swatch enriquecido (4.1) con badge de gama y texto auto-contraste.
- [x] Corregir los errores de datos (`warplock bronze`, `pallid wych flesh`, `runelord brass`).
- [x] Comando + menú contextual "Marcar como color GW".

> **Estado a 24-jul-2026:** beta funcionando en modo Lectura. Solo renderiza en Lectura, no en Live Preview (eso es Fase 2).

### ✅ Hito de distribución — GitHub + BRAT (COMPLETADO)
- [x] Repositorio en GitHub: **https://github.com/miguel-arnaiz/obsidian-gw-colors**
- [x] Release `0.1.0` con `main.js` + `manifest.json` + `styles.css` como assets.
- [x] Instalación por **BRAT** verificada en iPhone (y válida también en escritorio).
- [x] Ciclo de actualización: `npm run build` → nueva release → *Check for updates* en BRAT.

> **Nota:** Self-hosted LiveSync no sincroniza la carpeta oculta `.obsidian`, así que el móvil no recibía el plugin. BRAT resuelve la distribución multi-dispositivo sin depender de eso.

### ✅ Fase 2 — Experiencia de escritura (COMPLETADA — v0.2.0)
- [x] Render también en Live Preview (extensión de CodeMirror). Muestra el swatch mientras editas y revela el texto crudo al poner el cursor encima.
- [x] `EditorSuggest` con el disparador `/color:` y búsqueda difusa + muestra en vivo; al elegir inserta `` `gw:Nombre` ``.

### 🟢 Fase 3 — Recetas de pintura (el diferenciador)
- [ ] Bloque `gw-recipe` que renderiza la tira de pasos (4.2).
- [ ] Panel/bloque de "paleta del proyecto" (4.4).

### 🔵 Fase 4 — Extras
- [ ] Ajustes: colores propios y otras marcas (Vallejo, etc.).
- [ ] Añadir gamas Contrast y Technical.
- [ ] Degradados de mezcla (4.3).
- [ ] (Opcional) Publicar en la comunidad de plugins de Obsidian.

---

## 6. Siguiente paso inmediato

El bloqueo real es la **Fase 0**. En cuanto exista `manifest.json` + `main.js`, el plugin aparecerá en Obsidian y podrás probar lo que ya está hecho. A partir de ahí, la **Fase 1** (render por inline code) y la **Fase 3** (recetas de capas) son las que más valor aportan a tus guías.

> ¿Quieres que implemente directamente la Fase 0 para que ya te aparezca en Obsidian, y de paso deje el render por inline code funcionando?
