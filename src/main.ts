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

type GWRange = 'base' | 'layer' | 'shade' | 'contrast' | 'dry' | 'technical' | 'glaze';

interface GWColor {
    hex: string;
    range: GWRange;
}

const RANGE_LABEL: Record<GWRange, string> = {
    base: 'Base',
    layer: 'Layer',
    shade: 'Shade',
    contrast: 'Contrast',
    dry: 'Dry',
    technical: 'Technical',
    glaze: 'Glaze',
};

// Datos extraídos de la Citadel Painting System (paintpad.app), leyendo el hex
// exacto de cada muestra. Gamas: Base, Layer, Shade, Contrast, Dry, Technical, Glaze.
// (Se omiten Air y Spray por ser duplicados/imprimaciones, y Texture por ser pastas.)

const BASE_COLORS: Record<string, string> = {
    'abaddon black': '#000000',
    'averland sunset': '#fbba00',
    'balthasar gold': '#7a3e09',
    'barak-nar burgundy': '#4e293b',
    "bugman's glow": '#8c5144',
    'caledor sky': '#3a679b',
    'caliban green': '#003b1e',
    'castellan green': '#3a4c21',
    'catachan fleshtone': '#4e3831',
    'celestra grey': '#9baeae',
    'ceramite white': '#ffffff',
    'corax white': '#ececec',
    'corvus black': '#1d1d1b',
    'daemonette hide': '#746e8b',
    'death guard green': '#737a51',
    'death korps drab': '#4a4c40',
    'deathworld forest': '#686d2d',
    'dryad bark': '#3b352e',
    'gal vorbak red': '#55323e',
    'grey knights steel': '#93c5e2',
    'grey seer': '#c6c6c6',
    'hobgrot hide': '#a1812a',
    'incubi darkness': '#0e4445',
    'ionrach skin': '#ddccb9',
    'iron hands steel': '#8e9295',
    'iron warriors': '#3c3432',
    'jokaero orange': '#e52d12',
    'kantor blue': '#0d244e',
    'khorne red': '#6b0e02',
    'leadbelcher': '#455051',
    'lupercal green': '#022c2f',
    'macragge blue': '#193a79',
    'mechanicus standard grey': '#454f50',
    'mephiston red': '#9b130b',
    'morghast bone': '#c9b483',
    'mournfang brown': '#681409',
    'naggaroth night': '#443655',
    'night lords blue': '#043660',
    'nocturne green': '#1e322b',
    'orruk flesh': '#8cc276',
    'phoenician purple': '#471352',
    'rakarth flesh': '#aca394',
    'ratskin flesh': '#b36d48',
    'retributor armour': '#cb9320',
    'rhinox hide': '#4e3433',
    'runelord brass': '#4c3d2e',
    'screamer pink': '#821a41',
    'screaming bell': '#ae430a',
    'steel legion drab': '#685733',
    'stegadon scale green': '#014360',
    'the fang': '#4a667b',
    'thondia brown': '#54302a',
    'thousand sons blue': '#025573',
    'waaagh! flesh': '#295628',
    'warplock bronze': '#573a3a',
    'wraithbone': '#e6dbbe',
    'xv-88': '#7a4e1c',
    'zandri dust': '#a89757',
};

const LAYER_COLORS: Record<string, string> = {
    'administratum grey': '#9da099',
    'ahriman blue': '#007c8f',
    'alaitoc blue': '#305688',
    'altdorf guard blue': '#2a4b9b',
    'auric armour gold': '#e0a508',
    'baharroth blue': '#64bfce',
    'balor brown': '#925e06',
    'baneblade brown': '#99816b',
    'bestigor flesh': '#d68c50',
    'bloodreaver flesh': '#784d4b',
    'blue horror': '#b0c2d8',
    'brass scorpion': '#904f09',
    'cadian fleshtone': '#cb7853',
    'calgar blue': '#456eb4',
    'canoptek alloy': '#aa918b',
    'castellax bronze': '#784d4b',
    'dark reaper': '#425553',
    'dawnstone': '#7a7d74',
    'deathclaw brown': '#b96a52',
    'dechala lilac': '#c0a8d0',
    'deepkin flesh': '#deded2',
    'doombull brown': '#5e0c0a',
    'dorn yellow': '#fff054',
    'elysian green': '#81932f',
    "emperor's children": '#bd4074',
    'eshin grey': '#545658',
    'evil sunz scarlet': '#bf1111',
    'fenrisian grey': '#789dbb',
    'fire dragon bright': '#f0844b',
    'flash gitz yellow': '#ffed00',
    'flayed one flesh': '#e8c087',
    'fulgrim pink': '#f4b7d3',
    'fulgurite copper': '#e0a861',
    'gauss blaster green': '#90c4aa',
    "gehenna's gold": '#c07009',
    'genestealer purple': '#7c5ba3',
    'gorthor brown': '#c07009',
    'hashut copper': '#a4520f',
    'hoeth blue': '#507eb4',
    'ironbreaker': '#7c8386',
    'kabalite green': '#008560',
    'kakophoni purple': '#9173ae',
    'karak stone': '#c1a068',
    'kislev flesh': '#c9a073',
    'knight-questor flesh': '#a16564',
    'krieg khaki': '#c9c17e',
    'liberator gold': '#b98d3a',
    'loren forest': '#5c7426',
    'lothern blue': '#3ba1d0',
    'lugganath orange': '#f4a188',
    'moot green': '#56aa2e',
    'nurgling green': '#8fa15f',
    'ogryn camo': '#a9ae40',
    'pallid wych flesh': '#d6d5c4',
    'phalanx yellow': '#fede32',
    'pink horror': '#96325c',
    'runefang steel': '#a8b2b8',
    'runelord brass': '#b4a899',
    'russ grey': '#54758a',
    'screaming skull': '#dad8a6',
    'skarsnik green': '#5f8f67',
    'skavenblight dinge': '#4f4740',
    'skrag brown': '#944b07',
    'skullcrusher brass': '#e9a84c',
    'slaanesh grey': '#958f9a',
    'sons of horus green': '#08566a',
    'sotek green': '#0e6875',
    'squig orange': '#af4d3e',
    'stormhost silver': '#abb9be',
    'stormvermin fur': '#7c7269',
    'straken green': '#6f8515',
    'sybarite green': '#3aa063',
    'sycorax bronze': '#b09572',
    'tallarn sand': '#aa7d00',
    'tau light ochre': '#c16f09',
    'teclis blue': '#397bbf',
    'temple guard blue': '#39998d',
    'thunderhawk blue': '#467379',
    'troll slayer orange': '#eb641e',
    'tuskgor fur': '#8e3733',
    'ulthuan grey': '#d3e3de',
    'ungor flesh': '#dbac62',
    'ushabti bone': '#c5c180',
    'vulkan green': '#304635',
    'warboss green': '#3c7c54',
    'warpfiend grey': '#757179',
    'warpstone glow': '#277227',
    'wazdakka red': '#8d1207',
    'white scar': '#ffffff',
    'wild rider red': '#e12318',
    'word bearers red': '#650c12',
    'xereus purple': '#4b225b',
    'yriel yellow': '#ffd900',
    'zamesi desert': '#e0a407',
};

const SHADE_COLORS: Record<string, string> = {
    'agrax earthshade': '#474225',
    'agrax earthshade gloss': '#474225',
    'athonian camoshade': '#5c7a13',
    'berserker bloodshade': '#c03e61',
    'biel-tan green': '#008742',
    'carroburg crimson': '#a60961',
    'casandora yellow': '#fdc600',
    'coelia greenshade': '#006e65',
    'cryptek armourshade gloss': '#866767',
    'drakenhof nightshade': '#075396',
    'druchii violet': '#6a2073',
    'fuegan orange': '#b75e19',
    'kroak green': '#98c6a4',
    'mortarion grime': '#bfb74e',
    'nuln oil': '#000000',
    'nuln oil gloss': '#000000',
    'poxwalker': '#82adae',
    'reikland fleshshade': '#af2409',
    'reikland fleshshade gloss': '#af2409',
    'seraphim sepia': '#ce691d',
    'soulblight grey': '#b6b1b3',
    'targor rageshade': '#7d6e7f',
    'tyran blue': '#4b9ecd',
};

const CONTRAST_COLORS: Record<string, string> = {
    'aeldari emerald': '#017468',
    'aethermatic blue': '#86c0ca',
    'aggaros dunes': '#d4be78',
    'akhelian green': '#127f9e',
    'apothecary white': '#f7fcff',
    'asurmen blue': '#01619d',
    'baal red': '#cd1a27',
    'bad moon yellow': '#fcc60a',
    'basilicanum grey': '#9d9d9d',
    'black legion': '#383636',
    'black templar': '#6f6f6f',
    'blood angels red': '#be1a2d',
    'briar queen chill': '#6facbb',
    'celestium blue': '#154d88',
    'creed camo': '#679577',
    'cygor brown': '#784d4b',
    'dark angels green': '#075246',
    'darkoath flesh': '#dfb899',
    'doomfire magenta': '#d1017c',
    'dreadful visage': '#c4b0c2',
    'flesh tearers red': '#89171b',
    'frostheart': '#01577d',
    'fyreslayer flesh': '#be7a6f',
    "garaghak's sewer": '#6f5128',
    'gore-grunta fur': '#923d11',
    'gryph-charger grey': '#aeccdd',
    'gryph-hound orange': '#ea643f',
    'guilliman flesh': '#d4a79b',
    'gutrippa flesh': '#628e62',
    'hexwraith flame': '#3d8840',
    'imperial fist': '#fcae16',
    'ironjawz yellow': '#dbaa3f',
    'iyanden yellow': '#fdc743',
    'karandras green': '#02803a',
    'kroxigor scales': '#01778a',
    'leviadon blue': '#04365e',
    'leviathan purple': '#1c034c',
    'luxion purple': '#360b62',
    'magmadroth flame': '#e05427',
    'magos purple': '#c3aec5',
    'mantis warriors green': '#5f8a3e',
    'militarum green': '#9f9f55',
    'nazdreg yellow': '#dc9c24',
    'nighthaunt gloom': '#466a78',
    'ork flesh': '#108235',
    'plaguebearer flesh': '#ccd0ab',
    'pylar glacier': '#3baee5',
    'ratling grime': '#696463',
    'shyish purple': '#5b406f',
    'sigvald burgundy': '#6b014c',
    'skeleton horde': '#eee3c5',
    'snakebite leather': '#b56e25',
    'space wolves grey': '#93b2ca',
    'stormfiend': '#015580',
    'striking scorpion green': '#08833e',
    'talassar blue': '#137dc1',
    'terradon turquoise': '#1693a9',
    'ultramarine blue': '#2a5887',
    'volupus pink': '#900845',
    'warp lightning': '#259856',
    'wyldwood': '#705552',
};

const DRY_COLORS: Record<string, string> = {
    'astorath red': '#ae2d22',
    'changeling pink': '#f4b7d3',
    'chronus blue': '#5698d2',
    'dawnstone': '#7a7d74',
    'eldar flesh': '#eec585',
    'etherium blue': '#b0c2d7',
    'golden griffon': '#ac8f47',
    'golgfag brown': '#9a542e',
    'hellion green': '#90c4aa',
    'hexos palesun': '#fff054',
    'hoeth blue': '#507eb4',
    'imrik blue': '#058dc1',
    'kindleflame': '#f4a28a',
    'longbeard grey': '#e6e3cf',
    'lucius lilac': '#c0a8d1',
    'necron compound': '#7c8386',
    'niblet green': '#4e8d27',
    'nurgling green': '#8fa15f',
    'praxeti white': '#ffffff',
    'ryza rust': '#eb641e',
    'sigmarite': '#d7ab59',
    'skink blue': '#64bfce',
    'slaanesh grey': '#958f9a',
    'stormfang': '#6689ae',
    'sylvaneth bark': '#5d503d',
    'terminatus stone': '#d4bd81',
    'thunderhawk blue': '#467379',
    'tyrant skull': '#d5ca85',
    'underhive ash': '#c9c17e',
    'verminlord hide': '#873833',
    'wrack white': '#dedada',
};

const TECHNICAL_COLORS: Record<string, string> = {
    'ardcoat': '#ffffff',
    'blood for the blood god': '#670d0e',
    'contrast medium': '#ffffff',
    'imperial primer': '#242021',
    'lahmian medium': '#ffffff',
    'liquid green stuff': '#114433',
    'mordant earth': '#1d1d1b',
    'nihilakh oxide': '#6db69e',
    'nurgles rot': '#a48c22',
    'soulstone blue': '#004bf9',
    'spiritstone red': '#ff512d',
    'stormshield': '#ffffff',
    'tesseract glow': '#49ad33',
    'typhus corrosion': '#453c2b',
    'waystone green': '#00bf00',
};

const GLAZE_COLORS: Record<string, string> = {
    'bloodletter': '#e30613',
    'guilliman blue': '#007ac3',
    'lamenters yellow': '#ffed00',
    'waywatcher green': '#40ab35',
};

function buildColorDatabase(): Record<string, GWColor> {
    const db: Record<string, GWColor> = {};
    // Precedencia: si un nombre existe en varias gamas, gana la primera añadida.
    const add = (colors: Record<string, string>, range: GWRange) => {
        for (const [name, hex] of Object.entries(colors)) {
            if (!(name in db)) db[name] = { hex, range };
        }
    };
    add(BASE_COLORS, 'base');
    add(LAYER_COLORS, 'layer');
    add(SHADE_COLORS, 'shade');
    add(CONTRAST_COLORS, 'contrast');
    add(DRY_COLORS, 'dry');
    add(TECHNICAL_COLORS, 'technical');
    add(GLAZE_COLORS, 'glaze');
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

const INLINE_NAME_RE = /`gw:([^`\n]+)`/gi;
const RECIPE_BLOCK_RE = /```+\s*gw-recipe\s*\n([\s\S]*?)```+/gi;

/** Extrae todos los nombres de color usados en un markdown (inline + recetas). */
function extractColorsFromMarkdown(md: string): string[] {
    const names: string[] = [];

    INLINE_NAME_RE.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = INLINE_NAME_RE.exec(md))) names.push(m[1].trim());

    RECIPE_BLOCK_RE.lastIndex = 0;
    let b: RegExpExecArray | null;
    while ((b = RECIPE_BLOCK_RE.exec(md))) {
        parseRecipe(b[1]).steps.forEach((s) => names.push(s.name));
    }

    return names;
}

// ---------------------------------------------------------------------------
// Panel "Paleta del proyecto": vista lateral con las pinturas de la nota
// ---------------------------------------------------------------------------

const PALETTE_VIEW_TYPE = 'gw-palette-view';
const RANGE_ORDER: GWRange[] = ['base', 'layer', 'shade', 'contrast', 'dry', 'technical', 'glaze'];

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

    const tree = syntaxTree(view.state);

    for (const { from, to } of view.visibleRanges) {
        const text = view.state.doc.sliceString(from, to);
        let match: RegExpExecArray | null;
        INLINE_GW_RE.lastIndex = 0;
        while ((match = INLINE_GW_RE.exec(text))) {
            const start = from + match.index;
            const end = start + match[0].length;

            // Confirmar que es inline code de verdad (no un bloque de código).
            let isInlineCode = false;
            tree.iterate({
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

// Se calcula una sola vez: GW_COLORS no cambia en tiempo de ejecución.
const ALL_COLOR_SUGGESTIONS: ColorSuggestion[] = Object.entries(GW_COLORS).map(([name, color]) => ({ name, color }));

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

        return ALL_COLOR_SUGGESTIONS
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
