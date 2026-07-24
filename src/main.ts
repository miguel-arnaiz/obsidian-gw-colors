// main.ts
import { Plugin, Editor, Menu } from 'obsidian';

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

// Prefijo que dispara el render. Se admite en minúsculas/mayúsculas.
const GW_PREFIX = 'gw:';

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------

/** Normaliza un nombre de color para buscarlo en la base de datos. */
function normalizeName(raw: string): string {
    return raw.toLowerCase().replace(/\s+/g, ' ').trim();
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
// Plugin
// ---------------------------------------------------------------------------

export default class GWColorsPlugin extends Plugin {
    async onload() {
        console.log('Loading GW Colors plugin');

        // Render en modo Lectura: solo tocamos los `code` que empiezan por gw:
        this.registerMarkdownPostProcessor((element) => {
            this.processInlineCode(element);
        });

        // Comando: envolver la selección (o palabra) como `gw:...`
        this.addCommand({
            id: 'wrap-gw-color',
            name: 'Insertar color GW (envolver selección)',
            editorCallback: (editor: Editor) => this.wrapSelectionAsColor(editor),
        });

        // Menú contextual del editor con la misma acción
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

    /** Envuelve la selección actual (o la palabra bajo el cursor) en `gw:...`. */
    private wrapSelectionAsColor(editor: Editor) {
        const selection = editor.getSelection();
        if (selection) {
            editor.replaceSelection('`' + GW_PREFIX + selection.trim() + '`');
            return;
        }
        // Sin selección: intentamos la palabra/frase bajo el cursor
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
     * Busca elementos <code> cuyo contenido empiece por el prefijo gw: y los
     * sustituye por un swatch enriquecido. No toca ningún otro texto.
     */
    private processInlineCode(root: HTMLElement) {
        const codes = root.querySelectorAll('code');
        codes.forEach((code) => {
            const text = code.textContent || '';
            if (!text.toLowerCase().startsWith(GW_PREFIX)) return;

            const rawName = text.slice(GW_PREFIX.length);
            const key = normalizeName(rawName);
            const color = GW_COLORS[key];

            const swatch = color
                ? this.buildSwatch(rawName.trim(), color)
                : this.buildUnknownSwatch(rawName.trim());

            code.replaceWith(swatch);
        });
    }

    /** Píldora con muestra de color, nombre, badge de gama y texto auto-contraste. */
    private buildSwatch(displayName: string, color: GWColor): HTMLElement {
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

    /** Muestra un color no reconocido para que el usuario detecte la errata. */
    private buildUnknownSwatch(displayName: string): HTMLElement {
        const pill = createSpan({ cls: 'gw-swatch gw-swatch--unknown' });
        pill.setAttribute('title', 'Color GW no reconocido. Revisa el nombre.');
        pill.createSpan({ cls: 'gw-swatch__chip' });
        pill.createSpan({ cls: 'gw-swatch__name', text: displayName || '¿?' });
        pill.createSpan({ cls: 'gw-swatch__badge', text: '?' });
        return pill;
    }
}
