/** Especificación OpenAPI 3.1 de la API REST v1 (SDD §7.1). */
const spec = {
  openapi: "3.1.0",
  info: { title: "Bordado Bebé API", version: "1.0.0", description: "E-commerce de ropa de bebé con configurador de avatares bordados." },
  servers: [{ url: "/api/v1" }],
  components: {
    securitySchemes: { workshopBasic: { type: "http", scheme: "basic" } },
    schemas: {
      AvatarRecipe: {
        type: "object",
        required: ["recipe_version", "garment", "avatar", "custom_text"],
        properties: {
          recipe_version: { const: "1.0" },
          garment: {
            type: "object",
            properties: {
              sku_code: { type: "string", example: "BODY-MC-ARENA-06M" },
              placement: { enum: ["LEFT_CHEST", "CENTER_CHEST"] },
              max_dimensions_mm: { type: "object", properties: { width: { type: "number" }, height: { type: "number" } } },
            },
          },
          avatar: {
            type: "object",
            properties: {
              skin_tone: { type: "string", example: "TONE_02_LIGHT" },
              eye_color: { type: "string", example: "EYE_BROWN_DARK" },
              hair_style: { type: "string", example: "HAIR_WAVY_SHORT" },
              hair_color: { type: "string", example: "HAIR_CHESTNUT_DARK" },
              skin_theme: { type: "string", example: "SKIN_ROMAN_WARRIOR" },
              resolved_layers: { type: "array", items: { type: "object", properties: { z: { type: "integer" }, layer: { type: "string" }, asset: { type: "string" } } } },
            },
          },
          custom_text: {
            type: "object",
            properties: {
              enabled: { type: "boolean" },
              content: { type: "string", pattern: "^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ\\s]{1,12}$" },
              font_style: { enum: ["ROUNDED_BLOCK", "SCRIPT"] },
              layout: { enum: ["STRAIGHT", "ARC"] },
              thread_id: { type: "string", example: "T_BLACK" },
              thread_code: { type: "string", example: "MADEIRA-1800-NEGRO" },
            },
          },
        },
      },
    },
  },
  paths: {
    "/catalog/garments": { get: { summary: "Modelos, colores, tallas con stock y área de bordado", responses: { 200: { description: "OK" } } } },
    "/configurator/manifest": { get: { summary: "Árbol de opciones del configurador, reglas y URLs de sprites", responses: { 200: { description: "OK" } } } },
    "/configurator/render": {
      post: {
        summary: "Valida receta, compone render en servidor y calcula precio",
        requestBody: { content: { "application/json": { schema: { $ref: "#/components/schemas/AvatarRecipe" } } } },
        responses: { 200: { description: "Receta válida" }, 422: { description: "Receta inválida" } },
      },
    },
    "/checkout/orders": { post: { summary: "Crea orden pendiente, reserva stock y abre sesión de pago", responses: { 201: { description: "Creada" }, 409: { description: "Sin stock" }, 422: { description: "Inválida" } } } },
    "/payments/webhook": { post: { summary: "Webhook de pasarela (HMAC x-signature, idempotente por event id)", responses: { 200: { description: "Procesado / duplicado" }, 401: { description: "Firma inválida" } } } },
    "/orders/{id}": { get: { summary: "Seguimiento del pedido", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { 200: { description: "OK" } } } },
    "/workshop/orders": { get: { summary: "Órdenes de producción", security: [{ workshopBasic: [] }], responses: { 200: { description: "OK" } } } },
    "/workshop/orders/{id}/status": { patch: { summary: "Transición de estado de taller", security: [{ workshopBasic: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { 200: { description: "OK" }, 409: { description: "Transición inválida" } } } },
    "/workshop/orders/{id}/spec": { get: { summary: "Ficha técnica de producción", security: [{ workshopBasic: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { 200: { description: "OK" } } } },
  },
};

export function GET() {
  return Response.json(spec);
}
