export default async (req) => {
  if (req.method !== "POST") return new Response("Método no permitido", { status: 405 });
  const token = process.env.MP_ACCESS_TOKEN;
  if (!token) return Response.json({ error: "Falta MP_ACCESS_TOKEN" }, { status: 500 });
  const { servicio, largo, tipo } = await req.json().catch(() => ({}));
  // Precios y promos salen de precios.json, el mismo archivo que usa la web
  const cfg = await fetch(new URL("/precios.json", req.url)).then(r => r.json()).catch(() => null);
  if (!cfg) return Response.json({ error: "No pude leer precios.json" }, { status: 500 });
  if (!["alisado", "nutricion"].includes(servicio) || !["Corto", "Medio", "Largo"].includes(largo) || !["sena", "total"].includes(tipo))
    return Response.json({ error: "Datos inválidos" }, { status: 400 });
  const vigente = p => p.activa && (!p.hasta || Date.now() <= Date.parse(p.hasta + "T23:59:59-03:00"));
  const total = Math.min(cfg.precios[servicio][largo], ...cfg.promos.filter(p => vigente(p) && (p.servicio || "alisado") === servicio && p.largos.includes(largo)).map(p => p.precio));
  const monto = tipo === "total" ? total : Math.round(total / 2);
  const sitio = new URL(req.url).origin;

  const r = await fetch("https://api.mercadopago.com/checkout/preferences", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      items: [{ title: `${servicio === "alisado" ? "Alisado" : "Nutrición y reparación"} ${largo} - ${tipo === "total" ? "total" : "seña"}`, quantity: 1, currency_id: "ARS", unit_price: monto }],
      back_urls: { success: `${sitio}/?pago=ok`, pending: `${sitio}/?pago=pendiente`, failure: `${sitio}/?pago=error` },
      auto_return: "approved",
    }),
  });
  const d = await r.json();
  if (!r.ok) { console.error(d); return Response.json({ error: "Mercado Pago rechazó el pedido" }, { status: 502 }); }
  return Response.json({ url: d.init_point });
};

export const config = { path: "/api/crear-pago" };
