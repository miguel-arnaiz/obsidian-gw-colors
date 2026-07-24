// main.ts
import {
    App,
    debounce,
    Editor,
    EditorPosition,
    EditorSuggest,
    EditorSuggestContext,
    EditorSuggestTriggerInfo,
    ItemView,
    Menu,
    Plugin,
    WorkspaceLeaf,
} from 'obsidian';
import {
    Decoration,
    DecorationSet,
    EditorView,
    ViewPlugin,
    ViewUpdate,
    WidgetType,
} from '@codemirror/view';
import { RangeSetBuilder } from '@codemirror/state';
import { syntaxTree } from '@codemirror/language';

// ---------------------------------------------------------------------------
// Base de datos de colores de Games Workshop
// Cada gama se define por separado y luego se "aplana" en un único mapa que
// guarda, para cada color, su hex y su gama (para pintar el badge).
// ---------------------------------------------------------------------------

type GWRange = 'base' | 'layer' | 'shade' | 'dry' | 'contrast' | 'technical';

interface GWColor {
    hex: string;
    range: GWRange;
}

const RANGE_LABEL: Record<GWRange, string> = {
    base: 'Base',
    layer: 'Layer',
    shade: 'Shade',
    dry: 'Dry',
    contrast: 'Contrast',
    technical: 'Technical',
};

const BASE_COLORS: Record<string, string> = {
    'abaddon black': '#000000',
    'averland sunset': '#fdb825',
    'caledor sky': '#396e9d',
    'castellan green': '#264715',
    'corax white': '#ffffff',
    'daemonette hide': '#696684',
    'death world forest': '#5a6c0d',
    'incubi darkness': '#0c474a',
    'jokaero orange': '#ee3a00',
    'khorne red': '#650001',
    'leadbelcher': '#888d8f',
    'macragge blue': '#0f3d7c',
    'mephiston red': '#960c09',
    'naggaroth night': '#3d3354',
    'rakarth flesh': '#a29e91',
    'rhinox hide': '#493435',
    'steel legion drab': '#5d4a2a',
    'the fang': '#436174',
    'waaagh! flesh': '#177f4b',
    'zandri dust': '#9e915c',
};

const LAYER_COLORS: Record<string, string> = {
    'administratum grey': '#949b9b',
    'ahriman blue': '#1f497d',
    'alaitoc blue': '#295b8f',
    'altdorf guard blue': '#1f56aa',
    'auric armour gold': '#c39840',
    'baharroth blue': '#58c1cd',
    'balor brown': '#875408',
    'baneblade brown': '#937063',
    'bestigor flesh': '#d08a47',
    'brass scorpion': '#b9982c',
    'cadian fleshtone': '#c77853',
    'caliban green': '#00401f',
    'castellax bronze': '#bc6b27',
    'dawnstone': '#70756e',
    'deepkin flesh': '#dfc29c',
    'dryad bark': '#33312a',
    "emperor's children": '#b94278',
    'evil sunz scarlet': '#c2191e',
    'fenrisian grey': '#719bb7',
    'fire dragon bright': '#f4791a',
    'flash gitz yellow': '#fff300',
    'fulgurite copper': '#e46f0a',
    "gehenna's gold": '#dfa800',
    'genestealer purple': '#7658a5',
    'gorechild brown': '#a14a2e',
    'grave guard bronze': '#a25629',
    'hashut copper': '#b7410e',
    'hoeth blue': '#4c78af',
    'ironbreaker': '#a1a6a9',
    'kabalite green': '#00a562',
    'kislev flesh': '#d6a875',
    'liberator gold': '#e7bd42',
    'lothern blue': '#34a2cf',
    'moot green': '#52b244',
    'mournfang brown': '#640909',
    'pallid wych flesh': '#cdcebe',
    'pink horror': '#90305d',
    'runelord brass': '#a17d3c',
    'screaming bell': '#c78417',
    'sycorax bronze': '#c7944a',
    'temple guard blue': '#339a8d',
    'troll slayer orange': '#f36c21',
    'tuskgor fur': '#883636',
    'ulthuan grey': '#c7e0d0',
    'ungor flesh': '#d6a875',
    'ushabti bone': '#d6ca98',
    'wazdakka red': '#8c0a0c',
    'white scar': '#ffffff',
    'wild rider red': '#ea2f28',
    'warplock bronze': '#5a4632',
    'xereus purple': '#47125a',
    'yriel yellow': '#ffda00',
};

const SHADE_COLORS: Record<string, string> = {
    'agrax earthshade': '#947551',
    'athonian camoshade': '#6b4d3a',
    'biel-tan green': '#1ba169',
    'carroburg crimson': '#a82946',
    'casandora yellow': '#fbb81c',
    'coelia greenshade': '#0a6e44',
    'drakenhof nightshade': '#125899',
    'druchii violet': '#7c4b8a',
    'fuegan orange': '#ea6445',
    'lamenters yellow': '#ffd900',
    'nuln oil': '#14100e',
    'reikland fleshshade': '#ca6c4d',
    'seraphim sepia': '#d5b894',
    'targor rageshade': '#a74226',
    'volupus pink': '#c6006a',
    'wyldwood': '#693c2b',
};

const DRY_COLORS: Record<string, string> = {
    'chronus blue': '#72a8c7',
    'eldar flesh': '#eac4a9',
    'golgfag brown': '#a0855c',
    'hexos palesun': '#fff200',
    'kindleflame': '#f79e86',
    'longbeard grey': '#cecc9e',
    'lucius lilac': '#b29cc1',
    'necron compound': '#828b8d',
    'nurgling green': '#849315',
    'praxeti white': '#ffffff',
    'ryza rust': '#ec6b28',
    'skullcrusher brass': '#cc9966',
    'slaanesh grey': '#ddd5e5',
    'sylvaneth bark': '#ac8a57',
    'terminatus stone': '#bdb192',
    'tyrant skull': '#ede7c7',
    'underhive ash': '#c4b6a8',
    'verminlord hide': '#7c6238',
    'wrack white': '#5a5a5a',
    'zamesi desert': '#dda026',
};

function buildColorDatabase(): Record<string, GWColor> {
    const db: Record<string, GWColor> = {};
    const add = (colors: Record<string, string>, range: GWRange) => {
        for (const [name, hex] of Object.entries(colors)) {
            db[name] = { hex, range };
        }
    };
    add(BASE_COLORS, 'base');
    add(LAYER_COLORS, 'layer');
    add(SHADE_COLORS, 'shade');
    add(DRY_COLORS, 'dry');
    return db;
}

const GW_COLORS: Record<string, GWColor> = buildColorDatabase();

// Prefijo que dispara el render en la nota. Se admite en cualquier caja.
const GW_PREFIX = 'gw:';
// Disparador del autocompletado mientras escribes.
const SUGGEST_TRIGGER = '/color:';

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------

/** Normaliza un nombre de color para buscarlo en la base de datos. */
function normalizeName(raw: string): string {
    return raw.toLowerCase().replace(/\s+/g, ' ').trim();
}

/** Pone en mayúscula la inicial de cada palabra, para mostrar bonito. */
function titleCase(name: string): string {
    return name.replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Busca un color por nombre (tolerante a mayúsculas/espacios). */
function lookupColor(rawName: string): GWColor | null {
    return GW_COLORS[normalizeName(rawName)] ?? null;
}

/** Convierte un hex (#rgb o #rrggbb) en {r,g,b}. */
function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
    let h = hex.replace('#', '').trim();
    if (h.length === 3) {
        h = h.split('').map((c) => c + c).join('');
    }
    if (h.length !== 6 || /[^0-9a-fA-F]/.test(h)) return null;
    return {
        r: parseInt(h.slice(0, 2), 16),
        g: parseInt(h.slice(2, 4), 16),
        b: parseInt(h.slice(4, 6), 16),
    };
}

/**
 * Devuelve '#000000' o '#ffffff' según cuál contraste mejor con el color de
 * fondo, usando la luminancia relativa (WCAG).
 */
function contrastText(hex: string): string {
    const rgb = hexToRgb(hex);
    if (!rgb) return '#000000';
    const toLinear = (c: number) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    const lum =
        0.2126 * toLinear(rgb.r) +
        0.7152 * toLinear(rgb.g) +
        0.0722 * toLinear(rgb.b);
    return lum > 0.4 ? '#000000' : '#ffffff';
}

// ---------------------------------------------------------------------------
// Render del swatch (compartido por: modo Lectura, Live Preview y sugerencias)
// ---------------------------------------------------------------------------

function createSwatchElement(displayName: string, color: GWColor | null): HTMLElement {
    if (!color) {
        const unknown = createSpan({ cls: 'gw-swatch gw-swatch--unknown' });
        unknown.setAttribute('title', 'Color GW no reconocido. Revisa el nombre.');
        unknown.createSpan({ cls: 'gw-swatch__chip' });
        unknown.createSpan({ cls: 'gw-swatch__name', text: displayName || '¿?' });
        unknown.createSpan({ cls: 'gw-swatch__badge', text: '?' });
        return unknown;
    }

    const textColor = contrastText(color.hex);
    const pill = createSpan({ cls: 'gw-swatch' });
    pill.style.setProperty('--gw-color', color.hex);
    pill.style.setProperty('--gw-text', textColor);
    pill.setAttribute('title', `${displayName.toUpperCase()}\n${RANGE_LABEL[color.range]} · ${color.hex.toUpperCase()}`);
    pill.dataset.range = color.range;

    pill.createSpan({ cls: 'gw-swatch__chip' });
    pill.createSpan({ cls: 'gw-swatch__name', text: displayName });
    pill.createSpan({ cls: 'gw-swatch__badge', text: RANGE_LABEL[color.range] });
    return pill;
}

// ---------------------------------------------------------------------------
// Recetas de pintura (bloque ```gw-recipe```) y extracción de colores
// ---------------------------------------------------------------------------

interface RecipeStep {
    label: string;
    name: string;
}

interface Recipe {
    title: string | null;
    steps: RecipeStep[];
}

/**
 * Parsea el contenido de un bloque gw-recipe. Formato flexible:
 *   Título opcional en la primera línea (sin ":")
 *   - base: rhinox hide
 *   - shade: nuln oil
 *   layer: cadian fleshtone        (el guion es opcional)
 *   kislev flesh                   (paso sin etiqueta)
 */
function parseRecipe(source: string): Recipe {
    const lines = source
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l.length > 0);

    let title: string | null = null;
    const steps: RecipeStep[] = [];

    for (const raw of lines) {
        const line = raw.replace(/^[-*]\s*/, '');
        const colon = line.indexOf(':');
        if (colon >= 0) {
            const label = line.slice(0, colon).trim();
            const name = line.slice(colon + 1).trim();
            if (name) steps.push({ label, name });
        } else if (title === null && steps.length === 0) {
            title = line;
        } else {
            steps.push({ label: '', name: line });
        }
    }

    return { title, steps };
}

/** Renderiza una receta como una tira de pasos con flechas. */
function renderRecipe(recipe: Recipe, container: HTMLElement) {
    const card = container.createDiv({ cls: 'gw-recipe' });
    if (recipe.title) card.createDiv({ cls: 'gw-recipe__title', text: recipe.title });

    const strip = card.createDiv({ cls: 'gw-recipe__steps' });
    recipe.steps.forEach((step, i) => {
        if (i > 0) strip.createSpan({ cls: 'gw-recipe__arrow', text: '→' });

        const color = lookupColor(step.name);
        const stepEl = strip.createDiv({ cls: 'gw-recipe__step' });

        const chip = stepEl.createDiv({ cls: 'gw-recipe__chip' });
        if (color) {
            chip.style.backgroundColor = color.hex;
            chip.setAttribute('title', `${titleCase(step.name)}\n${RANGE_LABEL[color.range]} · ${color.hex.toUpperCase()}`);
        } else {
            chip.addClass('gw-recipe__chip--unknown');
            chip.setAttribute('title', 'Color GW no reconocido');
        }

        if (step.label) stepEl.createDiv({ cls: 'gw-recipe__step-label', text: step.label });
        stepEl.createDiv({ cls: 'gw-recipe__name', text: color ? titleCase(step.name) : step.name });
        if (color) stepEl.createDiv({ cls: 'gw-recipe__range', text: RANGE_LABEL[color.range] });
    });
}

/** Extrae todos los nombres de color usados en un markdown (inline + recetas). */
function extractColorsFromMarkdown(md: string): string[] {
    const names: string[] = [];

    const inline = /`gw:([^`\n]+)`/gi;
    let m: RegExpExecArray | null;
    while ((m = inline.exec(md))) names.push(m[1].trim());

    const blocks = /```+\s*gw-recipe\s*\n([\s\S]*?)```+/gi;
    let b: RegExpExecArray | null;
    while ((b = blocks.exec(md))) {
        parseRecipe(b[1]).steps.forEach((s) => names.push(s.name));
    }

    return names;
}

// ---------------------------------------------------------------------------
// Panel "Paleta del proyecto": vista lateral con las pinturas de la nota
// ---------------------------------------------------------------------------

const PALETTE_VIEW_TYPE = 'gw-palette-view';
const RANGE_ORDER: GWRange[] = ['base', 'layer', 'shade', 'dry', 'contrast', 'technical'];

class GWPaletteView extends ItemView {
    constructor(leaf: WorkspaceLeaf) {
        super(leaf);
    }

    getViewType(): string {
        return PALETTE_VIEW_TYPE;
    }

    getDisplayText(): string {
        return 'Paleta del proyecto';
    }

    getIcon(): string {
        return 'palette';
    }

    async onOpen(): Promise<void> {
        await this.render();
    }

    async render(): Promise<void> {
        const root = this.contentEl;
        root.empty();
        root.addClass('gw-palette');
        root.createEl('h4', { text: 'Paleta del proyecto', cls: 'gw-palette__title' });

        const file = this.app.workspace.getActiveFile();
        if (!file) {
            root.createEl('p', { text: 'Abre una nota para ver sus pinturas.', cls: 'gw-palette__empty' });
            return;
        }

        root.createEl('div', { text: file.basename, cls: 'gw-palette__file' });

        const md = await this.app.vault.cachedRead(file);
        const names = extractColorsFromMarkdown(md);
        if (names.length === 0) {
            root.createEl('p', { text: 'Esta nota no usa colores GW todavía.', cls: 'gw-palette__empty' });
            return;
        }

        // Contar usos por color (normalizado).
        const counts = new Map<string, { display: string; count: number; color: GWColor | null }>();
        for (const name of names) {
            const key = normalizeName(name);
            const existing = counts.get(key);
            if (existing) {
                existing.count++;
            } else {
                counts.set(key, { display: titleCase(key), count: 1, color: lookupColor(name) });
            }
        }

        root.createEl('div', {
            text: `${counts.size} pintura${counts.size === 1 ? '' : 's'} · ${names.length} uso${names.length === 1 ? '' : 's'}`,
            cls: 'gw-palette__sub',
        });

        // Agrupar por gama.
        const groups = new Map<string, { display: string; count: number; color: GWColor | null }[]>();
        for (const entry of counts.values()) {
            const groupKey = entry.color ? entry.color.range : 'unknown';
            if (!groups.has(groupKey)) groups.set(groupKey, []);
            groups.get(groupKey)!.push(entry);
        }

        const orderedKeys = [...RANGE_ORDER.filter((r) => groups.has(r)), ...(groups.has('unknown') ? ['unknown'] : [])];
        for (const groupKey of orderedKeys) {
            const label = groupKey === 'unknown' ? 'No reconocidos' : RANGE_LABEL[groupKey as GWRange];
            root.createEl('div', { text: label, cls: 'gw-palette__group-title' });

            const entries = groups.get(groupKey)!.sort((a, b) => a.display.localeCompare(b.display));
            for (const entry of entries) {
                const row = root.createDiv({ cls: 'gw-palette__row' });
                row.appendChild(createSwatchElement(entry.display, entry.color));
                if (entry.count > 1) row.createSpan({ cls: 'gw-palette__count', text: `×${entry.count}` });
            }
        }
    }
}

// ---------------------------------------------------------------------------
// Live Preview: extensión de CodeMirror que decora `gw:...` con el swatch
// ---------------------------------------------------------------------------

class SwatchWidget extends WidgetType {
    constructor(readonly displayName: string, readonly color: GWColor | null) {
        super();
    }

    eq(other: SwatchWidget): boolean {
        return (
            other.displayName === this.displayName &&
            other.color?.hex === this.color?.hex &&
            other.color?.range === this.color?.range
        );
    }

    toDOM(): HTMLElement {
        return createSwatchElement(this.displayName, this.color);
    }

    ignoreEvent(): boolean {
        return false;
    }
}

const INLINE_GW_RE = /`(gw:[^`\n]+)`/gi;

function buildLivePreviewDecorations(view: EditorView): DecorationSet {
    const builder = new RangeSetBuilder<Decoration>();
    const selection = view.state.selection;

    for (const { from, to } of view.visibleRanges) {
        const text = view.state.doc.sliceString(from, to);
        let match: RegExpExecArray | null;
        INLINE_GW_RE.lastIndex = 0;
        while ((match = INLINE_GW_RE.exec(text))) {
            const start = from + match.index;
            const end = start + match[0].length;

            // Confirmar que es inline code de verdad (no un bloque de código).
            let isInlineCode = false;
            syntaxTree(view.state).iterate({
                from: start + 1,
                to: start + 2,
                enter: (node) => {
                    if (node.type.name.includes('inline-code')) isInlineCode = true;
                },
            });
            if (!isInlineCode) continue;

            // Si el cursor/selección toca el fragmento, mostramos el texto crudo
            // para poder editarlo.
            const cursorInside = selection.ranges.some((r) => r.from <= end && r.to >= start);
            if (cursorInside) continue;

            const rawName = match[1].slice(GW_PREFIX.length).trim();
            const color = lookupColor(rawName);
            builder.add(start, end, Decoration.replace({ widget: new SwatchWidget(rawName, color) }));
        }
    }

    return builder.finish();
}

const gwLivePreviewExtension = ViewPlugin.fromClass(
    class {
        decorations: DecorationSet;

        constructor(view: EditorView) {
            this.decorations = buildLivePreviewDecorations(view);
        }

        update(update: ViewUpdate) {
            if (update.docChanged || update.viewportChanged || update.selectionSet) {
                this.decorations = buildLivePreviewDecorations(update.view);
            }
        }
    },
    { decorations: (v) => v.decorations }
);

// ---------------------------------------------------------------------------
// Autocompletado: escribe /color:<algo> y sugiere colores con muestra en vivo
// ---------------------------------------------------------------------------

interface ColorSuggestion {
    name: string;
    color: GWColor;
}

/** Puntúa la coincidencia de una consulta contra un nombre (0 = no coincide). */
function matchScore(name: string, query: string): number {
    const n = name.toLowerCase();
    const q = query.toLowerCase();
    if (!q) return 1;
    if (n === q) return 100;
    if (n.startsWith(q)) return 80;
    if (n.includes(q)) return 60;
    // Subsecuencia difusa: m-e-p coincide con "mephiston".
    let qi = 0;
    for (let i = 0; i < n.length && qi < q.length; i++) {
        if (n[i] === q[qi]) qi++;
    }
    return qi === q.length ? 30 : 0;
}

class GWColorSuggest extends EditorSuggest<ColorSuggestion> {
    constructor(app: App) {
        super(app);
    }

    onTrigger(cursor: EditorPosition, editor: Editor): EditorSuggestTriggerInfo | null {
        const line = editor.getLine(cursor.line).slice(0, cursor.ch);
        const idx = line.toLowerCase().lastIndexOf(SUGGEST_TRIGGER);
        if (idx === -1) return null;

        // Todo lo que va después del disparador es la consulta; si contiene un
        // backtick significa que ya está cerrado y no debemos disparar.
        const query = line.slice(idx + SUGGEST_TRIGGER.length);
        if (query.includes('`')) return null;

        return {
            start: { line: cursor.line, ch: idx },
            end: cursor,
            query,
        };
    }

    getSuggestions(context: EditorSuggestContext): ColorSuggestion[] {
        const query = normalizeName(context.query);
        const all: ColorSuggestion[] = Object.entries(GW_COLORS).map(([name, color]) => ({ name, color }));

        return all
            .map((s) => ({ s, score: matchScore(s.name, query) }))
            .filter((x) => x.score > 0)
            .sort((a, b) => b.score - a.score || a.s.name.localeCompare(b.s.name))
            .slice(0, 50)
            .map((x) => x.s);
    }

    renderSuggestion(item: ColorSuggestion, el: HTMLElement): void {
        el.addClass('gw-suggest');
        el.appendChild(createSwatchElement(titleCase(item.name), item.color));
    }

    selectSuggestion(item: ColorSuggestion): void {
        const context = this.context;
        if (!context) return;
        const insert = '`' + GW_PREFIX + titleCase(item.name) + '`';
        context.editor.replaceRange(insert, context.start, context.end);
        context.editor.setCursor({
            line: context.start.line,
            ch: context.start.ch + insert.length,
        });
    }
}

// ---------------------------------------------------------------------------
// Plugin
// ---------------------------------------------------------------------------

export default class GWColorsPlugin extends Plugin {
    async onload() {
        console.log('Loading GW Colors plugin');

        // 1) Render en modo Lectura.
        this.registerMarkdownPostProcessor((element) => this.processInlineCode(element));

        // 2) Render en Live Preview (mientras editas).
        this.registerEditorExtension(gwLivePreviewExtension);

        // 3) Autocompletado con /color:.
        this.registerEditorSuggest(new GWColorSuggest(this.app));

        // 4) Bloque de receta ```gw-recipe```.
        this.registerMarkdownCodeBlockProcessor('gw-recipe', (source, el) => {
            renderRecipe(parseRecipe(source), el);
        });

        // 5) Panel "Paleta del proyecto" (vista lateral).
        this.registerView(PALETTE_VIEW_TYPE, (leaf) => new GWPaletteView(leaf));
        this.addRibbonIcon('palette', 'Paleta del proyecto GW', () => this.activatePalette());
        this.addCommand({
            id: 'open-gw-palette',
            name: 'Abrir la Paleta del proyecto',
            callback: () => this.activatePalette(),
        });

        // Refrescar la paleta cuando cambias de nota o la editas (con rebote).
        const refresh = debounce(() => this.refreshPalette(), 400, true);
        this.registerEvent(this.app.workspace.on('active-leaf-change', () => refresh()));
        this.registerEvent(this.app.workspace.on('editor-change', () => refresh()));

        // 6) Comando: envolver la selección (o palabra) como `gw:...`.
        this.addCommand({
            id: 'wrap-gw-color',
            name: 'Insertar color GW (envolver selección)',
            editorCallback: (editor: Editor) => this.wrapSelectionAsColor(editor),
        });

        // 7) Menú contextual del editor con la misma acción.
        this.registerEvent(
            this.app.workspace.on('editor-menu', (menu: Menu, editor: Editor) => {
                if (!editor.getSelection()) return;
                menu.addItem((item) =>
                    item
                        .setTitle('Marcar como color GW')
                        .setIcon('palette')
                        .onClick(() => this.wrapSelectionAsColor(editor))
                );
            })
        );
    }

    onunload() {
        console.log('Unloading GW Colors plugin');
    }

    /** Abre (o revela) el panel de la paleta en la barra lateral derecha. */
    private async activatePalette() {
        const { workspace } = this.app;
        let leaf = workspace.getLeavesOfType(PALETTE_VIEW_TYPE)[0];
        if (!leaf) {
            const right = workspace.getRightLeaf(false);
            if (!right) return;
            leaf = right;
            await leaf.setViewState({ type: PALETTE_VIEW_TYPE, active: true });
        }
        workspace.revealLeaf(leaf);
    }

    /** Re-renderiza el panel de la paleta si está abierto. */
    private refreshPalette() {
        for (const leaf of this.app.workspace.getLeavesOfType(PALETTE_VIEW_TYPE)) {
            if (leaf.view instanceof GWPaletteView) leaf.view.render();
        }
    }

    /** Envuelve la selección actual (o la palabra bajo el cursor) en `gw:...`. */
    private wrapSelectionAsColor(editor: Editor) {
        const selection = editor.getSelection();
        if (selection) {
            editor.replaceSelection('`' + GW_PREFIX + selection.trim() + '`');
            return;
        }
        const cursor = editor.getCursor();
        const line = editor.getLine(cursor.line);
        let start = cursor.ch;
        let end = cursor.ch;
        while (start > 0 && /[a-zA-Z'!\- ]/.test(line[start - 1])) start--;
        while (end < line.length && /[a-zA-Z'!\- ]/.test(line[end])) end++;
        const word = line.slice(start, end).trim();
        if (!word) return;
        editor.replaceRange('`' + GW_PREFIX + word + '`', { line: cursor.line, ch: start }, { line: cursor.line, ch: end });
    }

    /**
     * Modo Lectura: sustituye los <code> que empiezan por gw: por un swatch.
     * No toca ningún otro texto.
     */
    private processInlineCode(root: HTMLElement) {
        const codes = root.querySelectorAll('code');
        codes.forEach((code) => {
            const text = code.textContent || '';
            if (!text.toLowerCase().startsWith(GW_PREFIX)) return;
            const rawName = text.slice(GW_PREFIX.length).trim();
            code.replaceWith(createSwatchElement(rawName, lookupColor(rawName)));
        });
    }
}
