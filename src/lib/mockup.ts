import { composeAvatarSvg, stitchFilter, type CustomText, type ResolvedLayer } from "./avatar/engine";
import { embroideryRect, garmentDefs, garmentSvg, type GarmentShape, type ZoneSize } from "./garments";

export interface MockupInput {
  shape: GarmentShape;
  colorHex: string;
  zone: ZoneSize;
  layers: ResolvedLayer[];
  text?: CustomText | null;
  uid?: string;
  showZone?: boolean;
}

/** Proyección proporcional del avatar sobre la prenda con textura de puntada (RF-08). */
export function mockupSvg(i: MockupInput): string {
  const uid = i.uid ?? "m";
  const r = embroideryRect(i.shape, i.zone);
  const avatar = composeAvatarSvg(i.layers, i.text, {
    stitch: true,
    uid: `${uid}a`,
    attrs: `x="${r.avatar.x.toFixed(1)}" y="${r.avatar.y.toFixed(1)}" width="${r.avatar.size.toFixed(1)}" height="${r.avatar.size.toFixed(1)}"`,
  });
  const zone = i.showZone
    ? `<rect x="${r.zone.x}" y="${r.zone.y}" width="${r.zone.w}" height="${r.zone.h}" fill="none" stroke="#c2410c" stroke-width="2" stroke-dasharray="8 6" opacity="0.7"/>`
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" role="img" aria-label="Vista previa de la prenda bordada"><defs>${garmentDefs(uid)}</defs>${garmentSvg(i.shape, i.colorHex, uid)}${zone}${avatar}</svg>`;
}

/**
 * Mockup en dos capas para el configurador: la prenda (pesada: texturas y desenfoques) solo
 * cambia con modelo/color; el bordado se superpone en otra capa y es lo único que se repinta
 * al cambiar atributos del avatar (RNF < 100 ms).
 */
export function garmentLayerSvg(shape: GarmentShape, colorHex: string, uid = "gl"): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" aria-hidden="true"><defs>${garmentDefs(uid)}</defs>${garmentSvg(shape, colorHex, uid)}</svg>`;
}

export function embroideryLayerSvg(i: Omit<MockupInput, "colorHex">): string {
  const uid = i.uid ?? "e";
  const r = embroideryRect(i.shape, i.zone);
  const avatar = composeAvatarSvg(i.layers, i.text, {
    stitch: true,
    uid: `${uid}a`,
    attrs: `x="${r.avatar.x.toFixed(1)}" y="${r.avatar.y.toFixed(1)}" width="${r.avatar.size.toFixed(1)}" height="${r.avatar.size.toFixed(1)}"`,
  });
  const zone = i.showZone
    ? `<rect x="${r.zone.x}" y="${r.zone.y}" width="${r.zone.w}" height="${r.zone.h}" fill="none" stroke="#c2410c" stroke-width="2" stroke-dasharray="8 6" opacity="0.7"/>`
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" role="img" aria-label="Vista previa del bordado">${zone}${avatar}</svg>`;
}

export function zoneCenterPct(shape: GarmentShape, zone: ZoneSize) {
  const r = embroideryRect(shape, zone);
  return { x: r.center.x / 10, y: r.center.y / 10 };
}

/**
 * Capa del diseño IA sobre la prenda. La imagen viene con fondo blanco puro: un filtro de
 * "chroma key" vuelve transparente lo casi blanco, así el diseño luce bien también en prendas
 * oscuras. En bordado se añade la textura de puntada; en serigrafía queda como tinta plana.
 */
export function aiOverlaySvg(i: { shape: GarmentShape; zone: ZoneSize; imageUrl: string; technique: "BORDADO" | "SERIGRAFIA"; uid?: string; showZone?: boolean }): string {
  const uid = i.uid ?? "ai";
  const r = embroideryRect(i.shape, i.zone);
  const knock =
    `<filter id="${uid}-knock" color-interpolation-filters="sRGB"><feColorMatrix in="SourceGraphic" type="matrix" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 -8 -8 -8 0 23" result="key"/><feComposite in="key" in2="SourceGraphic" operator="in"/></filter>` +
    (i.technique === "BORDADO" ? stitchFilter(`${uid}-stitch`) : "");
  const img = `<image href="${i.imageUrl.replace(/"/g, "")}" x="${r.avatar.x.toFixed(1)}" y="${r.avatar.y.toFixed(1)}" width="${r.avatar.size.toFixed(1)}" height="${r.avatar.size.toFixed(1)}" preserveAspectRatio="xMidYMid meet" filter="url(#${uid}-knock)"/>`;
  const art = i.technique === "BORDADO" ? `<g filter="url(#${uid}-stitch)">${img}</g>` : `<g opacity="0.96">${img}</g>`;
  const zone = i.showZone
    ? `<rect x="${r.zone.x}" y="${r.zone.y}" width="${r.zone.w}" height="${r.zone.h}" fill="none" stroke="#c2410c" stroke-width="2" stroke-dasharray="8 6" opacity="0.7"/>`
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" role="img" aria-label="Vista previa del diseño en la prenda"><defs>${knock}</defs>${zone}${art}</svg>`;
}
