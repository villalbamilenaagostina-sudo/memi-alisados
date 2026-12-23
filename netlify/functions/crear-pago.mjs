const PRECIOS = { Corto: 21000, Medio: 25000, Largo: 30000 };

export default async (req) => {
  if (req.method !== "POST") return new Response("Método no permitido", { status: 405 });
  const token = process.env.MP_ACCESS_TOKEN;
  if (!token) return Response.json({ error: "Falta MP_ACCESS_TOKEN" }, { status: 500 });
  const { largo, tipo } = await req.json().catch(() => ({}));
  if (!Object.hasOwn(PRECIOS, largo) || !["sena", "total"].includes(tipo))
    return Response.json({ error: "Datos inválidos" }, { status: 400 });

  // El monto se calcula en el servidor para que nadie lo pueda cambiar
  const promo = Date.now() < Date.parse("2027-01-01T00:00:00-03:00");
  const total = promo ? 20000 : PRECIOS[largo];
  const monto = tipo === "total" ? total : total / 2;
  const sitio = new URL(req.url).origin;

  const r = await fetch("https://api.mercadopago.com/checkout/preferences", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      items: [{ title: `Alisado ${largo} - ${tipo === "total" ? "total" : "seña"}`, quantity: 1, currency_id: "ARS", unit_price: monto }],
      back_urls: { success: `${sitio}/?pago=ok`, pending: `${sitio}/?pago=pendiente`, failure: `${sitio}/?pago=error` },
      auto_return: "approved",
    }),
  });
  const d = await r.json();
  if (!r.ok) { console.error(d); return Response.json({ error: "Mercado Pago rechazó el pedido" }, { status: 502 }); }
  return Response.json({ url: d.init_point });
};

export const config = { path: "/api/crear-pago" };
