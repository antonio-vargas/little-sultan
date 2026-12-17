/** Inserta un documento SVG generado por el motor (contenido 100% controlado por el servidor/cliente propio). */
export function Svg({ markup, className = "" }: { markup: string; className?: string }) {
  return <div className={`svg-fill ${className}`} dangerouslySetInnerHTML={{ __html: markup }} />;
}
