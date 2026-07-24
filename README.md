# GW Colors — Obsidian plugin

Muestra swatches de colores de **Games Workshop** en tus guías de pintura de miniaturas de Obsidian. Escribe el nombre de una pintura en *inline code* con el prefijo `gw:` y se renderiza una píldora con el color real, el badge de gama (Base / Layer / Shade / Dry) y el texto en blanco o negro según contraste.

## Ejemplo

```
Cara: base `gw:rhinox hide`, lavado `gw:nuln oil`, capa `gw:cadian fleshtone`, luces `gw:kislev flesh`.
```

Cámbialo a **modo Lectura** para ver los colores. Un nombre no reconocido se muestra rayado con un `?` para detectar erratas.

## Instalación

### Con BRAT (recomendado, funciona en móvil)

1. Instala el plugin **BRAT** (Beta Reviewer's Auto-update Tool) desde la tienda de complementos de la comunidad de Obsidian.
2. En BRAT: *Add Beta plugin* y pega la URL de este repositorio de GitHub.
3. Actívalo en **Ajustes → Complementos de la comunidad**.

Para actualizar a una versión nueva, usa *Check for updates* en BRAT.

### Manual

Copia `main.js`, `manifest.json` y `styles.css` a `<vault>/.obsidian/plugins/gw-colors/` y activa el plugin.

## Desarrollo

```bash
npm install
npm run build   # genera main.js (formato CommonJS, requerido por Obsidian)
```

Fases implementadas: render en modo Lectura y Live Preview, autocompletado `/color:`, bloque `gw-recipe` (recetas de capas) y panel "Paleta del proyecto".

## Estado

Beta funcional (Fases 0 y 1): render por `gw:...` en modo Lectura, swatch enriquecido y base de datos de ~130 colores de Citadel.
