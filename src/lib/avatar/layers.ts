/**
 * Arte vectorial de cada capa del avatar (SDD §5) — estilo "bebé chibi sentado" bordado.
 * Todas las capas comparten un lienzo normalizado de 1000×1000 con el mismo origen.
 *
 * Cada relleno se dibuja en tres pasadas, como en la máquina:
 *   1) relleno de color (hilo), 2) brillo de puntada satinada (solo simulación, data-sat),
 *   3) contorno corrido en café (T_OUTLINE).
 * Las pasadas data-sat se eliminan en el render de producción; los patrones se resuelven
 * por documento sustituyendo el prefijo "SAT-".
 *
 * Cada función registra los hilos que usa: la ficha técnica obtiene así la secuencia de agujas.
 */
import { thread, type ThreadId } from "../threads";
import { ATTRIBUTE_DEFS, type HandsPose, type HeadVariant } from "./catalog";

export interface LayerArt {
  svg: string;
  threads: string[];
}

/** Dirección de la puntada satinada (ver satinDefs). */
type Sat = "a" | "b" | "c" | "d";

class Pen {
  readonly threads = new Set<string>();
  private parts: string[] = [];
  c(id: ThreadId | string): string {
    this.threads.add(id);
    return thread(id).hex;
  }
  o(w = 6): string {
    return `stroke="${this.c("T_OUTLINE")}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
  }
  add(s: string): this {
    this.parts.push(s);
    return this;
  }
  /** Relleno satinado con contorno. */
  fill(d: string, color: ThreadId | string, sat: Sat = "a", w = 6, extra = ""): this {
    this.add(`<path d="${d}" fill="${this.c(color)}" ${extra}/>`);
    this.add(`<path data-sat="1" d="${d}" fill="url(#SAT-${sat})" ${extra}/>`);
    if (w > 0) this.add(`<path d="${d}" fill="none" ${this.o(w)} ${extra}/>`);
    return this;
  }
  ellipse(cx: number, cy: number, rx: number, ry: number, color: ThreadId | string, sat: Sat = "a", w = 6, rot = 0): this {
    const t = rot ? `transform="rotate(${rot} ${cx} ${cy})"` : "";
    this.add(`<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${this.c(color)}" ${t}/>`);
    this.add(`<ellipse data-sat="1" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#SAT-${sat})" ${t}/>`);
    if (w > 0) this.add(`<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" ${this.o(w)} ${t}/>`);
    return this;
  }
  circle(cx: number, cy: number, r: number, color: ThreadId | string, sat: Sat = "a", w = 6): this {
    return this.ellipse(cx, cy, r, r, color, sat, w);
  }
  /** Extremidad o pieza tubular: trazo grueso con contorno (brazo, pierna, manga, asta). */
  limb(d: string, color: ThreadId | string, w: number, sat: Sat = "c"): this {
    this.add(`<path d="${d}" fill="none" stroke="${this.c("T_OUTLINE")}" stroke-width="${w + 12}" stroke-linecap="round" stroke-linejoin="round"/>`);
    this.add(`<path d="${d}" fill="none" stroke="${this.c(color)}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`);
    this.add(`<path data-sat="1" d="${d}" fill="none" stroke="url(#SAT-${sat})" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`);
    return this;
  }
  /** Línea de detalle en hilo de contorno. */
  line(d: string, w = 5): this {
    return this.add(`<path d="${d}" fill="none" ${this.o(w)}/>`);
  }
  /** Línea de detalle en un color. */
  stroke(d: string, color: ThreadId | string, w: number, dash = ""): this {
    return this.add(
      `<path d="${d}" fill="none" stroke="${this.c(color)}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${dash ? `stroke-dasharray="${dash}"` : ""}/>`,
    );
  }
  dot(cx: number, cy: number, r: number, color: ThreadId | string): this {
    return this.add(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${this.c(color)}"/>`);
  }
  group(transform: string, draw: (p: Pen) => void): this {
    const q = new Pen();
    draw(q);
    q.threads.forEach((t) => this.threads.add(t));
    return this.add(`<g transform="${transform}">${q.body()}</g>`);
  }
  body(): string {
    return this.parts.join("");
  }
  done(): LayerArt {
    return { svg: this.body(), threads: [...this.threads] };
  }
}

/** Patrones de puntada satinada (4 direcciones) para un documento con prefijo uid. */
export function satinDefs(uid: string): string {
  const pat = (id: string, angle: number) =>
    `<pattern id="${uid}-sat-${id}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(${angle})">` +
    `<rect width="5" height="1.8" fill="#fff" fill-opacity="0.17"/><rect y="2.8" width="5" height="1.1" fill="#000" fill-opacity="0.07"/></pattern>`;
  return pat("a", 38) + pat("b", -38) + pat("c", 82) + pat("d", 4);
}

export function resolveSatin(svg: string, uid: string, keep: boolean): string {
  return keep ? svg.replaceAll("url(#SAT-", `url(#${uid}-sat-`) : svg.replace(/<[a-z]+ data-sat="1" [^>]*\/>/g, "");
}

function starPath(cx: number, cy: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    pts.push(`${(cx + rad * Math.cos(a)).toFixed(1)} ${(cy + rad * Math.sin(a)).toFixed(1)}`);
  }
  return `M${pts.join(" L")} Z`;
}

const ringPath = (cx: number, cy: number, rOut: number, rIn: number) =>
  `M${cx - rOut} ${cy} a${rOut} ${rOut} 0 1 0 ${rOut * 2} 0 a${rOut} ${rOut} 0 1 0 ${-rOut * 2} 0 Z ` +
  `M${cx - rIn} ${cy} a${rIn} ${rIn} 0 1 1 ${rIn * 2} 0 a${rIn} ${rIn} 0 1 1 ${-rIn * 2} 0 Z`;

function attrThread(code: string): ThreadId {
  const def = ATTRIBUTE_DEFS.find((a) => a.code === code);
  const t = def?.rules.thread as ThreadId | undefined;
  if (!t) throw new Error(`Atributo sin hilo: ${code}`);
  return t;
}

// ================================================================ geometría base (bebé sentado)
// Cabeza centrada en (478, 320); cuerpo sentado con piernas abiertas hacia delante.
const HEAD = "M288 318 C284 182 372 128 478 128 C590 128 672 186 668 312 C666 420 610 512 478 516 C350 516 292 430 288 318 Z";
const TORSO = "M382 500 Q478 474 578 500 Q622 600 604 706 Q484 740 366 710 Q346 600 382 500 Z";
/** Brazo derecho del bebé (izquierda del observador), levantado sosteniendo un objeto. */
const ARM_UP = "M408 530 Q330 552 268 534";
const SLEEVE_UP = "M408 530 Q372 542 346 544";
/** Brazo izquierdo del bebé (derecha del observador), apoyado hacia el escudo/rodilla. */
const ARM_DOWN = "M566 532 Q640 576 656 650";
const SLEEVE_DOWN = "M566 532 Q596 548 614 572";
const LEG_L = "M428 690 Q364 760 320 818";
const LEG_R = "M542 698 Q588 780 600 838";
export const HAND_UP = { x: 252, y: 528 };
export const HAND_DOWN = { x: 662, y: 664 };

interface Outfit {
  tone: ThreadId;
  /** Manga (null = brazo desnudo); "full" cubre todo el brazo. */
  sleeve?: { color: ThreadId; full?: boolean };
  /** Pierna cubierta (pantalón/onesie) o desnuda. */
  pants?: { color: ThreadId; full?: boolean };
  /** Calzado: botas (color) o sandalias (correas sobre el pie). */
  shoes?: { color: ThreadId; sandal?: boolean };
  torso: ThreadId;
}

function foot(p: Pen, cx: number, cy: number, rot: number, o: Outfit) {
  p.group(`rotate(${rot} ${cx} ${cy})`, (q) => {
    const boot = o.shoes && !o.shoes.sandal;
    q.ellipse(cx, cy, 54, 40, boot ? o.shoes!.color : o.tone, "b");
    if (!boot) {
      // deditos
      [-30, -12, 6, 22].forEach((dx, i) => q.circle(cx + dx, cy - 34 + Math.abs(i - 1.5) * 3, 10, o.tone, "b", 4));
      q.line(`M${cx - 18} ${cy + 6} q18 10 36 0`, 4);
    }
    if (o.shoes?.sandal) {
      q.stroke(`M${cx - 48} ${cy - 6} Q${cx} ${cy + 12} ${cx + 48} ${cy - 6}`, o.shoes.color, 9);
      q.stroke(`M${cx - 6} ${cy - 30} L${cx - 2} ${cy + 8}`, o.shoes.color, 8);
    }
  });
}

/** Cuerpo sentado común: piernas, pies, brazos, torso y mangas. */
function seatedBody(p: Pen, o: Outfit, extras: { beforeLegs?: () => void; afterTorso?: () => void } = {}) {
  extras.beforeLegs?.();
  // Piernas
  for (const leg of [LEG_L, LEG_R]) {
    p.limb(leg, o.tone, 84, "c");
    if (o.pants) p.limb(o.pants.full ? leg : leg.replace(/Q(\d+) (\d+) (\d+) (\d+)$/, (_m, a, b) => `Q${a} ${b} ${a} ${b}`), o.pants.color, 90, "c");
  }
  if (o.shoes?.sandal) {
    p.stroke("M346 778 L330 800 M356 790 L338 812", o.shoes.color, 8);
    p.stroke("M586 802 L606 818 M580 816 L600 832", o.shoes.color, 8);
  }
  foot(p, 300, 846, -28, o);
  foot(p, 606, 872, 14, o);
  // Brazos
  p.limb(ARM_UP, o.tone, 58, "c");
  p.limb(ARM_DOWN, o.tone, 58, "c");
  if (o.sleeve) {
    p.limb(o.sleeve.full ? ARM_UP : SLEEVE_UP, o.sleeve.color, 66, "c");
    p.limb(o.sleeve.full ? ARM_DOWN : SLEEVE_DOWN, o.sleeve.color, 66, "c");
  }
  p.fill(TORSO, o.torso, "c");
  extras.afterTorso?.();
}

/** Coraza musculada dorada (romano/griego). */
function cuirass(p: Pen, metal: ThreadId) {
  p.ellipse(400, 516, 40, 28, metal, "b", 6, -18);
  p.ellipse(558, 516, 40, 28, metal, "a", 6, 18);
  p.fill("M394 514 Q478 492 564 514 Q590 600 574 664 Q478 684 384 664 Q368 600 394 514 Z", metal, "d");
  p.line("M412 566 Q446 592 478 570 Q510 592 546 566", 5);
  p.line("M478 592 L478 650 M444 616 Q478 630 512 616 M450 642 Q478 652 506 642", 4);
  p.line("M418 536 q14 -14 28 -2 q-10 14 -24 6 M538 536 q-14 -14 -28 -2 q10 14 24 6", 4);
}

function pteruges(p: Pen, a: ThreadId, b: ThreadId, tip?: ThreadId) {
  for (let i = 0; i < 7; i++) {
    const x = 378 + i * 33;
    const rot = (i - 3) * 6;
    p.group(`rotate(${rot} ${x + 15} 680)`, (q) => {
      q.fill(`M${x} 668 h30 v62 q-15 12 -30 0 Z`, i % 2 ? a : b, "c", 5);
      if (tip) q.fill(`M${x + 2} 716 h26 v14 q-13 10 -26 0 Z`, tip, "d", 4);
    });
  }
}

/** Escudo redondo con ornamentos de espiral (como la referencia). */
function shield(p: Pen, face: ThreadId, rim: ThreadId, cx = 708, cy = 640, r = 128) {
  p.circle(cx, cy, r, rim, "a");
  p.circle(cx, cy, r - 18, face, "b");
  p.add(`<circle cx="${cx}" cy="${cy}" r="${r - 36}" fill="none" ${p.o(4)}/>`);
  for (let k = 0; k < 4; k++) {
    p.group(`rotate(${k * 90} ${cx} ${cy})`, (q) => {
      q.line(`M${cx} ${cy - 62} q-26 -4 -24 -24 q2 -14 16 -12 q10 2 8 12`, 5);
      q.line(`M${cx} ${cy - 62} q26 -4 24 -24 q-2 -14 -16 -12 q-10 2 -8 12`, 5);
    });
  }
  p.circle(cx, cy, 30, rim, "d");
  p.circle(cx, cy, 13, face, "a", 4);
}

function cape(p: Pen, color: ThreadId, big = false) {
  if (big) {
    p.fill("M400 506 Q280 560 214 760 Q300 820 420 780 L540 780 Q660 820 760 760 Q700 560 560 506 Z", color, "b");
    p.line("M330 620 Q300 700 290 770 M630 620 Q660 700 690 770", 4);
  } else {
    p.fill("M398 506 Q306 546 236 700 Q262 760 336 748 Q360 650 424 566 Z", color, "b");
    p.line("M330 600 Q300 650 282 720 M372 584 Q346 640 330 700", 4);
  }
}

// ================================================================ Z-20 traje por skin
type BodyArt = (p: Pen, tone: ThreadId) => void;

const BODY_ART: Record<string, BodyArt> = {
  SKIN_ROMAN_WARRIOR: (p, tone) => {
    seatedBody(p, { tone, torso: "T_RED", sleeve: { color: "T_RED" }, shoes: { color: "T_BROWN", sandal: true } }, {
      beforeLegs: () => {
        cape(p, "T_RED");
        p.fill("M372 690 Q478 732 594 690 L604 746 Q478 778 360 746 Z", "T_RED", "d");
      },
      afterTorso: () => {
        cuirass(p, "T_GOLD");
        p.ellipse(478, 500, 74, 20, "T_RED", "d");
        pteruges(p, "T_BROWN", "T_BROWN", "T_GOLD");
        p.fill("M380 652 Q478 676 578 652 L582 680 Q478 704 376 680 Z", "T_GOLD", "d", 5);
        // Rama de olivo (la paz del pequeño guerrero)
        p.limb("M262 600 Q252 520 232 392", "T_OLIVE", 9, "c");
        const leaves: [number, number, number][] = [[238, 410, -60], [222, 452, 30], [256, 470, -40], [228, 500, 40], [262, 430, -20], [214, 420, 50]];
        for (const [x, y, r] of leaves) p.ellipse(x, y, 30, 11, "T_OLIVE", "a", 4, r);
        p.circle(248, 398, 9, "T_GOLD", "a", 3);
        shield(p, "T_GOLD", "T_GOLD");
      },
    });
  },
  SKIN_GREEK_ARMOR: (p, tone) => {
    seatedBody(p, { tone, torso: "T_ROYAL", sleeve: { color: "T_ROYAL" }, shoes: { color: "T_BROWN", sandal: true } }, {
      beforeLegs: () => {
        p.limb("M268 760 L236 160", "T_BROWN", 14, "c");
        p.fill("M236 96 L262 168 L210 168 Z", "T_GOLD", "a");
        cape(p, "T_ROYAL");
        p.fill("M372 690 Q478 732 594 690 L604 746 Q478 778 360 746 Z", "T_ROYAL", "d");
      },
      afterTorso: () => {
        cuirass(p, "T_GOLD");
        pteruges(p, "T_GOLD", "T_ROYAL");
        p.fill("M380 652 Q478 676 578 652 L582 680 Q478 704 376 680 Z", "T_BROWN", "d", 5);
        shield(p, "T_ROYAL", "T_GOLD");
        p.fill(starPath(708, 640, 46), "T_GOLD", "a", 4);
      },
    });
  },
  SKIN_VIKING: (p, tone) => {
    seatedBody(p, { tone, torso: "T_BROWN", sleeve: { color: "T_BROWN", full: true }, pants: { color: "T_GREY_DARK", full: true }, shoes: { color: "T_BROWN" } }, {
      afterTorso: () => {
        p.fill("M366 512 Q400 470 440 494 Q470 466 500 494 Q530 466 560 494 Q600 470 590 520 Q560 560 478 552 Q396 560 366 512 Z", "T_SILVER", "a");
        p.fill("M372 650 Q478 674 586 650 L590 682 Q478 706 368 682 Z", "T_GREY_DARK", "d", 5);
        p.fill("M456 650 h44 v36 h-44 Z", "T_SILVER", "a", 5);
        // Cuerno para beber
        p.fill("M232 470 Q250 560 300 590 Q296 546 270 520 Q256 496 262 460 Z", "T_WHITE", "c");
        p.ellipse(247, 465, 17, 9, "T_SILVER", "a", 5, -10);
        shield(p, "T_BROWN", "T_SILVER");
        p.line("M650 530 L650 750 M708 512 L708 768 M766 530 L766 750", 4);
      },
    });
  },
  SKIN_ASTRONAUT: (p, tone) => {
    seatedBody(p, { tone, torso: "T_WHITE", sleeve: { color: "T_WHITE", full: true }, pants: { color: "T_WHITE", full: true }, shoes: { color: "T_SILVER" } }, {
      afterTorso: () => {
        p.fill("M432 566 h92 v72 h-92 Z", "T_SILVER", "d", 5);
        p.circle(452, 588, 10, "T_RED", "a", 4).circle(478, 588, 10, "T_ROYAL", "a", 4).circle(504, 588, 10, "T_SKY", "a", 4);
        p.fill("M446 608 h64 v16 h-64 Z", "T_SKY", "d", 4);
        p.fill("M372 670 Q478 694 584 670 L588 698 Q478 722 368 698 Z", "T_SILVER", "d", 5);
        p.circle(402, 540, 20, "T_ROYAL", "a", 4);
        p.fill(starPath(402, 540, 12), "T_WHITE", "a", 2);
        p.ellipse(372, 752, 34, 24, "T_SILVER", "a", 5, -40);
        p.ellipse(572, 768, 34, 24, "T_SILVER", "a", 5, 50);
      },
    });
  },
  SKIN_ROBOT: (p, tone) => {
    seatedBody(p, { tone, torso: "T_SILVER", sleeve: { color: "T_GREY_DARK", full: true }, pants: { color: "T_GREY_DARK", full: true }, shoes: { color: "T_SILVER" } }, {
      afterTorso: () => {
        p.fill("M372 496 L586 496 L600 712 L360 712 Z", "T_SILVER", "d");
        p.fill("M418 548 h122 v90 h-122 Z", "T_GREY_DARK", "a", 5);
        p.circle(446, 576, 13, "T_SKY", "a", 4).circle(478, 576, 13, "T_RED", "a", 4).circle(510, 576, 13, "T_SKY", "a", 4);
        p.fill("M440 604 h78 v16 h-78 Z", "T_SKY", "d", 4);
        for (const [x, y] of [[384, 512], [574, 512], [384, 696], [574, 696]]) p.dot(x, y, 6, "T_OUTLINE");
        p.line("M318 540 l12 22 M296 540 l12 22 M612 580 l-16 18 M628 600 l-16 18", 6);
      },
    });
  },
  SKIN_ZOMBIE_FRIENDLY: (p, tone) => {
    seatedBody(p, { tone, torso: "T_PURPLE", sleeve: { color: "T_PURPLE" }, pants: { color: "T_BROWN" } }, {
      afterTorso: () => {
        p.fill("M366 690 L392 722 L420 694 L448 728 L478 696 L508 728 L536 694 L566 724 L600 694 L604 706 Q484 742 366 712 Z", "T_PURPLE", "c", 5);
        p.fill("M512 566 h52 v44 h-52 Z", "T_ZOMBIE", "a", 5);
        p.add(`<path d="M518 572 h40 v32 h-40 Z" fill="none" stroke="${p.c("T_OUTLINE")}" stroke-width="3" stroke-dasharray="7 5"/>`);
        p.line("M416 600 L446 620 M442 598 L420 622", 5);
        p.fill("M318 790 h40 v30 h-40 Z", "T_ZOMBIE", "a", 4);
      },
    });
  },
  SKIN_WIZARD: (p, tone) => {
    seatedBody(p, { tone, torso: "T_PURPLE", sleeve: { color: "T_PURPLE" }, shoes: { color: "T_BROWN" } }, {
      afterTorso: () => {
        // túnica larga sobre las piernas
        p.fill("M372 600 Q320 720 268 800 Q340 850 430 800 Q478 770 530 800 Q600 860 660 820 Q620 720 588 600 Z", "T_PURPLE", "b");
        p.fill(TORSO, "T_PURPLE", "c");
        p.stroke("M380 652 Q478 676 578 652", "T_YELLOW", 14);
        p.line("M374 645 Q478 669 584 645 M374 660 Q478 684 584 660", 3);
        p.fill(starPath(430, 740, 24), "T_YELLOW", "a", 3);
        p.fill(starPath(560, 780, 20), "T_YELLOW", "a", 3);
        p.fill(starPath(520, 574, 18), "T_YELLOW", "a", 3);
        p.fill(starPath(330, 790, 16), "T_YELLOW", "a", 3);
        // varita
        p.limb("M262 600 L232 410", "T_BROWN", 12, "c");
        p.fill(starPath(228, 378, 40), "T_YELLOW", "a");
        p.stroke("M190 340 l-14 -10 M270 350 l14 -12 M228 320 l0 -18", "T_YELLOW", 6);
      },
    });
  },
  SKIN_SUPERHERO: (p, tone) => {
    seatedBody(p, { tone, torso: "T_ROYAL", sleeve: { color: "T_ROYAL", full: true }, pants: { color: "T_ROYAL", full: true }, shoes: { color: "T_RED" } }, {
      beforeLegs: () => cape(p, "T_RED", true),
      afterTorso: () => {
        p.fill("M372 656 Q478 680 584 656 L588 684 Q478 708 368 684 Z", "T_YELLOW", "d", 5);
        p.circle(478, 588, 46, "T_YELLOW", "a");
        p.fill("M490 552 L456 594 L478 594 L462 626 L502 580 L480 580 Z", "T_RED", "c", 4);
        p.ellipse(478, 504, 72, 18, "T_RED", "d");
      },
    });
  },
  SKIN_LION: (p, tone) => {
    seatedBody(p, { tone, torso: "T_YELLOW", sleeve: { color: "T_YELLOW", full: true }, pants: { color: "T_YELLOW", full: true }, shoes: { color: "T_YELLOW" } }, {
      beforeLegs: () => {
        p.limb("M590 690 Q720 720 760 610", "T_YELLOW", 22, "c");
        p.circle(764, 590, 34, "T_ORANGE", "b");
      },
      afterTorso: () => {
        p.ellipse(478, 616, 74, 84, "T_WHITE", "d");
        for (const [x, y, r] of [[300, 846, -28], [606, 872, 14]] as const) {
          p.group(`rotate(${r} ${x} ${y})`, (q) => {
            q.ellipse(x, y + 4, 20, 15, "T_BROWN", "a", 3);
            q.circle(x - 24, y - 22, 9, "T_BROWN", "a", 3).circle(x, y - 28, 9, "T_BROWN", "a", 3).circle(x + 24, y - 22, 9, "T_BROWN", "a", 3);
          });
        }
      },
    });
  },
  SKIN_DINOSAUR: (p, tone) => {
    seatedBody(p, { tone, torso: "T_DINO", sleeve: { color: "T_DINO", full: true }, pants: { color: "T_DINO", full: true }, shoes: { color: "T_DINO" } }, {
      beforeLegs: () => {
        p.fill("M580 640 Q720 650 830 760 Q700 780 590 720 Z", "T_DINO", "b");
        p.fill("M680 660 L700 626 L716 670 Z M748 700 L774 672 L780 716 Z", "T_LIME", "a", 4);
      },
      afterTorso: () => {
        p.ellipse(478, 616, 78, 88, "T_LIME", "d");
        p.line("M414 580 Q478 592 542 580 M408 620 Q478 634 548 620 M414 660 Q478 672 542 660", 4);
        for (const [x, y, r] of [[300, 846, -28], [606, 872, 14]] as const) {
          p.group(`rotate(${r} ${x} ${y})`, (q) => {
            for (const dx of [-28, 0, 28]) q.fill(`M${x + dx - 9} ${y - 32} L${x + dx} ${y - 54} L${x + dx + 9} ${y - 32} Z`, "T_WHITE", "a", 3);
          });
        }
      },
    });
  },
  SKIN_CHEF: (p, tone) => {
    seatedBody(p, { tone, torso: "T_WHITE", sleeve: { color: "T_WHITE", full: true }, pants: { color: "T_GREY_DARK", full: true }, shoes: { color: "T_OUTLINE" } }, {
      afterTorso: () => {
        for (const y of [560, 604, 648]) {
          p.dot(452, y, 9, "T_OUTLINE");
          p.dot(504, y, 9, "T_OUTLINE");
        }
        p.fill("M418 496 Q478 516 540 496 L478 566 Z", "T_RED", "a");
        p.limb("M262 610 L230 420", "T_BROWN", 12, "c");
        p.ellipse(226, 388, 28, 40, "T_BROWN", "b", 6, -8);
      },
    });
  },
};

// ================================================================ Z-30 manos
function hand(p: Pen, x: number, y: number, tone: ThreadId, kind: "open" | "fist" | "grip", mirror = false) {
  p.group(mirror ? `translate(${2 * x} 0) scale(-1 1)` : "translate(0 0)", (q) => {
    if (kind === "open") {
      for (const [dx, dy] of [[-24, -30], [-8, -38], [8, -38], [24, -30]]) q.ellipse(x + dx, y + dy, 11, 16, tone, "c", 4);
      q.ellipse(x - 34, y + 2, 11, 16, tone, "c", 4, -40);
    }
    q.circle(x, y, 34, tone, "b");
    if (kind === "fist" || kind === "grip") {
      q.line(`M${x - 22} ${y - 14} q12 -8 24 -2 M${x - 24} ${y + 2} q12 -8 26 -2 M${x - 20} ${y + 18} q12 -6 22 0`, 4);
      q.ellipse(x + 22, y - 18, 13, 17, tone, "c", 4, 30);
    }
  });
}

function hands(tone: ThreadId, pose: HandsPose): LayerArt {
  const p = new Pen();
  hand(p, HAND_UP.x, HAND_UP.y, tone, pose === "OPEN" ? "open" : "fist");
  hand(p, HAND_DOWN.x, HAND_DOWN.y, tone, pose === "SHIELD_GRIP" ? "grip" : "open", true);
  return p.done();
}

// ================================================================ Z-40 cabeza base
function headBase(tone: ThreadId, variant: HeadVariant): LayerArt {
  const p = new Pen();
  p.ellipse(292, 350, 30, 40, tone, "b");
  p.ellipse(668, 350, 32, 42, tone, "a");
  p.line("M672 330 q-14 18 2 38", 5);
  p.fill(HEAD, tone, "a");
  // nariz y boca abierta sonriente
  p.line("M468 398 q10 10 22 0", 6);
  p.fill("M426 438 Q478 514 532 438 Q478 456 426 438 Z", "T_OUTLINE", "d", 0);
  p.add(`<path d="M454 466 Q480 490 506 467 Q480 457 454 466 Z" fill="${p.c("T_BLUSH")}"/>`);
  p.add(`<path d="M426 438 Q478 514 532 438 Q478 456 426 438 Z" fill="none" ${p.o(6)}/>`);
  if (variant === "ZOMBIE") {
    p.ellipse(366, 432, 40, 26, "T_ZOMBIE", "a", 0);
    p.ellipse(592, 428, 40, 26, "T_ZOMBIE", "a", 0);
    p.line("M560 196 L640 236 M574 190 L566 214 M600 204 L592 228 M624 218 L616 242", 5);
    p.line("M380 392 q28 12 56 0", 4);
  } else {
    p.ellipse(366, 432, 42, 27, "T_BLUSH", "a", 0);
    p.ellipse(592, 428, 42, 27, "T_BLUSH", "a", 0);
  }
  return p.done();
}

// ================================================================ Z-50 ojos
function eyes(iris: ThreadId): LayerArt {
  const p = new Pen();
  for (const [cx, cy] of [[408, 352], [550, 350]]) {
    p.ellipse(cx, cy, 36, 44, "T_OUTLINE", "a", 0);
    p.ellipse(cx + 2, cy + 3, 30, 38, iris, "b", 0);
    p.ellipse(cx + 3, cy + 8, 17, 22, "T_OUTLINE", "a", 0);
    p.dot(cx - 10, cy - 15, 12, "T_WHITE");
    p.dot(cx + 13, cy + 17, 5, "T_WHITE");
  }
  p.line("M370 292 Q404 274 440 290 M518 288 Q552 272 588 290", 7);
  p.line("M368 330 l-14 -8 M590 328 l14 -8", 4);
  return p.done();
}

// ================================================================ Z-10 / Z-60 cabello
function curlRow(p: Pen, color: ThreadId, pts: [number, number, number][]) {
  for (const [x, y, r] of pts) {
    p.circle(x, y, r, color, "b", 5);
    p.line(`M${x - r * 0.4} ${y} q${r * 0.4} ${-r * 0.5} ${r * 0.6} ${r * 0.1}`, 3);
  }
}

function hairBack(style: string, color: ThreadId): LayerArt {
  const p = new Pen();
  switch (style) {
    case "HAIR_WAVY_SHORT":
      p.fill("M262 340 C240 40 716 40 694 340 Q714 420 676 470 Q640 450 626 480 L330 480 Q316 450 280 470 Q242 420 262 340 Z", color, "b");
      break;
    case "HAIR_CURLY_AFRO": {
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        p.circle(Math.round(478 + 226 * Math.cos(a)), Math.round(300 + 206 * Math.sin(a)), 70, color, i % 2 ? "a" : "b", 5);
      }
      p.add(`<circle cx="478" cy="300" r="236" fill="${p.c(color)}"/>`);
      break;
    }
    case "HAIR_BANGS":
      p.fill("M262 330 C240 30 716 30 694 330 L708 500 Q668 522 630 500 L326 500 Q288 522 248 500 Z", color, "c");
      break;
    case "HAIR_PIGTAILS":
      p.circle(246, 250, 70, color, "b");
      p.circle(710, 250, 70, color, "a");
      p.line("M212 236 q22 22 52 10 M676 236 q22 22 52 10", 4);
      p.circle(292, 286, 20, "T_BLUSH", "a", 4);
      p.circle(664, 286, 20, "T_BLUSH", "a", 4);
      break;
  }
  return p.done();
}

function hairFront(style: string, color: ThreadId, variant: "STD" | "HELMET_FIT"): LayerArt {
  const p = new Pen();
  if (variant === "HELMET_FIT") {
    // Variante recortada bajo el casco (RF-06): flequillo bajo el ala y mechones laterales
    if (style === "HAIR_BABY_FUZZ") return p.done();
    p.fill("M288 296 Q268 380 300 444 Q318 400 334 360 Q328 320 312 292 Z", color, "c", 5);
    p.fill("M668 292 Q690 380 658 440 Q642 400 626 360 Q630 320 646 290 Z", color, "c", 5);
    if (style === "HAIR_STRAIGHT_SHORT" || style === "HAIR_BANGS") {
      p.fill("M320 236 L636 236 L626 270 L598 256 L570 278 L540 256 L508 280 L478 256 L448 280 L416 256 L388 278 L358 256 L330 270 Z", color, "c", 5);
    } else {
      const r = style === "HAIR_CURLY_AFRO" ? 30 : 24;
      curlRow(p, color, [[336, 252, r], [384, 262, r], [432, 266, r], [524, 266, r], [572, 262, r], [620, 252, r]]);
    }
    return p.done();
  }
  switch (style) {
    case "HAIR_BABY_FUZZ":
      p.stroke("M452 140 q-14 -40 16 -54 M482 132 q-4 -54 30 -60 M514 140 q14 -40 44 -34", color, 13);
      p.line("M452 140 q-14 -40 16 -54 M482 132 q-4 -54 30 -60 M514 140 q14 -40 44 -34", 3);
      break;
    case "HAIR_STRAIGHT_SHORT":
      p.fill("M284 320 C276 30 680 30 672 316 L652 262 L620 226 L585 246 L550 212 L512 240 L478 208 L444 240 L408 214 L372 246 L336 228 L304 266 Z", color, "c");
      p.line("M400 120 Q420 170 430 214 M540 116 Q552 170 552 214", 4);
      break;
    case "HAIR_WAVY_SHORT":
      p.fill("M284 330 C276 30 680 30 672 326 Q662 256 618 240 Q590 278 552 236 Q520 274 480 232 Q440 274 404 236 Q368 276 336 242 Q296 256 284 330 Z", color, "b");
      p.line("M410 116 Q450 150 434 200 M546 110 Q580 150 566 200 M478 100 Q500 140 486 180", 4);
      break;
    case "HAIR_CURLY_AFRO":
      p.fill("M300 270 C290 70 666 70 656 270 Q478 220 300 270 Z", color, "a");
      curlRow(p, color, [[304, 290, 34], [350, 250, 34], [404, 232, 34], [460, 224, 34], [516, 228, 34], [570, 240, 34], [620, 266, 34], [298, 350, 30], [660, 320, 30]]);
      break;
    case "HAIR_BANGS":
      p.fill("M284 360 C276 30 680 30 672 360 L662 270 L294 270 Z", color, "c");
      p.line("M370 270 L380 210 M430 270 L436 200 M494 270 L494 200 M556 270 L562 206 M612 270 L622 214", 4);
      break;
    case "HAIR_PIGTAILS":
      p.fill("M288 320 C280 30 676 30 668 320 Q640 250 570 232 Q510 222 480 170 Q450 222 390 232 Q316 250 288 320 Z", color, "a");
      p.line("M480 84 L480 170", 5);
      break;
  }
  return p.done();
}

// ================================================================ Z-70 accesorios cefálicos
const DOME = "M282 312 C276 150 372 92 478 92 C592 92 682 150 674 304 Q594 232 478 230 Q356 232 282 312 Z";
const BRIM = "M286 308 Q356 226 478 224 Q598 226 670 300";
const MIRROR = "matrix(-1 0 0 1 956 0)";

const HEADGEAR_ART: Record<string, (p: Pen) => void> = {
  SKIN_ROMAN_WARRIOR: (p) => {
    p.fill("M404 132 Q520 -20 690 104 Q776 186 724 334 Q700 214 640 162 Q560 104 420 152 Z", "T_RED", "b");
    p.line("M450 114 Q560 50 660 120 M470 132 Q570 80 664 150 M640 100 Q716 170 714 280 M600 70 Q690 130 700 230", 4);
    p.fill("M634 268 Q684 298 680 382 Q664 424 632 414 Q628 340 610 290 Z", "T_GOLD", "a");
    p.fill(DOME, "T_GOLD", "a");
    p.line("M388 172 q30 -26 60 0 q30 26 60 0 q30 -26 60 0", 4);
    p.line("M420 200 q16 -16 32 0 M504 200 q16 -16 32 0", 3);
    p.limb(BRIM, "T_GOLD", 16, "d");
  },
  SKIN_GREEK_ARMOR: (p) => {
    p.fill("M352 140 Q414 -6 558 16 Q690 44 708 170 Q604 92 474 112 Q404 120 352 140 Z", "T_ROYAL", "b");
    p.line("M410 96 Q500 40 600 60 M430 120 Q520 70 640 100", 4);
    p.fill(DOME, "T_GOLD", "a");
    p.limb(BRIM, "T_GOLD", 16, "d");
    p.fill("M466 228 h24 l4 104 q-16 10 -32 0 Z", "T_GOLD", "c", 5);
  },
  SKIN_VIKING: (p) => {
    const horn = (q: Pen) => q.fill("M302 232 Q214 204 200 92 Q262 172 336 190 Z", "T_WHITE", "c");
    horn(p);
    p.group(MIRROR, horn);
    p.fill(DOME, "T_SILVER", "a");
    p.limb(BRIM, "T_GREY_DARK", 22, "d");
    p.limb("M478 98 L478 220", "T_GREY_DARK", 28, "c");
    for (const [x, y] of [[478, 128], [478, 172], [478, 212], [360, 254], [596, 254]]) p.dot(x, y, 6, "T_OUTLINE");
  },
  SKIN_ASTRONAUT: (p) => {
    p.ellipse(478, 512, 186, 44, "T_SILVER", "d");
    p.add(`<circle cx="478" cy="322" r="262" fill="none" stroke="${p.c("T_OUTLINE")}" stroke-width="54"/>`);
    p.add(`<circle cx="478" cy="322" r="262" fill="none" stroke="${p.c("T_WHITE")}" stroke-width="40"/>`);
    p.add(`<circle data-sat="1" cx="478" cy="322" r="262" fill="none" stroke="url(#SAT-c)" stroke-width="40"/>`);
    p.stroke("M290 228 Q326 130 420 100", "T_SKY", 16);
    p.stroke("M664 250 Q680 286 684 320", "T_SKY", 12);
    p.circle(478, 44, 16, "T_RED", "a", 5);
  },
  SKIN_ROBOT: (p) => {
    p.limb("M478 92 L478 40", "T_SILVER", 12, "c");
    p.circle(478, 28, 20, "T_RED", "a");
    p.fill("M282 300 C276 150 372 92 478 92 C592 92 682 150 674 300 L650 262 Q478 205 306 262 Z", "T_SILVER", "a");
    p.circle(404, 160, 12, "T_SKY", "a", 4).circle(478, 146, 12, "T_RED", "a", 4).circle(552, 160, 12, "T_SKY", "a", 4);
    p.circle(290, 350, 50, "T_GREY_DARK", "b").circle(290, 350, 22, "T_SILVER", "a", 4);
    p.circle(668, 350, 50, "T_GREY_DARK", "b").circle(668, 350, 22, "T_SILVER", "a", 4);
  },
  SKIN_WIZARD: (p) => {
    p.fill("M330 226 Q404 112 452 40 Q500 2 602 22 Q552 56 552 112 L640 226 Z", "T_PURPLE", "b");
    p.ellipse(478, 232, 248, 50, "T_PURPLE", "d");
    p.stroke("M352 212 Q478 228 606 212", "T_YELLOW", 16);
    p.fill(starPath(500, 140, 24), "T_YELLOW", "a", 3);
    p.fill(starPath(430, 186, 15), "T_YELLOW", "a", 3);
    p.fill(starPath(588, 26, 18), "T_YELLOW", "a", 3);
  },
  SKIN_SUPERHERO: (p) => {
    p.add(
      `<path fill-rule="evenodd" d="M330 352 Q336 290 408 292 Q452 294 478 316 Q504 294 550 290 Q622 290 628 350 Q622 410 552 410 Q504 406 478 384 Q452 406 408 410 Q336 410 330 352 Z M408 314 a34 40 0 1 0 0.1 0 Z M550 310 a34 40 0 1 0 0.1 0 Z" fill="${p.c("T_RED")}"/>`,
    );
    p.add(
      `<path data-sat="1" fill-rule="evenodd" d="M330 352 Q336 290 408 292 Q452 294 478 316 Q504 294 550 290 Q622 290 628 350 Q622 410 552 410 Q504 406 478 384 Q452 406 408 410 Q336 410 330 352 Z M408 314 a34 40 0 1 0 0.1 0 Z M550 310 a34 40 0 1 0 0.1 0 Z" fill="url(#SAT-d)"/>`,
    );
    p.add(
      `<path d="M330 352 Q336 290 408 292 Q452 294 478 316 Q504 294 550 290 Q622 290 628 350 Q622 410 552 410 Q504 406 478 384 Q452 406 408 410 Q336 410 330 352 Z" fill="none" ${p.o(6)}/>`,
    );
    p.stroke("M626 330 Q680 300 706 330 M628 360 Q690 360 704 392", "T_RED", 14);
  },
  SKIN_LION: (p) => {
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      p.circle(Math.round(478 + 252 * Math.cos(a)), Math.round(330 + 244 * Math.sin(a)), 50, "T_ORANGE", i % 2 ? "a" : "b", 5);
    }
    p.add(`<path fill-rule="evenodd" d="${ringPath(478, 330, 246, 182)}" fill="${p.c("T_YELLOW")}"/>`);
    p.add(`<path data-sat="1" fill-rule="evenodd" d="${ringPath(478, 330, 246, 182)}" fill="url(#SAT-c)"/>`);
    p.add(`<path fill-rule="evenodd" d="${ringPath(478, 330, 246, 182)}" fill="none" ${p.o(6)}/>`);
    p.circle(330, 116, 44, "T_YELLOW", "a").circle(330, 116, 20, "T_BROWN", "b", 0);
    p.circle(626, 116, 44, "T_YELLOW", "a").circle(626, 116, 20, "T_BROWN", "b", 0);
  },
  SKIN_DINOSAUR: (p) => {
    for (let i = 0; i < 5; i++) {
      const a = Math.PI + ((i + 1) / 6) * Math.PI;
      const c = (r: number) => [478 + r * Math.cos(a), 330 + r * Math.sin(a)];
      const n = [Math.cos(a + Math.PI / 2) * 34, Math.sin(a + Math.PI / 2) * 34];
      const [cx, cy] = c(252);
      const [tx, ty] = c(326);
      p.fill(`M${(cx - n[0]).toFixed(0)} ${(cy - n[1]).toFixed(0)} L${tx.toFixed(0)} ${ty.toFixed(0)} L${(cx + n[0]).toFixed(0)} ${(cy + n[1]).toFixed(0)} Z`, "T_LIME", "a");
    }
    p.add(`<path fill-rule="evenodd" d="${ringPath(478, 330, 250, 182)}" fill="${p.c("T_DINO")}"/>`);
    p.add(`<path data-sat="1" fill-rule="evenodd" d="${ringPath(478, 330, 250, 182)}" fill="url(#SAT-c)"/>`);
    p.add(`<path fill-rule="evenodd" d="${ringPath(478, 330, 250, 182)}" fill="none" ${p.o(6)}/>`);
    for (let i = 0; i < 7; i++) {
      const a = Math.PI + 0.35 + (i / 6) * (Math.PI - 0.7);
      const b = (r: number) => [478 + r * Math.cos(a), 330 + r * Math.sin(a)];
      const n = [Math.cos(a + Math.PI / 2) * 14, Math.sin(a + Math.PI / 2) * 14];
      const [bx, by] = b(184);
      const [tx, ty] = b(154);
      p.fill(`M${(bx - n[0]).toFixed(0)} ${(by - n[1]).toFixed(0)} L${tx.toFixed(0)} ${ty.toFixed(0)} L${(bx + n[0]).toFixed(0)} ${(by + n[1]).toFixed(0)} Z`, "T_WHITE", "a", 3);
    }
  },
  SKIN_CHEF: (p) => {
    p.circle(390, 128, 78, "T_WHITE", "a");
    p.circle(566, 128, 78, "T_WHITE", "b");
    p.circle(478, 86, 92, "T_WHITE", "c");
    p.fill("M318 176 h320 v84 q-160 -20 -320 0 Z", "T_WHITE", "d");
    p.line("M402 196 L402 246 M478 192 L478 244 M554 196 L554 246", 4);
  },
};

// ================================================================ registro por clave de asset
/**
 * Formatos de clave:
 *  hair_back/{STYLE}__{COLOR}.svg      skin_body/{SKIN}__{TONE}.svg   hands/{TONE}__{POSE}.svg
 *  head_base/{TONE}__{VARIANT}.svg      eyes/{EYE}.svg                 hair_front/{STYLE}__{COLOR}__{STD|HELMET_FIT}.svg
 *  skin_headgear/{SKIN}.svg
 */
export function renderLayerAsset(key: string): LayerArt {
  const m = /^([a-z_]+)\/([A-Z0-9_]+(?:__[A-Z0-9_]+)*)\.svg$/.exec(key);
  if (!m) throw new Error(`Clave de asset inválida: ${key}`);
  const [, layer, rest] = m;
  const parts = rest.split("__");
  switch (layer) {
    case "hair_back":
      return hairBack(parts[0], attrThread(parts[1]));
    case "skin_body": {
      const art = BODY_ART[parts[0]];
      if (!art) throw new Error(`Skin desconocida: ${rest}`);
      const p = new Pen();
      // Recetas congeladas antes del arte por tono usan "skin_body/{SKIN}.svg": tono medio por defecto
      art(p, attrThread(parts[1] ?? "TONE_03_WHEAT"));
      return p.done();
    }
    case "hands":
      return hands(attrThread(parts[0]), parts[1] as HandsPose);
    case "head_base":
      return headBase(attrThread(parts[0]), parts[1] as HeadVariant);
    case "eyes":
      return eyes(attrThread(parts[0]));
    case "hair_front":
      return hairFront(parts[0], attrThread(parts[1]), parts[2] as "STD" | "HELMET_FIT");
    case "skin_headgear": {
      const art = HEADGEAR_ART[parts[0]];
      if (!art) throw new Error(`Accesorio desconocido: ${parts[0]}`);
      const p = new Pen();
      art(p);
      return p.done();
    }
  }
  throw new Error(`Capa desconocida: ${layer}`);
}

const cache = new Map<string, LayerArt>();
export function layerArt(key: string): LayerArt {
  let art = cache.get(key);
  if (!art) {
    art = renderLayerAsset(key);
    cache.set(key, art);
  }
  return art;
}
