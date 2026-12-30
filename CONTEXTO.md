# Contexto del proyecto

Este documento es la memoria del proyecto: para retomar en una sesión nueva (o
en la otra computadora) sin perder lo decidido. El `README.md` explica cómo usar
y levantar la app; esto explica **por qué** las cosas son como son y qué queda
pendiente.

## Qué es

App para seguir obras de construcción entre varias empresas socias. Cada obra
lleva su economía (gastos, ingresos, balance entre socias), sus presupuestos
(cotizaciones), sus avances, fotos y documentos. Un solo desarrollador la usa
desde **dos computadoras**, sincronizando por git; la base y los archivos están
en la nube y son los mismos para las dos.

## Stack y arquitectura

- **Next.js 16** (App Router, React 19, TypeScript). Ojo: en Next 16 el
  middleware se llama `proxy.ts`, no `middleware.ts`.
- **Supabase** (Postgres + Auth). La seguridad real es el **RLS**: una empresa
  ve sólo sus obras aunque consulte la API directo. El proxy sólo redirige
  rápido.
- **Google Drive** para archivos (fotos, comprobantes, documentos). En la base
  va sólo el id de Drive; se sirve por una ruta del server que verifica permiso.
  En Drive cada obra se ordena por rubro y por mes, igual que el Archivo (ver
  "Drive ordenado por rubro y por mes").
- **Ámbito Financiero** para la cotización del dólar blue (endpoint `informal`).

Convenciones de código:
- Helpers de servidor en `lib/*.ts` (leen la base, marcados "SÓLO SERVIDOR").
  El cálculo puro que también usa el cliente va aparte (ej. `lib/reparto.ts`),
  para no arrastrar Supabase al bundle del navegador.
- Server actions en `app/**/actions.ts`.
- Estilos inline en objetos al final de cada archivo (no hay CSS aparte).
- **Formularios**: el `field` de la grilla de dos columnas lleva siempre
  `alignContent: "start"`. Sin eso, una celda con ayuda debajo estira a su
  vecina y el input de al lado queda flotando a media altura: las filas dejan de
  alinearse y la pantalla se lee torcida.
- **La ayuda debajo de un campo es para lo que no se deduce mirándolo**: cuánto
  hay en la cuenta, cuánto da el IVA, por qué el desplegable ofrece una sola
  opción. Lo que ya dicen la etiqueta o el placeholder no se repite abajo, y
  **"opcional" va al lado de la etiqueta** —en gris, no en un renglón propio—:
  dice lo mismo, no corre el campo vecino y deja la ayuda libre para lo que de
  verdad hay que explicar.
- **Los títulos alcanzan.** Se barrió la app de subtítulos que contaban de qué
  se trataba la pantalla ("Registro visual de avances", "Corregí los datos del
  gasto") y de ayudas que definían el campo que tenían encima ("La localidad,
  que es lo que se lee en el listado"). Se leían como un manual pegado a la
  pantalla y empujaban los datos para abajo. Lo que sobrevive es de tres clases:
  un **número** que no está en ningún otro lado (el disponible de la cuenta, el
  IVA, lo ya cargado contra un presupuesto), una **cotización de dólar** —a qué
  cambio se guarda, de qué fecha, de dónde sale— o una **consecuencia que
  sorprende** (que el archivo pise al anterior, que el catálogo sea el mismo en
  todas las obras, que un ajuste de saldo no sume al total gastado). Si un texto
  no entra en ninguna, no va: al escribir una pantalla nueva, ese es el filtro.
- **Los títulos de columna van en negro** (`ui.th`, 30/09/2026). En gris claro
  la fila de encabezados se leía como un renglón más de datos: el rótulo manda
  sobre lo que tiene debajo y el color es lo que lo dice. El tamaño chico y las
  mayúsculas se mantienen —un título grande le robaría la atención a los
  montos—. El triángulo del filtro también es negro (`ui.botonFiltro`), así que
  el estado ya no lo puede dar el color: lo da la forma, `ui.FILTRO_PUESTO`
  relleno cuando la columna filtra y `ui.FILTRO_SIN_PONER` de contorno cuando
  no. Los rótulos de tarjeta (`ui.label`, "TOTAL GASTADO") siguen en gris: son
  el nombre de un número, no el título de una columna.
- **Cada columna, alineada con su título** (06/10/2026): el `th` lleva el
  mismo relleno lateral que sus celdas y la misma alineación. Campos que se
  escriben (cantidades, precios unitarios) centrados bajo el título; montos
  calculados a la derecha. Con rellenos distintos (`ui.th` 12px y una celda de
  6px) la columna queda corrida y se nota.
- Los comentarios explican el **porqué**, no el qué. Mantener ese estilo.
- `formatMoney` y `formatUSD` muestran **dos decimales** (los gastos se cargan al
  centavo). En dólares importa igual o más: $ 1.200.000 al cambio de 1.433,90 son
  US$ 836,88, y mostrar US$ 837 inventa doce centavos. La conversión se guarda al
  centavo desde siempre —`convertirMonto`—; lo que redondeaba era el formato.
- **Todo campo de plata es `InputMonto`**, no un `<input type="number">`: se
  escribe con coma decimal —y **la tecla punto también es la coma**, porque es
  la que tiene el teclado numérico— y los puntos de miles aparecen solos
  (1.235.879,35), porque en un monto grande sin puntos no se sabe si son cientos de miles o
  millones hasta contar dígitos, y así se cargan ceros de más. Lo que viaja al
  servidor es el número limpio ("1235879.35") por un input oculto con el `name`
  del campo: los server actions siguen haciendo `Number(formData.get(...))`.
  Sirve controlado (`value` limpio + `onChange` limpio) o con `defaultValue`.
  Las cantidades que no son plata (m², unidades, pisos, cantidad de un item,
  porcentajes) siguen siendo `type="number"`.

## Modelo de dominio y decisiones (lo que no es obvio del código)

### Los cuatro roles (30/09/2026)
`admin`, `desarrollador`, `inversor` y `comprador`, en `lib/roles.ts` (módulo
puro: nombre, emoji y alcance de cada uno) y en el `check` de `perfiles.rol`.

**`empresa` pasó a llamarse `desarrollador`**: es el mismo usuario —el de una
socia, que ve las obras donde su empresa es socia— con el nombre con el que se
lo piensa. Por eso fue un rename y no un rol nuevo, y **ninguna policy se
tocó**: todas se apoyan en `empresa_id`, no en el nombre del rol. El alcance no
cambió: "ve todo" es todas las solapas de sus obras, no las obras de las demás.

**Inversor y comprador existen como rol pero no ven nada todavía.** No
pertenecen a ninguna empresa, así que `puede_ver_obra()` no les matchea
ninguna: entran y no encuentran obras. Es la falta segura mientras sus
pantallas no existan —la otra sería mostrarles la obra entera—. Lo que van a
ver (su parte y el avance, no la economía) está en Pendientes.

El `perfil_coherente` quedó en una línea: `rol = 'desarrollador' or empresa_id
is null`. Sólo el desarrollador pertenece a una empresa; el administrador las
ve todas y los otros dos no son de ninguna. Un desarrollador sin empresa sigue
siendo el pendiente de asignación de siempre.

**El emoji sale del rol y no se elige** (🔑 🏗️ 💰 🏠). Dos inversores se ven
iguales a propósito: lo que hay que reconocer de un vistazo es de qué lado está
cada uno, no quién es. Son objetos y no caras —la llave, la grúa, la plata, la
casa— para que no le compitan a los íconos de trazo del resto de la app, que
no usa ninguna librería de íconos.

Organizar usuarios es del administrador: `/usuarios` redirige al resto y la
barra lateral ni les ofrece el destino (`AppSidebar` pasó a ser server
component para poder leer el rol; la franja en sí quedó en
`AppSidebarRail`). La base ya lo garantizaba —la policy de `perfiles` sólo le
deja ver el suyo a los demás—, pero sin eso un desarrollador entraba a una
pantalla que se veía rota en vez de a una que no le corresponde.

### Ingreso y usuarios (16/12/2026)
Pedido del usuario: que entrar sea lo más seguro posible y que se puedan sumar
usuarios. Primero eligió invitación por email y se hizo entera; después, viendo
lo que pedía configurar, **decidió lo más simple y seguro: crear los usuarios
a mano en el panel de Supabase, sin clave de servicio en el servidor.**

**Cómo se suma alguien hoy** (lo explica /usuarios): Supabase → Authentication
→ Users → Add user → Create new user, con una contraseña larga y Auto Confirm
→ en /usuarios se le pone nombre, rol y empresa → se le pasa la contraseña por
otro canal que el mail → la cambia en Mi perfil → Cambiar contraseña. Si se la
olvida, el admin le pone otra desde el panel: el login dice "Pedile una nueva
al administrador" en vez de "¿Olvidaste tu contraseña?", porque sin SMTP propio
el mail no le llega a nadie de afuera.

Por qué sin clave de servicio: saltea todos los permisos, y con pocos usuarios
no vale tenerla en Vercel. **La invitación por email quedó hecha y dormida**:
con `SUPABASE_SERVICE_ROLE_KEY` cargada aparece el formulario en /usuarios, y
con SMTP propio se puede volver a mostrar el link a /login/recuperar. Lo de
abajo describe esa parte para cuando haga falta (muchos compradores).

**Invitación por email (dormida)**:

en /usuarios el admin pone email, nombre, rol y
empresa → `inviteUserByEmail` (con la clave de servicio, `lib/supabase/admin.ts`)
→ el trigger de auth.users crea el perfil como desarrollador pendiente → la
action lo completa con rol y empresa **con la sesión del admin**, no con la
clave de servicio, para que el candado siga siendo la policy. A la persona le
llega el mail, toca el link → /login/confirmar → botón Continuar → `verifyOtp`
→ /contrasena → elige contraseña → adentro. La lista muestra el email de cada
uno y "Invitación sin aceptar" con Reenviar (Supabase sólo reenvía si la
cuenta no se confirmó).

- **El link no se canjea al abrirlo**, se canjea con el botón: los filtros de
  correo de algunas empresas abren los links para revisarlos y gastaban el
  token, que es de un solo uso.
- **/contrasena** sirve para los tres caminos (invitación, "¿Olvidaste tu
  contraseña?" en /login/recuperar, y "Cambiar contraseña" en Mi perfil).
  Mínimo 10 caracteres (`app/contrasena/reglas.ts`). Al guardarla cierra las
  **otras** sesiones de la cuenta.
- Recuperar contesta lo mismo exista o no el email (no se revela quién tiene
  cuenta).
- **La clave de servicio saltea el RLS**: sólo se usa para `auth.admin`, y
  cada action chequea contra la base que quien pide es admin antes de crear el
  cliente. Va en `SUPABASE_SERVICE_ROLE_KEY`, sin `NEXT_PUBLIC_`, en
  .env.local y en Vercel. Sin ella /usuarios anda igual, sin invitar.
- **Migración `20261216150000_sin_asignar_no_lee_nada`**: policy RESTRICTIVE
  `<tabla>_solo_asignados` en todas las tablas con RLS menos perfiles. Una
  cuenta sin asignar (desarrollador sin empresa) no lee ni los catálogos, que
  antes eran `using (true)`. Es la segunda llave por si el registro público se
  vuelve a prender. **Ojo: una tabla nueva no la hereda**; si es un catálogo
  con `using (true)`, agregarle la suya.
- **Encabezados de seguridad** en next.config.ts: frame-ancestors self
  (/ver usa un iframe propio), nosniff, Referrer-Policy, HSTS,
  Permissions-Policy. Sin CSP entera: los estilos en línea de toda la app la
  romperían.

**Lo que se configura en el panel de Supabase** (no está en el repo). Hoy hacen
falta el 1 y el 2; del 3 al 6 son sólo para activar la invitación:
1. Authentication → Sign In / Providers → **apagar "Allow new users to sign
   up"**. Al 16/12 estaba prendido: cualquiera podía crearse una cuenta con la
   clave pública.
2. Authentication → Policies (o Providers → Email) → contraseña mínima **10**.
3. Authentication → URL Configuration → Site URL
   `https://gestion-desarrollo.vercel.app`. Los links de los mails salen de ahí.
4. Authentication → Emails → SMTP Settings → **un servidor propio**. El de
   Supabase sólo le manda a los miembros del equipo del proyecto y unos pocos
   por hora: sin esto las invitaciones no llegan.
5. Authentication → Emails → Templates: en **Invite user** y en **Reset
   Password**, el link tiene que ir a /login/confirmar con `token_hash`:
   - Invite: `{{ .SiteURL }}/login/confirmar?token_hash={{ .TokenHash }}&type=invite`
   - Reset: `{{ .SiteURL }}/login/confirmar?token_hash={{ .TokenHash }}&type=recovery`
   Con el `{{ .ConfirmationURL }}` de fábrica la sesión vuelve en el fragmento
   (#) de la URL, que el servidor no ve.
6. Project Settings → API Keys → copiar la **service_role** (o una secret key)
   a `SUPABASE_SERVICE_ROLE_KEY` en .env.local y en Vercel (Settings →
   Environment Variables), y redeploy.

### Reparto entre socias
Cada obra tiene N empresas socias con un porcentaje (suman 100). Los gastos se
cargan por el 100% indicando quién pagó; el reparto sale del porcentaje. El
"total gastado" no se guarda: se deriva.

### Ingresos de fondos y dinero en cuenta
Van en **una sola solapa, Ingresos**: "Dinero en cuenta" se fusionó adentro. Eran
dos pantallas de lo mismo —todo ingreso suma a la cuenta, y la lista de
movimientos de la cuenta repetía el listado de ingresos entero—. Quedó: cuatro
tarjetas y **una sola tabla de movimientos**, cada fila con lo que entró o salió
y nada más. Las entradas dicen su origen y las salidas son los gastos que
tocaron la cuenta. La ruta vieja `dinero-en-cuenta` **redirige** a `ingresos`,
para no romper enlaces guardados.

**Se edita desde una columna Editar**, la última, igual que en el listado de
gastos. Antes el enlace era el texto del detalle: nada anunciaba que llevaba a
un formulario, y se hacía clic esperando la ficha del movimiento para aparecer
editándolo. La tabla mezcla ingresos y gastos y cada fila va al formulario que
le toca, así que la columna sirve para las dos.

**Cuánto queda lo contestan las tarjetas, y una sola vez.** La tabla llevaba una
columna *Quedan* con el saldo corriente después de cada movimiento: la primera
fila repetía la tarjeta de arriba y las de abajo eran saldos intermedios que
nadie pregunta. Con la columna se fue también el acumulado —la lista se ordena
del más nuevo al más viejo y listo—. Por lo mismo salió de las dos tarjetas de
cuenta la nota *entró …*: con Gastos al lado, lo que entró es el saldo más lo
gastado, un número que se deduce mirando.

**Nada se valúa en pesos para mostrarlo.** Las cuatro tarjetas son *Cuenta en
pesos · Cuenta en dólares · Gastos en pesos · Gastos en dólares*: son dos
cuentas distintas, cada una en su moneda, y las dos primeras van en verde
(saldos que no pueden ser negativos). Antes
arriba iban *Total ingresado · Aportes de socias · Inversores y compradores*,
las tres valuadas en pesos: un aporte de US$ 5.000 aparecía como $ 7.725.000,
que es un número que no existe en ningún lado —los dólares siguen siendo
dólares hasta que un gasto los use, y ahí el cambio lo pone el gasto—. Lo único
que sí se dice en pesos es cuánto **rindieron** los dólares que salieron, al
cambio con que se cargó cada gasto, porque eso sí pasó de verdad.

Se fue con eso la tabla *entró / se usó / disponible*, que repetía los mismos
cuatro números, y el corte **socias vs. terceros**, que sólo se podía expresar
en pesos; sigue en la tabla de movimientos, fila por fila, y en el balance como
`fondos_terceros`.

### La agenda de inversores
Solapa **Inversores**, al lado de Ingresos porque es su otra mitad: Ingresos
dice qué entró, Inversores dice **cuánto falta que entre**.

Un inversor era antes un nombre escrito a mano en cada ingreso
(`ingresos.aportante`). Servía para saber de dónde vino la plata, pero no para
la pregunta de todos los días —por cuánto firmó y cuánto le falta—: con el
nombre suelto no hay a qué colgarle el compromiso, y dos aportes del mismo
inversor sólo se juntaban si el nombre se escribía igual las dos veces. Ahora
cada uno tiene ficha (`inversores`, por obra) y los ingresos cuelgan de ella
(`ingresos.inversor_id`).

Los **compradores de unidades van en la misma tabla**, con un `tipo` que toma
los mismos valores que `ingresos.origen`. Tienen exactamente la misma forma
—firman por un monto y lo pagan en cuotas—, así que dos tablas gemelas no se
justificaban.

**El compromiso se lleva en pesos y en dólares por separado**, como los dos
lados de la cuenta: quien firmó por US$ 100.000 los debe en dólares, y aportar
pesos no le baja esa deuda. Nada se valúa de un lado al otro. El dato para
netear existe (cada ingreso guarda su `cotizacion`), pero es una decisión de
negocio que no se tomó: mezclarlas obligaría a elegir a qué cambio se cancela
una deuda, y esa elección cambia el saldo.

Los dos montos pueden quedar en **cero, que significa "no se sabe"** y así lo
dice la pantalla. Hacía falta para la migración: los inversores que ya estaban
cargados a mano pasaron a la agenda con sus aportes, pero nadie sabe por cuánto
firmaron. Un cero mostrado como saldo se leería "ya no debe nada", que es lo
contrario.

Borrar una ficha con aportes está **frenado por la base** (`restrict`): sería
borrar plata que entró de verdad. Y `ingresos.aportante` quedó como respaldo de
los nombres viejos —no se escribe más, se lee sólo si un ingreso no tiene ficha.

La plata que **entra**: aportes de socias, inversores o compradores de unidades.
La cuenta de la obra tiene **dos lados que no se mezclan**: pesos y dólares. Un
aporte en dólares queda en dólares hasta que se use; recién al pagar un gasto se
define a cuánto se vendieron (cotización personalizada si fue otro cambio).
- Aporte de socia → cuenta como aporte suyo (igual que pagar un gasto). Por eso
  lo pagado con la cuenta no se le atribuye a nadie (sino se contaría dos veces).
- Aporte de inversor/comprador → baja el gasto que se reparten las socias.
- **Invariante nuevo**: la suma de los saldos ya NO da cero; da la plata que
  todavía está en la cuenta. Vacía la cuenta, vuelve a dar cero.
- Al pagar un gasto con la cuenta se elige cuánto sale de cada lado; si no
  alcanza, la diferencia la pone una socia, calculada sola.
- **Un gasto en pesos pagado con los dólares de la cuenta.** En la cuenta
  suele haber sólo dólares y el papel dice pesos. La casilla *El gasto es en
  pesos: descontar dólares al cambio* (dentro de "Pagar con el dinero en
  cuenta") pide el monto en pesos (`caja_pesos_en_dolares`) y los dólares
  salen de dividir por el cambio, al centavo, en `resolverMontos`. Como
  redondear los dólares desvía unos pesos (6,51 × 1.535 = 9.992,85), el cambio
  que se guarda es el **implícito** (pesos ÷ dólares) para que el gasto quede
  exactamente en los pesos cargados; la moneda del gasto queda en **ARS**
  aunque de la cuenta hayan salido dólares. Si los dólares no alcanzan, el
  resto lo pone una socia, como siempre. **Ojo con el redondeo**: `cotizacion`
  es numeric(14, 4), así que `caja_usd × cotizacion` (la columna calculada
  `monto_caja`) se aparta de `monto` hasta medio diezmilésimo por dólar —15
  centavos con US$ 3.000—. El check `gastos_caja_coherente` tolera un
  diezmilésimo por dólar además del centavo, y las pantallas que preguntan "¿la
  cuenta cubrió todo?" (listado de gastos, movimientos de Ingresos, ficha)
  comparan con **medio peso** de tolerancia, no al centavo.
  **El modo se guarda** (`gastos.pesos_con_dolares`, 25/09/2026). Antes sólo
  quedaba el resultado, y al editar el formulario rearmaba el gasto como
  dólares cargados a mano: la casilla aparecía destildada, el cambio se
  mostraba —y se volvía a mandar— redondeado a dos decimales (1.443,00 en vez
  del implícito 1.443,0005), y aparecía "el dinero en cuenta no alcanza, falta
  $ 0,11". Ahora se guarda la intención, igual que `cotizacion_manual`, y al
  editar vuelve el modo con los pesos del papel (el monto). La migración marcó
  los que ya estaban por cómo habían quedado: moneda ARS, dólares de la cuenta
  y ningún peso de ella (un gasto en dólares queda con moneda USD). La
  cotización manual se muestra siempre a dos decimales, que es lo que el campo
  manda.

**Aporte de todas las socias a la vez.** Cuando la obra pide plata la suelen
poner todas el mismo día, así que el desplegable de empresa ofrece "Ambas
empresas" (o "Todas las socias" si son más de dos). Se carga un monto total y
se **divide en partes iguales** —no por el porcentaje de participación: eso es
el reparto del gasto, no de lo que cada una decide poner—; con la casilla
*Aportan montos diferentes* aparece un campo por empresa y el total es la
suma. No hay un modelo nuevo: se guarda **un ingreso por socia** con su
parte, y el balance, la caja y los listados no se enteran. Cada uno se edita
y se borra por separado; el comprobante, si lo hubo, se sube una vez por
ingreso para que borrar uno no deje al otro sin archivo. La opción sólo está
al crear: un ingreso guardado es de una sola empresa.

**Agenda de ingresos** (botón al lado de *Nuevo ingreso*; ruta
`ingresos/agenda`). Los aportes de las socias a veces vienen en cuotas de
afuera —otro emprendimiento que se está cobrando y cuyas cuotas entran acá
como aporte de las empresas— y los ingresos reales no dicen cuánto falta ni
cuándo. La agenda es una capa de planificación encima: tabla
`ingresos_previstos` (empresa, fecha prevista, monto en su moneda, detalle,
serie y número de cuota), **sólo para socias** —los inversores y compradores
tienen su compromiso total en su propia agenda y con eso alcanza—. Nada de
esto toca la caja ni el balance: la plata cuenta recién cuando entra.

Se cargan **en serie**: cantidad, monto habitual y primera fecha, y la lista
se arma sola (una por mes, el 31 cae al último día del mes corto) con cada
fila editable, porque lo normal es "11 de 4.000 y una de 6.000". El detalle no
se escribe: es *Cuota Nº x*, con el concepto adelante si se puso. "Ambas
empresas" reparte cada cuota en partes iguales y da una serie por empresa.

**Cumplir una cuota es cargar el ingreso real** desde *Registrar ingreso* en
la fila: abre el alta de ingreso con todo precargado y el ingreso guarda
`previsto_id` (único: una cuota se cumple con un solo ingreso). La agenda
cuenta lo ingresado por lo que entró de verdad, no por lo previsto —si la
cuota de 4.000 entró como 3.800, faltan 200 aunque figure cumplida—. Borrar
la cuota no borra el ingreso (`set null`), y borrar el ingreso deja la cuota
pendiente otra vez. Estados: pendiente, vencida (pasó la fecha y no entró),
ingresada.

### Detalle predefinido (gastos e ingresos)
El detalle es texto libre y así "Jornales", "jornales sem 3" y "Pago jornales"
son lo mismo escrito distinto. Al lado de la etiqueta *Detalle* hay una casilla
**Predefinido** (`DetallePredefinido`, el mismo componente en `GastoForm` y en
`IngresoForm`): marcada, el texto se vuelve un desplegable con el catálogo y
una opción *Agregar uno nuevo…* que abre un campo; lo que se escribe ahí queda
en el catálogo al guardar. El catálogo (`detalles`) es **compartido entre
obras** como proveedores y rubros, y tiene **una lista por ámbito** —Gasto o
Ingreso—: "Jornales" no es un ingreso. El gasto y el ingreso siguen guardando
`concepto` como texto —no hay FK—: el catálogo es una ayuda para escribir
igual, y si sumar el nuevo fallara la carga se guarda lo mismo. Al editar, la
casilla arranca marcada si el detalle guardado está en su lista. Lo alimenta
cualquiera que cargue (los usuarios de empresa no son administradores); borrar
o renombrar es del administrador, por ahora sólo desde la base.

### Rubros por obra
Cada obra tiene el catálogo entero y **marca cuáles usa** (columna `activo`).
Los desplegables ofrecen sólo los marcados. Desmarcar no borra: un rubro con
gastos sigue mostrándolos. Cada rubro además dice qué se cotiza en él
(`usa_materiales`, `usa_mano_obra`) — el terreno se compra, una demolición es
puro trabajo. Eso se marca en la solapa **Presupuestos**, al lado del rubro.

#### Lo que se crea en una obra queda para todas (01/12/2026)
Decidido con el usuario: un rubro o una tarea creados en una obra aparecen en
**todas las obras, sin marcar**, para ir armando una sola base. Va en la base
(migración `20261203100000_rubros_y_tareas_para_todas_las_obras`), con dos
disparadores `security definer` —la plantilla y el catálogo sólo los escribe un
administrador—:
- **`repartir_rubro_nuevo`** (after insert en `rubros`): el rubro creado en una
  obra se suma a la plantilla (`obra_id` null) y, sin marcar, a las demás
  obras. Compara sin mayúsculas. Las obras nuevas lo reciben por la plantilla.
  Renombrar, borrar y marcar siguen siendo de cada obra.
- **`sumar_tarea_al_catalogo`** (before insert en `computo_items` sin
  `tarea_id`): "+ Crear tarea nueva" del cómputo (antes "ítem propio") crea
  la tarea en el catálogo con el rubro **por nombre** y engancha la fila de la
  obra. Si el catálogo ya tenía una igual en ese rubro, usa ésa; si además ya
  estaba en la obra, da error. Entra sin composición; la casilla "Usar también
  como modelo" del desglose se la pone.
- **Lo que ya existía** se repartió en la misma migración: los rubros de cada
  obra a la plantilla y a todas; los ítems propios al catálogo (uno por nombre
  y rubro), con el desglose del más viejo como composición, y enganchados. Un
  ítem que chocaba con otro de la misma obra quedó propio.

### Presupuestos
Cotizaciones por rubro, separadas para materiales y mano de obra. Cada tipo es
un **acordeón a lo ancho** que arranca cerrado: con varias cotizaciones cargadas
el bloque se hacía interminable. En el encabezado viven los números —monto
aprobado **en verde**, gastado y diferencia, en columnas alineadas entre
rubros— y la lista es el detalle que se abre. En el encabezado va **sólo el
monto**: con el nombre de quien cotizó al lado se cortaba, y el nombre ya está
en la ficha al abrir, donde la aprobada aparece primera y en verde.

La tercera columna es **Restante** —aprobado menos gastado, en rojo—, no
"diferencia": lo que se quiere saber es cuánto falta poner. La ficha de arriba
usa el mismo número que la de "Resta pagar" del Balance y se calcula igual
(sólo lo cotizado, sólo saldos positivos); antes eran dos números distintos
para la misma pregunta.

De cada bloque se aprueba una (la elegida), que engancha con el
proveedor/contratista de gastos. El gasto avisa si se pasa de lo cotizado, pero **no frena** (puede haber
compra de urgencia). Dos números conviven: presupuesto **estimado** (manual, en
Editar obra) y **real** (suma de lo aprobado).

### Cómputo y presupuesto estimado (06/10/2026)
Presupuestos tiene dos solapas: **Cotizaciones** (lo de siempre) y **Cómputo**.
El cómputo es el tercer número de la obra, el de antes de cotizar: cantidad ×
precio de referencia, separado en materiales y mano de obra.

- **`tareas`**: catálogo común a todas las obras, cargado con la tabla de
  costos unitarios de **Revista Cifras #367** (236 tareas; costo directo, sin
  gastos generales, beneficio ni IVA). Lo que Cifras llama "costo de
  ejecución" es `precio_mano_obra`. El rubro va **por nombre** y se engancha
  sin mayúsculas con el rubro de la obra.
- **Rubros de Cifras**: se sumaron al catálogo los que no existían
  (Movimiento de Tierra, Estructuras, Mamposterías y Tabiquerías, Aislaciones,
  Revoques, Contrapisos, Equipamiento, Varios). Los que ya existían con otro
  nombre para lo mismo **no se duplicaron**: Pinturas → Pintura, Vidriería →
  Vidrios y espejos, Cubierta → Cubiertas y Techos, Preliminares de obra →
  Tareas Preliminares, Sanitaria/Incendio → Instalación Sanitaria.
- **`computos`** (uno por obra, con `mes_precios`) y **`computo_items`**:
  tildar una tarea **copia** nombre, unidad y precios; actualizar el catálogo
  no mueve un cómputo ya usado. Tildar marca el rubro como activo en la obra.
  Las tareas creadas en la obra entran al catálogo desde el 01/12/2026 (ver
  "Lo que se crea en una obra queda para todas"); `tarea_id` null queda sólo
  para algún ítem viejo que no se pudo enganchar.
- **`indices_cac`**: un valor por mes, global, se carga a mano. Estimado,
  cotizado y gastado se llevan **a valores del último CAC cargado** antes de
  comparar (`lib/cac.ts`). Un mes sin índice todavía usa el último anterior;
  uno anterior a todo lo cargado queda sin ajustar y la pantalla lo cuenta.
- **Una sola pantalla, estilo SISMAT** (06/10/2026). El cómputo tiene
  cuatro pestañas por `?vista=`: **Tabla de cómputo** (default), **Listado de
  materiales**, **Incidencia de costos** y **Estimado vs. cotizado** (la
  comparación con CAC). Arriba a la derecha: **Excel** (CSV con `;` y coma
  decimal + BOM, que el Excel en castellano abre directo: ruta
  `computo/excel`, con `?vista=materiales` baja el listado), **Imprimir / PDF**
  (`window.print()`; lo marcado `data-no-imprimir` se esconde, ver
  `globals.css`) e **Índice CAC**.
- **Tabla de cómputo**: arriba, el catálogo como **acordeón a lo ancho**
  ("Agregar tareas", `CatalogoComputo`; abierto sólo si todavía no hay nada
  elegido), con buscador, "+ Crear tarea nueva" y los rubros en dos columnas
  de diario como máximo (`columnCount: 2`; con tres se veía pegado), cada uno con "Agregar/Quitar todas". Al costado y
  en vertical se veía apretado. Tildar llama `alternarTarea` y agrega **en el
  momento** con su desglose de modelo; no hay "Guardar selección" (las rutas
  viejas `computo/tareas` e `item/[id]` redirigen). Debajo la planilla
  (`PlanillaComputo`) con encabezado agrupado: Tarea · U · Cantidad ·
  Materiales (Unitario | Subtotal) · Mano de obra (Unitario | Subtotal) ·
  [Integrado, sólo si el rubro lo usa] · Total · Desglose ▾ · 🗑. Los
  unitarios salen del desglose y no se editan ahí. El desglose se **despliega
  dentro de la fila** (`DesgloseTarea`, sin formulario propio: guarda con
  `guardarDesgloseDe` y refresca). El tacho llama `quitarItem`. Las
  cantidades siguen yendo juntas con "Guardar cantidades" (`guardarPlanilla`).
  Las acciones directas devuelven `{ error }` en vez de redirigir, y la
  planilla suma las filas nuevas que llegan al refrescar sin pisar lo que se
  está escribiendo.
- **Listado de materiales** (`listadoDeMateriales`): suma los renglones de
  Materiales de todos los desgloses × cantidad de cada tarea, agrupados por
  nombre y unidad. El renglón genérico de Cifras sale como "<tarea> (sin
  desglosar)". **Incidencia** (`incidenciaPorRubro`): % de cada rubro sobre el
  total estimado, sin ajuste CAC.
- **El precio de una tarea sale sólo de su desglose** (migración
  `20261006160000_desglose_modelo`). Materiales + mano de obra suman al
  total; lo integrado va solo.
- **Desglose por tarea** (`computo_item_desglose`): renglones de Materiales /
  Mano de obra / Integrado **por unidad de la tarea** (15 ladrillos por m²).
  `aplicarDesglose` rehace los precios de la tarea (suma por tipo; cero si no
  hay renglones de ese tipo), sus casillas `usa_*` y prende las del rubro
  para Cotizaciones. Para algo cotizado cerrado (el cartel), gl × 1 y
  desglose en montos.
- **Desglose de modelo** (`tarea_desglose`): cada tarea del catálogo trae
  uno, que se **copia** a la obra al tildarla. Arranca con la referencia de
  Cifras; la casilla "Usar también como modelo para otras obras" del
  desglose lo reemplaza para las obras que la tilden después.
- **Nombre y unidad** se corrigen con el lápiz de la fila (lista fija de
  unidades; Confirmar / Enter, Cancelar / Escape; `editarTareaDelComputo`,
  sólo esa fila). Son de la obra, no tocan el catálogo.
- La comparación es **por rubro** (todavía no por tarea). El desvío total usa
  sólo rubros con estimado y cotizado, para que un rubro sin cotizar no haga
  parecer barata la obra.

#### Configurar el catálogo de tareas: Rubros → Tareas (23/11/2026)
Decidido con el usuario: **el cómputo queda para elegir tareas, cargar
cantidades y ajustar el desglose de la obra**; el catálogo de tareas se
configura en **Rubros → "N tareas ›"** (`/obras/<slug>/rubros/<rubroId>`,
`TareasDelRubro`). El catálogo **sigue siendo común a todas las obras**, y la
página lo dice arriba. Ahí: corregir nombre y unidad, abrir la composición por
unidad, borrar, y **crear tareas nuevas del catálogo** (`crearTareaDelCatalogo`;
antes sólo existían los "ítems propios", que quedan en una obra). En el
cómputo, cada rubro de "Agregar tareas" tiene "Configurar tareas ›".

Las tareas del catálogo nombran su rubro **por texto**, y se buscan por el
nombre del rubro de la obra sin mayúsculas. Un rubro de la obra con otro
nombre que el del catálogo ("Aberturas Puertas", "Albañilería") muestra cero
tareas; las que se creen ahí quedan en el catálogo con ese nombre.

#### Corregir el catálogo de tareas (23/11/2026)
El lápiz de cada tarea en la página del rubro corrige **el catálogo**, que es de
todas las obras: nombre, unidad, o borrarla. Cada obra tiene su copia en el
cómputo (con su propio lápiz en la planilla), así que lo del catálogo les
llega sin pisar lo que se decidió en una obra:
- **El nombre** pasa a las copias que todavía tienen el nombre viejo; una
  renombrada a mano conserva el suyo.
- **La unidad** pasa sólo a las copias sin cantidad ni medición. Una que ya
  tiene 85 m² no pasa a "85 m³": queda, y se avisa cuántas obras quedaron así.
- **Borrar sólo se puede si no la usa nadie**: ni el cómputo de ninguna obra
  ni el dibujo de ninguna planta (que la nombra por id en el jsonb). Si está
  en uso dice dónde, para sacarla de ahí primero. Es para limpiar repetidas y
  mal cargadas, no para sacar una tarea de una obra: eso es destildarla.

#### La composición de una tarea del catálogo (23/11/2026)
Cada tarea del catálogo tiene su **composición**: qué lleva una unidad
—ladrillos, mortero, mano de obra por m²—. Es el desglose de modelo
(`tarea_desglose`) que existía desde el 06/10, que sólo se podía tocar con la
casilla "Usar también como modelo" del desglose de una obra. Ahora se edita
desde la página del rubro: "Composición (n)" de cada tarea, que abre el
mismo editor del desglose (`DesgloseTarea` con `modelo`), sin "en la obra"
ni cotizaciones, que son de cada obra.

Decidido con el usuario: **al cambiar la composición se actualizan las obras
que no la tocaron.** `reemplazarModelo` compara la firma del desglose de cada
obra (`firmaDeDesglose`) con la del modelo viejo:
- **Igual**: es lo que vino al tildarla, nadie lo decidió. Se reemplaza por el
  nuevo y se rehacen sus precios.
- **Distinta**, o con un renglón pedido a cotizar: es trabajo de esa obra, se
  conserva. Su desglose avisa "distinto de la composición del catálogo" con
  un botón **Traer la del catálogo**, que la carga sin guardar.
La casilla "Usar también como modelo" del desglose de una obra pasa por lo
mismo. Al guardar se dice en cuántas obras se actualizó y cuántas la
conservan.

#### Presentaciones comerciales y qué comprar (23/11/2026)
Un material declaraba un solo envase (bolsa de 25 kg). Ahora puede tener
varias **presentaciones** —lata de 1, 4 y 10 litros, balde de 20— en la tabla
`material_presentaciones` (migración `20261123120000`), que se cargan en el
catálogo de materiales debajo de cada uno ("Se vende en"). La unidad de una
presentación tiene que ser la del material o la de su envase: si no, no se
puede comparar con lo que pide el cómputo.

El **Listado de materiales** suma cada material **en su unidad base** —la de
lo que trae el envase si declara uno: 5 kg de cemento, no 0,2 bolsas— y
agrega la columna **A comprar** (también en el Excel), con la combinación que
cubre lo necesario sobrando lo menos posible y, a igual sobrante, con menos
envases (`lib/presentaciones.ts`, `compraMinima`): 27 litros son 1 balde de
20 + 1 lata de 4 + 3 latas de 1; 5 kg de cemento, 1 bolsa de 25. Sin
presentaciones vale el envase del material ("envase de 25 kg" si su unidad es
"un"); sin envase, lo que se compra de a uno (un, bolsa, barra, chapa, rollo,
caja, pallet) redondea a la unidad entera, y lo que va a granel (kg, m³) no
dice nada. Las presentaciones se leen aparte del catálogo y tolerando error:
si la tabla falla, los formularios de gasto siguen abriendo.

#### Del cómputo a una sola cotización (25/11/2026)
Pedido del usuario: "cotizando el desglose unificado así enviamos una sola
cotización". El ladrillo hueco 8 lleva ladrillo, cemento, cal, arena y hierro:
antes cada uno de esos renglones tenía su casilla **"Cotización"** en el
desglose y cada tilde creaba un pedido suelto. Cinco pedidos por una tarea, y
el corralón quiere **una lista**.

Ahora se tilda en la **tabla de cómputo**, al lado del nombre de cada tarea
(sólo las que tienen materiales en su desglose: de una de mano de obra sola no
hay nada que pedirle al corralón). La barra de arriba cuenta lo elegido y
lleva a `presupuestos/computo/cotizar?items=…`, que muestra el desglose de
**todas las tareas sumado en una sola lista** —el cemento de la mampostería y
el del revoque son un renglón— con cantidad, lo computado y qué hay que
comprar, y pregunta a qué rubro se anota (viene propuesto el que más pesa).

De ahí sale **un** `presupuesto` "A cotizar" de tipo Materiales con sus
`presupuesto_materiales`: material y cantidad, **sin precio** —un cero se
leería como gratis—, que es lo que carga el proveedor cuando conteste. Sin
migración: la tabla de items ya existía, es la misma que usa un presupuesto de
corralón. El pedido es el que ya se dibujaba en Cotizaciones; sólo cambió el
texto del acordeón, que en un pedido dice "a cotizar" y no "cotizados". Al
volver, la solapa abre el bloque del pedido recién hecho (`?nuevo=<id>`).

Decisiones que vale la pena no volver a discutir:
- **La lista se rehace en el servidor** (`listadoDeMateriales` sobre
  `getComputo`), no se confía en lo que manda el navegador, igual que el pase
  del plano. Por eso el botón se apaga con cantidades sin guardar: el pedido
  las leería de la base y saldrían las viejas.
- **El pedido NO se enlaza a los renglones del desglose.** `porUnidadDe` divide
  `cotizacion.monto` —que es el total del presupuesto— por la cantidad de la
  tarea: colgar varios renglones de un mismo pedido le daría a cada uno el
  monto entero. El camino de vuelta (usar lo cotizado en vez de lo computado)
  sigue siendo el de los pedidos viejos, renglón por renglón.
- **Lo que no apunta a un material del catálogo no puede ser item**
  (`presupuesto_materiales.material_id` es NOT NULL). Va escrito en las
  **observaciones** del pedido, y la pantalla lo dice antes de pedirlo: nadie
  se entera después de que faltaba la mitad.
- **La casilla "Cotización" del desglose se sacó**, pero no se borró nada:
  `computo_item_desglose.presupuesto_id` y `usar_cotizado` siguen, la columna
  aparece sólo en los renglones que ya tenían pedido y ahí se sigue eligiendo
  entre computado y cotizado. Lo que ya no hay es cómo pedir uno nuevo desde
  el desglose. `sincronizarCotizaciones` no crea ni borra nada de más porque
  `cotizar` pasó a ser siempre `presupuestoId !== null`.

**La casilla dice qué es y se acuerda** (pedido del usuario, 25/11): era un
tilde suelto al lado del nombre, sin decir para qué, y volvía vacía después de
pedir. Ahora es su propia columna con encabezado **"Cotizar"**, y una tarea que
ya está en un pedido **"A cotizar"** viene tildada y apagada, con el título
diciendo de qué fecha es el pedido. Cuando ese pedido se cotiza —pasa a
Pendiente o Aprobado— la tarea se libera y puede ir a otro proveedor; para
pedirle lo mismo a dos corralones está "Duplicar" en la tarjeta de la
cotización.

Eso necesitó saber **qué tareas entraron en cada pedido**, que hasta entonces
vivía sólo en el texto del `detalle` y no se podía consultar: tabla
`presupuesto_computo_items` (migración `20261201100000`, aplicada), muchos a
muchos, que es sólo de dónde salió el pedido y no tiene nada que ver con
`computo_item_desglose.presupuesto_id`. La lee `getTareasPedidas`, que tolera
el error: si falla, la planilla pierde el tilde pero se sigue pudiendo
computar. El action además frena el pedido repetido y **nombra** la tarea, en
vez de dejarla afuera en silencio; si algo falla después de crear el pedido,
se deshace entero.

De paso: el subrubro pasó a ir **arriba** del encabezado de la tabla (el
usuario lo pidió dado vuelta), como `caption`, porque un `thead` tiene que ir
antes del `tbody` y no hay forma de meterle una fila encima. Sube el del
primer grupo; los subrubros que siguen cortan la tabla con su banda, como
siempre.

**Las tareas van bajo su subrubro aunque se carguen después** (03/12/2026:
"Mano de Obra - H° A°" y el encofrado visto, creadas sin subrubro, salían
bajo "Metálica" porque eran las últimas de Estructuras). `lib/subrubros.ts`
ordena por grupo —en el orden en que aparece cada subrubro, y dentro del
grupo el de la lista— y lo usan el catálogo del cómputo, el selector, la
planilla y Rubros → Tareas. Las sin subrubro van al final, bajo "Otras", si
el rubro tiene subrubros; si no tiene ninguno, sin título. El subrubro de una
tarea del catálogo se cambia con su lápiz en Rubros → Tareas, y pasa a todas
las copias del cómputo (en la obra no se edita: es sólo el título del grupo).
Al cargar o corregir una tarea, el subrubro se elige de un desplegable con
los que ya tiene el rubro, o con "+ Nuevo subrubro…" se escribe uno
(`ElegirSubrubro`, 29/12/2026: antes era un texto cuyas sugerencias sólo
aparecían al tipear).

**La planilla entra sin desplazador** (pedido del usuario, 25/11: "ese
desplazador se debería ver completo a pantalla completa"). Eran dos cosas a la
vez: el tope de 1480px del `AppShell` dejaba 400px de margen vacío a los
costados **mientras la tabla se corría**, que es lo peor de los dos mundos, y
la tabla pedía 1544px. Ahora la página del cómputo va `aLoAncho` (opción nueva
del `AppShell`: saca el tope y deja los márgenes de siempre) y la tabla bajó a
1468px, con los anchos en constantes (`ANCHO_TAREA`, `ANCHO_UNITARIO`…) de las
que sale el mínimo, para que no se puedan mover por separado. El unitario es
más angosto que el subtotal —uno lleva el precio de un m² y el otro el de la
obra entera— y los botones de la fila pasaron de 128 a 118px. Entra entero a
partir de una ventana de ~1660px; abajo de eso vuelve el desplazador, que es
lo correcto, y la columna de la tarea ya no se aplasta. Verificado celda por
celda: nada recortado ni envuelto.

Los acordeones por rubro de la tabla de cómputo **arrancan cerrados**
(se abre el que tiene la fila que llega desplegada por enlace), y el ancho
mínimo de esas tablas pasó a calcularse (`anchoMinimo`). Estaba fijo en
1180px, que no alcanzaba cuando aparecen las columnas de Integrado: la columna
de la tarea —la única sin ancho— se aplastaba a dos letras por renglón.

### De dónde sale cada número del cómputo (20/11/2026)
Tres capas nuevas con la misma idea atrás: **guardar lo que se sabe y derivar
lo que se necesita**, en vez de guardar el resultado y perder la cuenta. Antes,
un desglose decía "0,6 bolsas por m²" y una tarea decía "22,28 m³": los dos
números eran correctos y ninguno se podía verificar.

- **El envase del material** (`materiales.contenido`, `contenido_unidad`):
  cuánto trae la bolsa en la que se compra. Opcional, y las dos columnas van
  juntas o no va ninguna (`check` en la base): un "30" sin unidad no convierte
  nada. Va en el material y no en la tarea porque la misma bolsa de 30 kg
  sirve para el revoque grueso y para el fino.
- **El consumo del renglón** (`computo_item_desglose.consumo` y
  `consumo_unidad`; lo mismo en `tarea_desglose`): se carga **18 kg por m²** y
  la cantidad en bolsas sale de dividir por el contenido. `cantidad` sigue
  mandando en todos los precios; el consumo la **explica** y la rehace si
  mañana la bolsa cambia de tamaño. Se guardan las dos, y al leer el cómputo
  la cantidad se recalcula si el consumo está y su unidad es la del envase. La
  regla vive sola en `lib/consumo.ts`, sin importar nada, porque la usan el
  servidor al leer y la pantalla al escribir: si cada uno convirtiera a su
  manera, la fila mostraría un número y la base guardaría otro.
- **La medición de la tarea** (`computo_item_medicion`): de dónde salen los
  22,28 m³ de vigas. Un renglón por elemento medido, con `nivel` (texto
  libre), `etiqueta` (V-201), `forma` y `unidades`. La forma dice qué se
  multiplica —`prisma` a×b×c, `superficie` b×c (espesor por área),
  `directo` c (un volumen ya calculado aparte)— porque meter las tres en una
  sola columna es lo que vuelve ilegible una planilla. La cantidad de la tarea
  es la suma y **la calcula el servidor** al guardar: de ella salen los precios
  y el peso del avance físico. Un elemento al que le falta una medida de las
  que su forma pide **no suma** y se cuenta aparte, así lo que falta medir se
  ve restando. Reglas en `lib/medicion.ts`.
- **La medición se pide al abrir**, no viene con la planilla: una tarea puede
  tener 250 elementos y casi nunca se miran. En pantalla van en **bloques por
  nivel**, con el nombre del piso y su subtotal arriba, y plegables; una
  medición de más de 24 elementos llega plegada (las 132 vigas de Andonaegui
  medían 7.082 px abiertas y 482 plegadas). El bloque se identifica por una
  clave propia y no por el nombre del nivel, porque dos bloques nuevos se
  llaman los dos "" y agruparlos por texto los fundiría.
- **"Pegar desde Excel"** lee las columnas **por posición** (tipo · ID · ancho
  · alto · largo · unidades · volumen · estado · fuente · nivel) y usa seis. La
  columna de volumen se descarta: el resultado lo rehace la app. Se saltean
  solos los títulos, los subtotales y **el resumen del final**, que es el que
  casi se cuela — sus filas tienen números en las mismas columnas que un
  elemento y sumarlas contaba todo dos veces. Las distingue que una fila de
  totales trae un número donde los elementos traen su nombre.
- **Solapa "Por nivel"** (`lib/niveles.ts`): el cuadro que cierra cualquier
  planilla de hormigón, niveles abajo uno de otro y tareas como columnas. Cada
  celda va en la unidad de su tarea y **no se suman entre sí**; la última
  columna, que está en pesos, sí. Abajo dice cuántas tareas tienen cantidad y
  ninguna medición, y por cuánta plata: sin eso, una obra de la que sólo se
  midió el hormigón mostraría su total y parecería la obra entera.
- **Filtro por rubro** en la planilla: **esconde, no desmonta**. Las filas de
  los otros rubros siguen adentro del formulario, así que una cantidad escrita
  en un rubro y filtrada después se guarda igual. No hay filtro por nivel y es
  a propósito: una tarea vive en todos los pisos a la vez, y filtrarla por uno
  dejaría su cantidad completa abajo de un título que dice "sobre planta baja".
- **Probado con datos de verdad**: el cómputo de hormigón de Andonaegui, 251
  elementos en 5 niveles, pegado en sus cinco tareas. Da 103,080 m³ —22,281 de
  vigas, 48,361 de losas, 13,619 de columnas, 9,725 de escalera y 9,094 de
  tabiques— y el cuadro por nivel reproduce el resumen de la planilla original
  fila por fila, con los 6 elementos de altura pendiente marcados donde van.

### Plantas: medir calcando el plano (22/11/2026)
Solapa **Plantas** del grupo Obra (`/obras/<slug>/plantas`). Una planta es el
plano de un piso —subido como PDF o imagen— con lo que se calca encima: muros
y ambientes. De ahí salen los metros de muro, los m² de pared y los m² de cada
ambiente sin medir a mano. Y esas cantidades **se pasan al cómputo** con un
botón (ver "Del plano al cómputo", más abajo).

Se llama "Plantas" y no "Planos" para que no se lea como Documentos: allá el
plano se archiva, acá se mide. Va en solapa propia y no adentro del Cómputo
porque el dibujo va a servir para más que cotizar (avance, fotos por ambiente).

- **Tabla `plantas`**: una fila por planta, con `altura` (piso a techo: pasa
  metros de muro a m² de pared) y `repeticiones` (cuántos pisos son esa misma
  planta: PB una vez, la tipo de 1.º a 4.º cuatro). Mismo RLS que el cómputo:
  ve quien ve la obra, escribe el administrador.
- **El dibujo se guarda en píxeles de la imagen, no en metros** (`dibujo`,
  jsonb: `{muros, ambientes}`), y la escala son los dos puntos marcados sobre
  la regla del plano más sus metros (`escala`, jsonb: `{a, b, metros}`). Los
  metros se derivan. Así corregir la escala rehace todas las medidas sin mover
  nada, y el calco queda siempre encima del plano. Es jsonb y no una tabla por
  muro porque el dibujo se edita y se guarda entero; las cantidades las hace
  la app.
- **`lib/planta-dibujo.ts`**: la cuenta, pura y sin importar nada, porque la
  usan el editor y el listado. `medir()` devuelve **null sin escala** —no un
  dibujo "en píxeles" que parecería un dato—. Los lectores `leerDibujo` /
  `leerEscala` validan el jsonb al abrir **y** al guardar: un muro roto se
  pierde, el resto de la planta abre.
- **"Pared, una cara"** es largo × altura. No se multiplica por dos: qué cara
  lleva qué terminación es la etapa que sigue, y un total supondría que todas
  se terminan igual. **"Pared sin vanos"** le resta las aberturas, una vez
  —es una cara—; quien mida las dos tiene que descontarlas de las dos.
- **Aberturas** (puertas y ventanas; herramienta Abertura). Van en el mismo
  jsonb (`dibujo.aberturas`), sin migración: un dibujo viejo que no las trae
  abre con la lista vacía. Una abertura **no tiene coordenadas**: vive en su
  muro (`muroId`) a una fracción de su largo (`t`), así se mueve con él y no
  queda flotando si el muro se corrige; borrar el muro se las lleva. El ancho
  y el alto son datos de la carpintería, en metros. **El nombre es un tipo**
  (P1, V2), como en una planilla de carpinterías: cambiarle una medida a una
  P1 se la cambia a todas, y escribir un nombre que ya existe trae sus
  medidas. La planilla (`medir().aberturas`) junta por nombre **y** medidas:
  dos "P1" distintas salen en dos renglones, que es como se ve el error. Se
  colocan con un clic sobre el muro —no asoman por la punta— y con Seleccionar
  se deslizan a lo largo.
- **Una abertura se alinea agarrándola de una esquina.** Seleccionada, muestra
  sus cuatro esquinas —las dos jambas sobre las dos caras del muro—. Agarrada
  del medio se desliza libre, como siempre; agarrada de una esquina, **esa
  esquina** es la que se pega a lo que tenga cerca —la cara de otro muro, un
  rincón, la jamba de otra abertura, una guía— y la abertura va detrás, sin
  salirse de su muro. Hace falta porque lo que se quiere alinear de una puerta
  casi nunca es su centro: es la jamba contra el muro que llega. Sus propias
  esquinas no la atraen —se perseguiría—.
- **Hacer clic en el plano no corre la página.** El lienzo toma el foco al
  tocarlo (para sacarlo del campo donde se escribía), y sin
  `focus({ preventScroll: true })` el navegador desplazaba la página para
  mostrarlo entero: el plano saltaba debajo del puntero justo al hacer clic,
  y el arrastre que seguía caía en otro lado.
- **La mano de la puerta** (`mano`: derecha o izquierda; null en ventanas) y
  hacia qué lado del muro abre (`lado`: 1 o -1 sobre la normal del muro). La
  mano **no es parte del tipo**: la misma P1 se pide derecha en un ambiente e
  izquierda en el de al lado, así que la planilla da un renglón por mano
  ("P1 der. · 2 u", "P1 izq. · 1 u"), que es lo que hay que pedirle al
  carpintero. **Convención: de frente y empujando, el lado de las bisagras**
  (hay quien la nombra tirando, y da lo contrario; por eso la regla está
  escrita debajo del campo). Con la mano y el lado se dibuja la hoja y su
  barrido (`barridoDePuerta`), así lo que dice la planilla se puede comparar
  contra el arco del plano. El lado sale de dónde se hace clic respecto del
  muro, y se invierte desde la ficha; invertirlo mantiene la mano y cambia la
  bisagra de jamba. Una puerta guardada sin mano abre como derecha.
- **El antepecho de la ventana** (`antepecho`, en metros; null en puertas): a
  qué altura del piso arranca. Va **por ventana y no por tipo**, igual que la
  mano: la misma V1 se coloca a 0,90 en un dormitorio y a 1,10 sobre una
  mesada, y la planilla las separa en renglones. **Cero es una ventana hasta
  el piso; null es "sin cargar"**, y así lo dicen la ficha y la planilla: una
  ventana guardada antes de este dato no está a ras del piso, no se sabe. Por
  eso borrar el campo no lo deja en cero. No cambia el vano (ancho × alto);
  sirve para lo que viene —mampostería bajo ventana, dinteles— y para un
  control: si antepecho + alto pasa la altura de la planta, la ficha lo avisa
  en rojo. Una ventana con antepecho cero se lee **"al piso"** en la planilla.
- **Cómo abre la ventana** (`apertura` y `hojas`; null en puertas). Los ocho
  sistemas de cualquier fabricante —de abrir, corrediza, paño fijo,
  guillotina, ventiluz, banderola, desplazable, oscilobatiente— en `APERTURAS`
  (`lib/planta-dibujo.ts`), y de 1 a 6 hojas. Al revés que la mano y el
  antepecho, **son parte del tipo**: una V1 es "corrediza de 2 hojas de 1,20 ×
  1,10", que es lo que se le pide al fabricante, así que cambiarlo en una lo
  cambia en todas las V1 (`cambiarTipo`). La regla para decidir de qué lado
  cae un dato nuevo: **lo que define la carpintería es del tipo; lo que define
  dónde o cómo se coloca es de cada una.** En la planilla van en la segunda
  línea del renglón ("Corrediza · 2 hojas · antepecho 0,90 m"); un paño fijo
  cuenta paños, no hojas. Una ventana guardada sin estos datos dice "apertura
  sin cargar". Las puertas todavía no llevan sistema de apertura (corrediza,
  plegadiza, doble hoja).
- **Un PDF se convierte a imagen en el navegador** antes de subir
  (`NuevaPlantaForm`, pdf.js): lo que va a Drive (carpeta `plantas`) es siempre
  un JPG, de 4.000 px de lado mayor. El editor calca sobre una imagen y el
  servidor no necesita leer PDF. El formulario muestra la página elegida antes
  de subir. `pdfjs-dist` se importa recién al elegir un archivo, y es el build
  **`legacy`**: el común usa JavaScript que los navegadores de hace un año no
  tienen.
- **El editor** (`components/EditorPlanta.tsx`) es SVG puro. Herramientas:
  Seleccionar, Mover, Escala, Muro, Ambiente. La rueda acerca en cualquiera.
  Los muros se trazan **por su eje**, encadenados, y se dibujan con su espesor
  real. Todo punto nuevo se corrige (`ajustar`): se pega a un vértice cercano,
  y trazando a escuadra se alinea con el anterior y se frena a la altura de
  otra esquina o donde cruza un muro (el encuentro en T). Arrastrar un extremo
  mueve todos los muros que comparten esa esquina. Un solo **Guardar** manda
  datos, escala y dibujo juntos (`guardarPlanta`); hay Deshacer (Ctrl+Z).
- **La línea de referencia del muro** (`muros[].referencia`: exterior, centro
  o interior; 22/11/2026). Los dos puntos que se marcan pueden ser el eje del
  muro o una de sus caras, como en ArchiCAD. Hace falta porque un plano dibuja
  el muro con dos líneas —las caras— y el eje no está en ningún lado: calcando
  una cara se pisa una línea que existe. Con una cara el cuerpo crece entero
  hacia el otro lado; los nombres valen recorriendo el contorno en sentido
  horario (cara interior → el cuerpo queda afuera), y por eso el editor
  muestra el cuerpo antes de soltar el punto. **El largo se mide siempre sobre
  la línea marcada**, no sobre el eje. `cuerpoDeMuro` (`lib/planta-trazo.ts`)
  dice por dónde va el cuerpo y lo estira en cada esquina lo justo para tapar
  el espesor del muro vecino —sin eso dos muros por su cara dejan la esquina
  hueca—; en una esquina entrante no estira, y una punta suelta termina donde
  se marcó. **Las aberturas van sobre el eje del cuerpo**, no sobre la línea
  marcada (`murosPorSuCuerpo` en el editor). Un muro guardado sin referencia
  abre por su eje.
- **El tipo de muro** (`muros[].tarea`; null = sin tipo). De qué está hecho
  cada muro: una tarea del catálogo del cómputo —ladrillo hueco del 8, del 12
  portante, ladrillo común, un tabique de placa—. Con eso el dibujo da la
  mampostería por tipo sin medir nada aparte (`medirCaras().muros`). Se mide
  **por muro y no por cara**: el largo de la línea marcada por su altura,
  menos sus puertas y ventanas, una sola vez. **Van los m² y los m³**, y la
  unidad de la tarea dice cuál es la suya: el catálogo cotiza los ladrillos
  huecos por superficie y los comunes por volumen (superficie × espesor). Por
  eso los tipos de muro son las tareas de m² **y** de m³ (`getTiposDeMuro`),
  no sólo las de m² como las capas; el desplegable pone primero Mamposterías
  y Estructuras. Se elige al trazar —queda puesto para los muros que siguen,
  como el espesor—, en la ficha, y con **Copiar**, que sobre el cuerpo de un
  muro toma su tipo. La ficha ofrece además el atajo de todos los días:
  ponérselo a los otros muros **del mismo espesor que no tienen tipo**
  —nunca pisa uno elegido a mano—. Medidas dice cuántos m² de muro siguen sin
  tipo.
- **La estructura de hormigón** (`dibujo.estructura`: columnas, vigas y losas;
  cuentas en `lib/planta-estructura.ts`). Va **sobre el mismo plano**, en su
  propio modo: el editor tiene Arquitectura | Estructura, con la misma imagen
  y la misma escala, y lo que cambia es qué herramientas hay y qué se deja
  tocar; lo del otro modo se ve atenuado, porque la estructura se dibuja
  mirando los muros (y los muros se pegan a las columnas). Sin escala no hay
  modo Estructura: una sección en metros no tiene tamaño en el plano. No
  necesitó migración: es otra clave del jsonb y `leerDibujo` la tolera.
  **Cada planta dibuja la estructura de arriba**: las columnas que la
  atraviesan y las vigas y la losa que la cubren ("sobre planta baja").
  **Los niveles se miden desde el piso terminado de la planta, que es ±0,00**.
  **La estructura no está al nivel del piso terminado, y se la refiere al
  piso terminado que sostiene** (pedido del usuario): la losa de arriba
  sostiene el piso siguiente, que está a `pisos.altura` —NPT a NPT— del de la
  planta, y su cara de arriba queda `estructura.bajoNpt` más abajo: lo que
  ocupan el contrapiso, la carpeta y el piso. Se carga en la solapa Planta,
  en modo Estructura, que muestra lo que resulta (NPT que sostiene, cara de
  arriba, fondo de losa, arranque de columnas). Una losa rebajada —un baño,
  un balcón— lleva el suyo (`losa.bajoNpt`). **En pantalla se carga como un
  nivel, con su signo: −0,05** (`CampoBajoNpt`). Guardado va en positivo
  —cuánto más abajo—, pero el campo que pedía "0,05" rechazaba el "−0,05" sin
  avisar, que es como lo escribe cualquiera, y el usuario lo vio como "no me
  lo toma". Sin signo vale lo mismo. Las columnas arrancan en la losa
  de abajo, lo mismo por debajo del ±0,00, y llegan al fondo de la losa que
  las cubre. Sin `bajoNpt`, o si la planta no es de ningún piso, no hay de
  dónde colgarla: la losa va con su fondo a la altura de piso a techo de la
  planta, como antes (`nivelesDeLosa`). Si el fondo de losa que sale no es la
  altura de piso a techo de la planta, se avisa en rojo. Caso de control: NPT
  a NPT 2,80, `bajoNpt` 0,08, losa de 12 → losa de +2,60 a +2,72, columna de
  −0,08 a +2,60.
  **La columna se define como en ArchiCAD** (el usuario mandó la captura): no
  se le escribe la altura sino **cuánto se separa del piso terminado de
  arriba** (`arriba`, casi siempre negativo) **y del de la planta** (`desde`),
  y la altura es lo que resulta, sólo para leer (`AlturaDeColumna`). Vacíos,
  los dos campos dicen lo que le toca sola. Así un alto escrito a mano no
  queda viejo cuando se cambia el nivel de un piso.
  Cada pieza se dibuja como su par de arquitectura. La **columna** se pone con
  un toque, como una abertura: ancho (en horizontal), profundidad (en
  vertical) y **de dónde se agarra** —el centro o una de sus cuatro esquinas
  (`ancla`)—, que es el punto que se pega a la esquina del muro o al filo de
  la medianera y el que queda quieto si después se le cambia la sección;
  cambiarle el ancla ya puesta no la mueve (`puntoDeAncla`). La
  **viga** se traza como un muro, con su línea de referencia, y la **losa** se
  contornea como un ambiente (los mismos agarres: se arrastra un punto, se
  corre un lado, doble clic suma o saca un punto).
  **El nombre se puede escribir antes de poner la pieza** (campo Nombre de la
  herramienta; vacío es "el que sigue", que se lee en el campo como
  sugerencia). Lo escrito vale para esa pieza y después el campo se vacía: la
  que viene **sigue la serie de la última** (`nombreQueSigue`) —después de
  CM01 va CM02, después de P1 va P2, con las mismas cifras—. Las columnas y
  las vigas llevan dos series, una por material: C y CM, V y VM. También se
  corrige en la ficha.
  **La columna gira** (`giro`, en grados, horario como se ve en el plano)
  **alrededor de su ancla**, que no se mueve: tomada de una esquina se acomoda
  a un muro en diagonal sin soltarse de ella. La ficha tiene el ángulo y el
  atajo de un cuarto de vuelta.
  **Las columnas y las vigas son de hormigón o metálicas** (`material`). La
  metálica lleva además su `perfil` —texto libre: "IPN 200", "tubo
  100×100×4"; no hay catálogo de perfiles ni se calculan kilos—, se dibuja
  hueca (la columna con sus dos diagonales, la viga con su eje), **no suma
  hormigón ni se queda con el nudo** de nadie (su sección es el rectángulo
  que la envuelve, no lo que ocupa), y en Medidas va aparte, **por perfil y
  en metros**, que es como se pide. **La viga metálica va debajo de la losa**
  —la sostiene, no se cuela con ella—: su cara de arriba es el fondo de la
  losa, no su cara de arriba como en la de hormigón. Caso de control: IPN de
  20 de alto bajo losa con fondo en +2,60 → de +2,40 a +2,60.
  **El alto de la viga incluye la losa** (decidido con el usuario): una 12×45
  bajo una losa de 12 asoma 33. Su cara de arriba va al ras de arriba de la
  losa que tiene encima; sin losa, al fondo de losa de la planta; `viga.nivel`
  la pone a mano (una invertida).
  **El hormigón se mide descontando los cruces** (decidido con el usuario), y
  quién se queda con el nudo está fijo: **columna, después losa, después
  viga**; entre dos vigas, la que se dibujó primero. Es la regla de un cómputo
  métrico: la columna va de corrido, la losa entera, y la viga por lo que
  asoma debajo de la losa y entre caras de columnas. Cada pieza es un prisma
  (huella en planta + tramo de altura) y `medirEstructura` le saca a cada una
  lo que le pisan las de más prioridad, cortando su altura en tramos. Caso de
  control: paño de 4,00 × 3,00 a ejes, cuatro columnas de 20×20, cuatro vigas
  de 12×45 y losa de 12 hasta el filo de las columnas, planta de 2,60 →
  columnas 0,416, vigas 0,523, losa 1,613, total 2,552 m³.
  El listado de plantas muestra el hormigón de cada una.
- **Los pisos de la obra y su nivel** (tabla `pisos`, migración
  `20261122180000`; cuentas en `lib/pisos.ts`; diálogo
  `components/DefinicionDePisos.tsx`). Una planta dice cómo es un piso, no
  **dónde está**: para apilar las plantas en 3D hace falta el nivel de piso
  terminado de cada piso. El usuario pidió la **Definición de pisos de
  ArchiCAD**, y es eso: una tabla **de la obra entera** —N.º, nombre, cota de
  nivel, altura del piso— con Insertar encima, Insertar abajo y Borrar, más
  una columna que ArchiCAD no tiene: **qué planta dibujada es la de cada
  piso**. Se abre desde el botón "NPT …" de la barra del editor, al lado de
  Arquitectura | Estructura, y desde "Definir pisos" en el listado.
  El 0 es la planta baja; hacia arriba 1, 2, 3; los subsuelos, negativos.
  **Las cotas van encadenadas**: la de un piso es la del de abajo más su
  altura. Cambiar una altura sube o baja a todos los de arriba; escribir una
  cota le cambia la altura al piso de abajo (o la propia, en un subsuelo); la
  de la planta baja es el origen y mueve el edificio entero. Una cota que
  dejaría un piso sin altura no se toma: no se pueden encimar dos pisos.
  Mientras se edita, la definición es la lista de abajo hacia arriba más cuál
  es la planta baja y su nivel (`Definicion`): el número y la cota salen de
  ahí, y por eso insertar en el medio no obliga a renumerar a mano. Se guarda
  entera (`guardarPisos`: escribe por número y recién después borra los que
  sobran).
  **`pisos.altura` es de nivel de piso terminado a nivel de piso terminado
  (NPT a NPT); `plantas.altura`, de piso a techo.** No son la misma: entre
  las dos están la losa y el paquete de piso de arriba. El usuario lo remarcó
  y la pantalla lo dice: la columna se llama "Altura NPT a NPT", y la solapa
  Planta muestra las dos y **lo que queda entre ellas para losa y piso**
  (2,80 − 2,65 = 0,15), con un aviso en rojo si la de piso a techo no entra.
  **Varios pisos con la misma planta son una planta tipo**, y de ahí sale
  ahora cuántos pisos la repiten: al guardar los pisos se actualiza
  `plantas.repeticiones`, y en el editor "Pisos iguales" queda bloqueado
  mostrando esa cuenta. Una planta sin ningún piso asignado conserva lo que
  se le cargó a mano, y su botón dice "NPT sin definir" en naranja.
  Un piso insertado copia la altura **y la planta** del que se tomó de
  referencia (casi siempre se suma otro piso de la misma planta tipo).
  Antes de esto se había empezado a guardar los niveles dentro del dibujo de
  cada planta; se descartó: los pisos son de la obra, no de una planta.
- **La punta de un muro o de una viga se estira derecha** (`estirar` en el
  editor; el usuario veía que al alargar un muro "se movía entero"). Antes la
  punta seguía al puntero en cualquier dirección: arrastrada a pulso quedaba
  unos centímetros al costado y el muro cambiaba de dirección. Ahora, mientras
  el puntero esté a menos de `ESTIRAR` (24 px de pantalla) de **la línea que
  tenía el tramo al agarrarlo**, la punta va por esa línea, y se frena justo
  donde cruza a otro muro o a una de sus caras (el encuentro en T). Más lejos
  queda libre, que es como se lo gira a propósito. Con "Mover también los
  muros unidos" y más de un muro en la punta no hay línea que seguir.
  De paso se corrigió por qué se torcía aun con las guías: **los rincones**
  (donde las caras de dos muros se cortan) se guardaban entre las esquinas de
  los dos, así que al mover uno su rincón seguía atrayendo desde la lista del
  vecino, y la punta se alineaba con el rincón de su propia otra punta —medio
  espesor al costado—. Ahora van aparte, con los dos muros que los forman
  (`rincones` en el memo de `bordes`), y no atraen si uno de los dos se mueve.
- **Las aberturas no se corren cuando se estira su muro**
  (`aberturasEnSuLugar`, en `planta-trazo.ts`; era lo que el usuario veía
  como "el muro se mueve entero"). Una abertura guarda en qué **fracción** del
  largo de su muro está (`t`): eso la lleva con el muro cuando se lo mueve,
  pero al estirarlo la corría —la puerta al 30 % de un muro de 3 m, a 90 cm
  de la esquina, quedaba a 1,20 si el muro pasaba a 4—. Ahora, al arrastrar
  una punta, a cada abertura de los muros que cambian se le rehace la
  fracción para que su centro quede **donde estaba en el plano**; si el muro
  giró, en el punto más cercano de su nueva línea. Si el muro se acorta hasta
  pisarla, la abertura queda adentro, contra la punta, y nunca asoma. Se
  ubican contra el dibujo de **cuando empezó el arrastre** (`alAgarrar`), no
  contra el paso anterior: la que la punta empujó vuelve a su lugar si el
  muro se alarga otra vez en el mismo arrastre. El modelo no cambió: sigue
  guardando la fracción. Caso de control: muro de 3,00 con puerta a 0,90 de
  la punta, estirado a 4,00 → sigue a 0,90 (t pasa de 0,30 a 0,225).
- **La pantalla del editor es una mesa de trabajo**, no una página
  (reordenada el 22/11/2026 a pedido del usuario: antes los botones se
  partían en dos renglones, el panel se cortaba y había que correr la página).
  Ocupa la ventana entera y **mide justo su alto**: `AppShell` tiene para eso
  `pantallaCompleta` (sin el ancho máximo y con 16 px de margen), y la página
  de la planta no lleva `ObraHeader` —el "← Plantas" y el nombre van en la
  barra del editor—. Tres zonas: **arriba**, lo de la planta entera (volver,
  Arquitectura | Estructura, nombre, deshacer, encuadrar, guardar); **a la
  izquierda**, las herramientas del modo en una tira de íconos
  (`IconoHerramienta`, del mismo juego que `IconoObra`; el nombre sale al
  apoyar el puntero); **a la derecha**, el panel, de ancho fijo, en tres
  solapas: **Propiedades** (lo elegido o las opciones de la herramienta; se
  abre sola al tocar algo o elegir una herramienta con opciones), **Medidas**
  (cada apartado plegado con su total en la cabeza, `Grupo`: la solapa es una
  lista corta y el detalle se abre donde hace falta) y **Planta** (nombre,
  altura, pisos iguales, eliminar). Las solapas que no se miran siguen
  montadas (`display: none`) para no perder lo que se estaba escribiendo. Lo
  único que puede tener barra propia es el contenido del panel. La pista de la
  herramienta y las casillas "A escuadra" y "Guías" flotan sobre el plano.
  **El corte del panel era un bug de grilla**: un `display: grid` sin columnas
  declaradas estira su columna hasta el renglón más largo que no parte
  —"Ladrillos cerámicos huecos 12x18x33cm"— y empujaba la página; por eso
  `bloque` declara `minmax(0, 1fr)` y los nombres de los renglones bajan de
  línea en vez de cortarse.
- **Guías dinámicas** (`ajustar` devuelve `guias`). Al marcar o mover un
  punto, se alinea con cualquier esquina que tenga en la misma horizontal o
  vertical y dibuja la línea celeste contra la que se alineó; las dos a la vez
  dan el cruce exacto. Agarran desde más cerca que el imán de los vértices
  (0,6 de su alcance): alinearse con una esquina lejana es una ayuda, y si
  agarrara igual de lejos no dejaría poner un punto cerca de ninguna
  alineación. Se apagan con la casilla "Guías".
- **Todo se alinea con los bordes de los muros y de las aberturas**, no sólo
  con los puntos marcados. El contorno de un ambiente va por la **cara** del
  muro, que no es la línea con la que se lo trazó, así que el imán conoce los
  bordes de cada muro (`bordes` en el editor): las esquinas de su cuerpo
  (`esquinasDeCuerpo`), sus dos caras como líneas de apoyo (`carasDeCuerpo`),
  los **rincones** donde sus caras cortan a las de otro muro (`crucesDeCaras`:
  el de adentro de una L, los dos de una T —ninguno es un punto que haya
  marcado nadie—) y las cuatro esquinas de cada puerta y ventana sobre las dos
  caras. Sin escala no hay bordes: el espesor del trazo es de pantalla.
  **Lo que está dibujado le gana a lo que sólo está alineado**: `ajustar`
  busca primero un vértice, después una línea donde apoyarse o cruzar, y
  recién después una guía. Los bordes de un muro que se está moviendo no
  atraen a su propia punta —se perseguiría a sí mismo—. Todo esto se calcula
  con `useMemo`, cuando cambian los muros, las aberturas, la escala o el zoom,
  y no en cada movimiento del puntero.
- **El hormigón tiene prioridad sobre el muro** (pedido del usuario: "al muro
  de ladrillo se le descontaría el hormigón"). Donde hay una columna o una
  viga no se levanta ladrillo, y eso vale para las dos cosas que salen del
  dibujo:
  la **mampostería**, que ya no es largo por altura menos vanos sino eso
  menos lo que ocupa el hormigón (`mamposteriaDeMuro`; Medidas dice cuántos
  m² se descontaron); y el **3D**, donde el muro ya no pisa la estructura.
  Sale todo de una sola función, `panosDeMuro`: la elevación del muro —de
  punta a punta y del piso a su altura— menos sus **huecos**, que son los
  vanos de las aberturas y la **sombra** de cada pieza de hormigón
  (`sombraEnMuro`: el tramo del muro que ocupa y entre qué alturas). Se corta
  en una grilla, se tira lo tapado y lo que queda se vuelve a juntar: de ahí
  salen los m² y las cajas a dibujar. Una pieza cuenta cuando ocupa **al
  menos la mitad del espesor** del muro en ese tramo: una columna de 13 en un
  muro de 15 lo corta; una viga de 12 que pasa por uno de 30, no. Las
  metálicas no descuentan: el muro las rodea. **A las terminaciones no se les
  descuenta nada**: el revoque tapa la columna igual que al muro. Caso de
  control: muro de 4,00 × 2,60 de 15 con una puerta de 0,80 × 2,05, una
  columna de 20 en cada punta y una viga de 45 que lo corona → de 8,76 a
  6,10 m².
- **El edificio en 3D, en general** (`/obras/<slug>/plantas/3d`;
  `lib/planta-3d.ts`, `components/Edificio3D.tsx`; three.js, sumado para
  esto). Se entra desde "Ver en 3D" en el listado y desde el botón "3D" de la
  barra del editor. **Muestra lo guardado**, no lo que se está dibujando.
  Cada planta se vuelve **prismas** —una huella en metros y entre qué alturas
  está, desde su piso terminado— (`modeloDePlanta`): los muros partidos en
  paños, antepechos y dinteles alrededor de sus vanos, con el vidrio de las
  ventanas; el piso de cada ambiente con el espesor de sus capas, y su
  cielorraso si es suspendido; y la estructura con los mismos niveles con que
  se computa el hormigón (`medirEstructura`). Los prismas se arman **en el
  servidor** y al visor le llegan hechos: lo que se ve es lo que se computa.
  El visor repite el modelo de cada planta en cada piso que la tiene
  asignada, a su cota; se gira con el mouse, se prenden y apagan
  Arquitectura, Estructura y Cielorrasos (apagados de entrada: tapan), y se
  puede mirar un piso solo. Avisa cuántos pisos no aparecen por no tener
  planta, o por tener una sin escala.
  **Lo del mismo material se lee como una sola pieza** (pedido del usuario:
  "no dibujar líneas por todos lados"). Un muro con una puerta son varias
  cajas, y dos muros se pisan en la esquina: el borde de cada caja dejaba una
  línea en cada junta. Las aristas ya no las saca el visor de cada caja sino
  el servidor del **conjunto** (`aristasDe`): se mira alrededor de cada tramo
  de arista dónde hay sólido, y se dibuja sólo si es un quiebre de verdad
  —una esquina, un rincón, el filo de un vano—; si alrededor está todo lleno,
  o justo la mitad de corrido (una cara lisa que sigue de largo), es una
  junta y no va. Cada arista se parte antes donde otro prisma la cruza,
  porque la jamba de una puerta es filo hasta el dintel y junta de ahí para
  arriba, y se suman los rincones, que no son esquina de ninguna caja. Los
  conjuntos: los muros por su tipo —entre dos materiales distintos la línea
  queda, y dice algo—, y las columnas, las vigas y las losas cada una con las
  suyas.
  **Las puertas se ven**: la hoja, cerrada, en el vano.
  **Cada cosa se toca y dice qué es** (`Modelo.objetos`): un clic que no fue
  un arrastre la elige, queda resaltada y el panel de la derecha muestra su
  ficha —de un muro, su tipo, espesor, largo, altura y m² sin vanos; de una
  abertura, su nombre y medidas; de un ambiente, su superficie y sus capas;
  de una pieza de estructura, su material, sección, niveles y hormigón—, en
  qué piso está y un enlace a su planta. Las fichas se arman en el servidor,
  con los nombres de las tareas del catálogo. Donde una columna coincide con
  la cara de un muro, el clic elige la columna.
  **Girar | Mover** dice qué hace arrastrar con el botón izquierdo; el
  derecho mueve siempre.
  **Se puede corregir mirando el edificio**: la ficha de lo elegido trae sus
  medidas editables (`Ficha.campos`) —la altura y el espesor de un muro; el
  ancho, el alto y el antepecho de una abertura; la altura del cielorraso; las
  separaciones y la sección de una columna; la sección y el nivel de una viga;
  el espesor de una losa—. Se guarda al salir del campo (`editarEnPlanta`), y
  el modelo se rehace en el servidor sin mover la cámara. Qué se puede tocar
  lo decide una lista cerrada (`lib/planta-edicion.ts`): lo que no figura se
  rechaza. El ancho y el alto de una abertura cambian en todas las de su
  tipo, como en el editor. **Va contra lo guardado**: si la misma planta está
  abierta en el editor con cambios sin guardar, guardarla ahí pisa esto.
  Es a propósito un modelo general —el usuario lo pidió así, "porque faltan
  ajustar bastantes cosas"—: no dibuja las carpinterías en detalle. **Lo que
  le falta y se sabe**: las terminaciones no se ven, y no hay techo ni
  terreno. (El punto de referencia común entre planos distintos se resolvió
  el 01/12/2026: ver "Escala heredada y punto guía".)
  Donde una columna coincide con un muro, la arquitectura se dibuja un pelo
  más atrás (`polygonOffset`) para que no salga rayado.
- **Medir y niveles en el 3D** (01/12/2026, pedido del usuario).
  - **Medir**: botón abajo a la izquierda del modelo. Prendido, cada toque
    marca un punto (`medidor`, que gana sobre el bote de pintura y sobre
    elegir); el punto se pega al vértice del triángulo tocado si está a menos
    de 15 cm (`IMAN_DE_LA_REGLA`), que es una esquina de muro, losa o vano. Con
    dos puntos dibuja la recta y sus catetos punteados, por encima de todo
    (`depthTest` apagado), y al lado dice la distancia, cuánto es en planta y
    cuánto en altura. Un tercer toque empieza otra medida. No se guarda.
    (Rehecha el 29/12/2026: ver "Medir en el 3D: imán a esquinas y bordes".)
  - **Niveles de piso (NPT)**: interruptor al pie de las capas (en Ver y en
    Pintar). Un plano translúcido azul por piso, a su cota, un poco más
    grande que el edificio, con un rótulo "1.º piso · NPT +3,00" de tamaño
    fijo en pantalla en la esquina de adelante. No es una capa de la planta
    (`useCapasDeVista`): es del 3D y no se recuerda al recargar. Los planos no
    se tocan ni los mide la regla.
- **Las capas de piso y de cielorraso, dichas** (el usuario: "no están muy
  claras"). En la ficha del ambiente cada una va en su caja y dice **en qué
  orden van sus capas**: el piso, de la losa hacia arriba —la última es la
  que se pisa—; el cielorraso, hacia abajo —la última es la que se ve—; las
  paredes, del muro hacia afuera. El orden se corrige con "↑" en cada capa.
  Al pie va **cuánto suman** los espesores: el paquete de piso, que es lo que
  separa la losa del piso terminado, y si la estructura dice otra cosa
  (`estructura.bajoNpt`) se avisa. El cielorraso sin altura es aplicado,
  contra la losa; con altura, suspendido.
- **Cada capa lleva su espesor** (`Capa.espesor`, en metros; null = sin
  cargar; pedido del usuario: "no es lo mismo un revoque de 1 cm que uno de
  2"). La superficie alcanza para la mano de obra, pero **el material sale
  del volumen**, que es superficie por espesor. Se carga en centímetros
  debajo de cada capa, en paredes, pisos y cielorrasos, y Medidas muestra
  debajo de los m² de cada tarea su espesor y sus m³. Si la misma tarea va
  con espesores distintos, el volumen suma cada uno con el suyo y en vez del
  espesor dice que son varios; una capa sin espesor mide sus m² igual y no da
  m³. **Las capas de piso y de cielorraso pasaron a ser `Capa`** como las de
  pared —antes eran sólo el id de la tarea— justamente por el espesor: un
  contrapiso de 8 y una carpeta de 2; ahí `hasta` no dice nada. Lo guardado
  como ids sueltos se lee igual, sin espesor. Caso de control: el baño de
  2,00 × 1,50 con revoque de 2 cm → 16,56 m², 0,331 m³; contrapiso de 8 cm →
  3 m², 0,24 m³.
- **Escala heredada y punto guía** (01/12/2026, pedido del usuario: el plano
  de otro piso tiene que llegar en la misma escala, y las plantas tienen que
  quedar alineadas en vertical en el 3D).
  - **Escala heredada** (`escalaHeredada`, `lib/planta-dibujo.ts`). Un PDF se
    dibuja con su lado mayor a 4.000 px, así que dos planos a 1:100 en hojas
    distintas (A1 y A3) no tienen los mismos metros por píxel. Lo que no
    cambia es cuánto mide un punto de la hoja: cada planta guarda los píxeles
    por punto (`plantas.imagen_px_por_punto`, null si es imagen o de antes) y
    la regla se estira en esa proporción. Sin la densidad de alguna, sólo se
    pasa entre imágenes del mismo tamaño. `crearPlanta` le pone a la nueva la
    escala de la primera planta de la obra que se la pueda pasar; en el editor,
    la herramienta Escala ofrece "Usar la de <planta>" o dice "Es la misma que
    la de…". **Supone la misma escala de dibujo** en los dos planos.
  - **Punto guía** (`Dibujo.guia`, en el jsonb del dibujo; herramienta "Punto
    guía" en Arquitectura y Estructura, con el imán a esquinas). El mismo
    lugar del edificio marcado en cada planta: esquina de medianera, eje de
    una columna que sube. Se ve siempre como una mira verde. El 3D
    (`modeloDePlanta(..., porGuia)`) corre cada planta para que su guía quede
    en 0,0 **sólo si lo tienen todas** las plantas con piso y escala; si falta
    en alguna, todas por la esquina de su huella como antes, y la cabecera
    del 3D dice en cuáles falta. Probado: la cuenta de la escala con números
    (A1 → A3 da la relación 2384/1191), marcar y quitar el punto en la planta
    tipo de Andonaegui, y que el 3D cargue igual. **Sin probar con dos plantas
    reales**: Andonaegui tiene una sola.
  - **Calcar contra otra planta** (pedido del usuario: el punto guía marcado
    en una planta tiene que "repetirse" en las demás). Como cada lámina tiene
    otro encuadre, no se copia: con la herramienta Punto guía, "Calcar contra
    <planta>" superpone **su plano** (la imagen, teñida de magenta) y lo que
    tiene dibujado, a la escala de ésta y con su guía sobre el de ésta. Su
    guía se ve como una **mira magenta** ("Punto guía de <planta>"): agarrada
    de ahí (18 px de pantalla, `RADIO_DE_LA_MIRA`) va pegada al puntero con el
    imán a las esquinas y bordes de este plano —pedido del usuario: llevarla
    desde el punto guía hasta el lugar que se quiere alinear—. Agarrado de
    cualquier otro lado, el calco se corre entero, para el ajuste fino; un
    clic sin arrastrar pone ahí su guía. Eso deja el punto guía de esta planta
    en el mismo lugar del edificio. Pide las dos escalas y que la otra tenga guía.
    **Giro**: una lámina puede tener el lote acostado —en Andonaegui la PB
    está parada y la tipo acostada—. **Se gira el plano, no el calco**
    (pedido del usuario: que se dibuje derecho, como el edificio): "↺ / ↻
    Girar 90°" giran el PDF de esta planta **con todo lo dibujado encima** y
    se guarda en el momento (`girarElPlano(grados, giroQueQueda)` → acción
    `girarPlano`). Hay **dos usos, con dos cuentas** (`controlesDeGiro`):
    - **Solapa Planta, "Orientación del plano"**, en cualquier planta: para
      dibujar en la orientación cómoda —un PDF subido de costado, o la PB
      para que quede como la tipo—. **No pierde la alineación**: gira el plano
      `paso` y deja `giro − paso`, así cada punto queda en el mismo lugar del
      edificio. Puede quedar con giro ≠ 0, y el 3D la gira igual.
    - **Al calcar**: gira el plano contra el calco, que queda quieto, para
      alinearlo: gira `giro + paso` y deja 0 (la planta gira `paso` en el
      edificio). Ahí también está "Enderezar".
    Probado con números: la solapa deja todo en el mismo lugar del edificio y
    el calco lo gira exactamente `paso`, en los dos sentidos. El navegador
    gira la imagen en un canvas y `planoGirado` (`lib/planta-dibujo.ts`) lleva
    cada punto a la imagen girada: muros, ambientes (contorno, cielorraso,
    anillo de la buña), columnas (punto y su giro), vigas, losas, cajones,
    banquinas, el punto guía y la escala; aberturas y capas van con su muro.
    La acción sube la imagen nueva, escribe la planta y recién entonces borra
    la vieja de Drive; la página se recarga. Probado con números (90/180/270,
    escala y áreas iguales, 4×90 vuelve); **el giro real contra Drive no se
    probó**, porque escribe en producción.
    `Dibujo.giro` (0/90/180/270) queda para lo de antes: un giro guardado de
    cuando se giraba el calco. Con él, "Enderezar el plano (N°)" gira el PDF
    exactamente eso y lo deja en 0, sin perder la alineación; ↺/↻ lo suman.
    El 3D (`modeloDePlanta` con `porGuia`) sigue girando por la guía una
    planta con giro ≠ 0 (`girar`), así lo viejo se ve bien igual.
  - **"Altura libre"** (decidido con el usuario el 01/12/2026): así se llama
    `plantas.altura` en pantalla —formulario de planta nueva, columna del
    listado, solapa Planta del editor—: **del piso terminado al fondo de la
    losa de arriba**, lo que mide las paredes. Antes decía "Altura" o "piso a
    techo" y se confundía con la de NPT a NPT, que es de cada piso y va en
    Definir pisos. La planta nueva arranca con la altura libre de la primera
    planta de la obra. (Se probó pedir NPT a NPT y restar losa y piso; el
    usuario prefirió pedir la altura libre directa.)
  - **El punto guía atrae al dibujar** (pedido del usuario: "los muros o
    tabiques deberían detectar el punto guía para arrancar a dibujar"). Está
    en `verticesMenos`, así que todo lo que se marca o se mueve se pega a él.
- **Líneas auxiliares** (01/12/2026, pedido del usuario: "líneas guía de
  dibujo que se puedan mover, tipo referencia de AutoCAD"). `Dibujo.auxiliares`
  (`{ id, horizontal, en }`, en el jsonb del dibujo, sin migración): rectas
  horizontales o verticales que cruzan todo el plano. **Se sacan de las
  manijas** del medio de cada borde del lienzo (arriba/abajo, horizontal;
  costados, vertical) arrastrando hacia el plano. Al soltar se pegan a la
  esquina que tengan cerca (el punto guía, la punta de un muro) o a la cara
  paralela cercana (`ajustarAuxiliar`). Con Seleccionar se agarran para
  correrlas (el agarre va debajo de todo, así lo dibujado se sigue tocando);
  **se borran** llevándolas afuera del plano, con doble clic, o todas con
  "Borrar auxiliares · N" arriba a la derecha. Se guardan con Guardar y entran
  al deshacer. Al dibujar son **líneas de apoyo** (`lineasDeApoyo`) y **sus
  cruces** entre sí y con lo dibujado son esquinas (`crucesDeAuxiliares`). Al
  girar el plano, `planoGirado` las gira (la horizontal pasa a vertical).
  Probado en la PB de Andonaegui: sacar una vertical hasta el punto guía (queda
  exacta en su x), una horizontal, el muro que arranca en el punto guía y en
  el cruce de las dos, y borrarla sacándola del plano. Sin guardar.
- **Las caras de los muros y sus capas** (22/11/2026). Es la terminación de
  las paredes, y la unidad es **la cara**: el tramo de un lado de un muro que
  queda a la vista. `carasVisibles` (`lib/planta-trazo.ts`) desglosa cada muro
  en sus dos lados y corta cada uno donde otro muro llega contra él —el
  encuentro en T, la esquina—; lo tapado no lleva nada. "Tapado" se decide
  mirando **apenas por delante** de la cara: si ahí hay cuerpo de otro muro no
  se ve. Mirar delante y no sobre la cara es lo que separa la esquina de
  afuera —el otro muro está detrás y la cara sigue a la vista— de un muro que
  llega de frente. Cada cara sabe a qué ambiente da (una sonda a 3, 10 y 25 cm
  de la cara: varias, porque un contorno a pulso puede no llegar hasta ella).
  - **Una puerta o una ventana parte la cara en partes, no en caras**
    (`ParteDeCara`, en `medirCaras`). A los costados queda el **paño**, de piso
    a techo; en el ancho del vano, lo que hay de pared arriba —el **dintel**—
    y, en una ventana, abajo —el **antepecho**—. Las tres son pared y llevan
    la terminación de su cara: se separan porque miden distinto y porque es la
    cuenta que hay que poder revisar ("1,20 m de paño × 2,60 · dintel de P1
    0,80 × 0,55"). La superficie de la cara es la suma de sus partes. En el
    plano la línea de la cara va donde hay pared a la altura del piso: entera
    en los paños, fina bajo una ventana y **cortada en una puerta**. Al
    principio la cara era un solo tramo con el vano descontado; daba el mismo
    número, pero el usuario no veía dónde estaba el dintel y tenía razón en
    desconfiar.
  - **Cada capa sube hasta donde sube** (`Capa.hasta`). No todas llegan a la
    misma altura: con un cielorraso suspendido a 2,40 el porcelanato llega al
    cielorraso, el revoque de abajo lo pasa unos centímetros y la pintura de
    un muro sin cielorraso va hasta la losa. Por eso la altura es de la capa
    y no de la pared: `"techo"` (toda la altura del muro), `"cielorraso"` (el
    del ambiente al que da la cara; si no tiene, la losa) o un número de
    metros desde el piso. La capa mide, de cada paño, antepecho y dintel, lo
    que queda por debajo de su altura: de un dintel que arranca a 2,05, un
    porcelanato hasta 2,40 cuenta 35 cm. Una capa guardada cuando era sólo el
    id de su tarea se lee como "hasta la losa", que es lo que medía. En
    pantalla las tres opciones se llaman **Losa · Cielorraso · Altura
    personalizada**, como las pidió el usuario: el valor guardado sigue
    siendo `"techo"`, pero "techo" en pantalla confundía —en un ambiente con
    cielorraso, el techo que se ve es el cielorraso—.
  - **El cielorraso y el piso son del ambiente** y se miden por su
    superficie: `ambiente.alturaCielorraso` (null = no hay suspendido, el
    techo es la losa), `ambiente.cielorraso` y `ambiente.piso`, los dos por
    capas —contrapiso, carpeta, porcelanato— con las mismas tareas del
    catálogo. No llevan altura: son la tarea sola. Cada desplegable de capas
    ofrece primero los rubros que tocan (Cielorrasos; Contrapisos y Pisos;
    Revoques, Revestimientos y Pintura) y después el resto. Medidas los suma
    en tres bloques —pared, pisos, cielorrasos—, cada uno con lo que falta, y
    en el total del edificio junta por tarea: la misma en la pared y en el
    piso es una sola cantidad a cotizar.
  - **Los cantos también son caras** (`Cara.punta`: "a" o "b"; null en las
    caras largas). Es la punta del muro, de cara a cara: mide su espesor por
    su altura y lleva la terminación del ambiente al que da. Casi siempre
    está tapada y no cuenta; la que queda suelta —un tabique que termina en
    medio de un dormitorio— es pared a la vista. Para un canto **no alcanza
    con mirar delante**: en una esquina los dos muros se estiran hasta
    llenarla y la punta de uno queda sobre la cara de afuera del otro, con
    aire delante, y sería la misma superficie contada dos veces. Por eso
    también se mira apenas detrás: si la punta está metida en el cuerpo de
    otro muro, no es un canto. Su clave lleva la punta donde las otras
    llevan el lado (`muro|a|ambiente`). Las mochetas de un vano siguen sin
    contar.
  - **Copiar** (herramienta) es el pincel de formato: el primer clic toma la
    terminación de una cara o de un ambiente y los siguientes se la ponen a
    lo que se toque; Esc o "Tomar otra" la suelta. De una cara se llevan sus
    capas; de un ambiente, todo —paredes, piso, cielorraso y su altura—. Se
    cruzan con sentido: lo tomado de un ambiente, sobre una cara le pone sus
    paredes; lo tomado de una cara, sobre un ambiente le cambia las paredes y
    le deja el piso y el cielorraso. Con Copiar se ven y se tocan todas las
    caras, también las que no tienen nada, que son las que hay que pintar.
    Existe porque terminar una planta cara por cara eran los mismos tres
    desplegables veinte veces.
  - **De dónde sale cada altura.** El paño mide la altura de su muro; el
    antepecho, el de la ventana; el dintel, lo que queda: altura del muro
    menos antepecho menos alto de la abertura. La altura del muro es la de la
    planta, salvo que tenga la suya (`muros[].altura`, null = la de la planta):
    un murete, un antepecho de balcón, una pared que no llega arriba. Se
    carga en la ficha del muro, y borrarla lo devuelve a la de la planta.
  - **Las capas son tareas del catálogo del cómputo** (las de m²: azotado,
    revoque, porcelanato, látex), guardadas por su id y en orden, del muro
    hacia afuera. No hay una lista de terminaciones aparte: lo que se marca
    sobre una cara es lo que después se cotiza. Cada capa suma la superficie
    entera de su cara; repetida en la misma cara cuenta una vez.
  - **Por ambiente, con excepciones por cara** — lo que el usuario eligió al
    principio, con la cara como excepción que pidió después. `ambiente.capas`
    vale para todas las caras que dan a él; `dibujo.caras[clave]` es la de una
    cara que lleva las suyas, o que no da a ningún ambiente (el frente, una
    medianera). Una lista vacía es "esta cara no lleva nada", distinto de no
    tener entrada, que es heredar.
  - **La ficha del ambiente muestra las capas que sus muros ya tienen.** Las
    paredes se pueden terminar desde dos lados —el ambiente o cada muro— y
    quien las cargó muro por muro encontraba "Paredes" vacío con el baño
    entero revestido: parecía que no había nada. Ahora, debajo de las capas
    del ambiente, se listan las caras que dan a él y llevan las suyas, cada
    una como un botón que lleva a su muro con esa cara abierta. Y dos atajos
    para dejar la terminación en un solo lugar, que es donde la altura de
    cada capa se ajusta una vez: **Pasarlas al ambiente** —sólo si todas son
    iguales y el ambiente no tiene las suyas, porque de otro modo habría que
    elegir cuál pisa a cuál— y **Que lleven las del ambiente**.
  - **La clave de una cara dice qué cara es, no dónde está**:
    `muro|lado|ambiente`. Una posición no aguanta que el muro se mueva o se
    alargue; "la cara de este muro que da al baño" sí. Dos tramos del mismo
    lado que no dan a ningún ambiente comparten clave y terminación. Borrar
    un muro o un ambiente se lleva sus claves, y partir un muro las copia a
    la mitad nueva.
  - En el editor: con un muro elegido se listan sus caras (ambiente, largo,
    m², capas) y se tocan en la ficha o en el plano; con un ambiente elegido,
    "Paredes". Cada cara terminada se dibuja con una línea del color de su
    última capa —la que queda a la vista—, el mismo color en el plano, la
    ficha y las medidas. Medidas suma los m² por capa y dice cuántos m² de
    cara siguen **sin terminación**: sin eso, un baño terminado y el resto sin
    tocar se leería como la planta entera.
- **Los lados de un ambiente se corren enteros** (`moverLado`): con el
  ambiente seleccionado se agarra un lado y se mueve en paralelo; los dos
  vecinos conservan su dirección y se alargan o acortan hasta donde los corta,
  como al mover una pared de un cuarto. Se frena a la altura de otras
  esquinas, así queda en línea con la cara de un muro. **Escuadrar**
  (`escuadrar`) deja horizontal o vertical cada lado que esté a menos de 15°
  de serlo y respeta las diagonales hechas a propósito; el botón aparece sólo
  si cambiaría algo. Un muro también se escuadra, girando sobre su primer
  punto.
- **A un ambiente se le suman y se le sacan puntos**: doble clic sobre un lado
  agrega uno, doble clic sobre un punto lo saca (con tres ya no). El punto
  nuevo cae **sobre el lado** —agregarlo no cambia la forma— y a lo largo se
  acomoda con el imán y las guías, porque casi siempre va a la altura de algo.
  El doble clic se detecta a mano, por la hora de los dos toques: el primer
  toque ya agarra el lado para arrastrarlo, y con el puntero capturado el
  `dblclick` del navegador no llega a la línea.
- **Correr un tramo arma el saliente** (`moverLado`): si el vecino de un lado
  sigue en la misma línea —el lado es un tramo de una pared más larga—, esa
  punta se queda y aparece un punto nuevo, así el tramo sale o entra dejando
  un escalón a escuadra. Es como se hace un placard o un nicho a partir de un
  rectángulo: un punto con doble clic y arrastrar el tramo. "En la misma
  línea" es a menos de 8° (`CASI_PARALELO`): calcado a pulso nunca queda
  paralelo exacto, y tratarlo como un lado que cruza mandaba la esquina a
  decenas de metros.
- **La punta de un muro se mueve sola.** Al principio arrastrar una punta se
  llevaba todas las que coincidían con ella, para que las esquinas no se
  desarmaran. Resultó una trampa: dos muros que se tocaban una vez ya no se
  podían separar nunca, y acortar uno torcía al vecino. Ahora se mueve sólo la
  del muro elegido, y la casilla "Mover también los muros unidos a la punta"
  —que aparece si hay alguno— trae lo de antes para correr una esquina entera.
  De los dos errores posibles se eligió el que se ve: una esquina abierta
  salta a la vista y el imán la cierra; un vecino torcido pasa desapercibido.
- **Un muro se parte con doble clic** (`partirMuro`): es su "agregar un
  punto". Las dos mitades heredan todo y cada abertura queda en la mitad donde
  estaba, en el mismo lugar —se rehace su fracción—: partir no mueve nada. Para
  continuar un muro alcanza con la herramienta Muro, que arranca pegada a la
  punta del que ya está.
- **Los muros encimados se avisan, no se corrigen** (`solapesDeMuros`). Dos
  muros uno encima del otro —el mismo trazado dos veces, uno largo sobre uno
  corto— cuentan ese tramo dos veces. El dibujo no lo impide, pero el editor
  los pinta de rojo y dice cuántos metros están contados de más, en la ficha
  del muro, en Medidas y en el listado de plantas. No se descuenta solo porque
  cuál de los dos sobra lo sabe quien dibuja. Se comparan los **cuerpos**, no
  las líneas marcadas: uno trazado por su cara y otro por su eje pueden
  pisarse con las líneas separadas. No cuentan dos en esquina, dos punta con
  punta ni una pared doble con las caras apoyadas.
- **Agarrar no es arrastrar hasta mover 3 px** (`UMBRAL_DE_ARRASTRE`). Sin el
  umbral, seleccionar un lado con un clic lo corría un píxel y ensuciaba el
  dibujo, y un doble clic nunca llegaba a ser doble.
- **Los atajos de teclado se escuchan en la ventana**, no en el lienzo: con el
  foco en el lienzo dejaban de andar apenas se tocaba un botón del panel, y el
  Ctrl+Z de después de Escuadrar no deshacía. Escribiendo en un campo las
  teclas son del campo.
- La geometría de dibujar (`ajustar`, `cuerpoDeMuro`, `moverLado`,
  `escuadrar`) vive en `lib/planta-trazo.ts`, sin React, para poder probarla
  sola; `lib/planta-dibujo.ts` queda para el modelo y las medidas.
- **Medir** es la cinta métrica: dos clics y dice cuánto hay entre ellos (y,
  si es una diagonal, cuánto corre en horizontal y en vertical). **No entra al
  dibujo**: vive en un estado aparte del editor, no se guarda, no pasa por
  Deshacer y no enciende el Guardar. Usa el mismo imán y la misma escuadra que
  las herramientas que dibujan —por eso va con ellas en `dibujando`—, que es
  lo que la hace exacta de esquina a esquina. Va en violeta, distinto de todo
  lo que queda.
- El editor recibe la **dirección** de la imagen, no el id de Drive: la página
  arma `/archivos/<id>`, que es la ruta que verifica el permiso
  (`buscarArchivoVisible` conoce la tabla nueva).

#### Muros por capas: tipos de muro (23/11/2026)
Decidido con el usuario, con la referencia del "muro compuesto" de ArchiCAD:
un muro es de un **tipo** de la obra (tabla `tipos_de_muro`, migración
`20261123140000`), y el tipo es una pila de capas reales: el **núcleo** (la
mampostería, lo que el hormigón reemplaza) y a cada lado sus capas del núcleo
hacia afuera —revoques, aislación, porcelanato, látex—, cada una con su tarea,
su espesor y **entre qué alturas va** (`desde`/`hasta`): el porcelanato de
0 a 2,10 y el látex de 2,10 al techo ya no se superponen. Todo en el muro,
también las terminaciones (el usuario lo prefirió así; un tabique con
porcelanato de un lado y látex del otro es su propio tipo).
- **Los tipos son de la obra**, no de la planta: el mismo "Muro exterior 30"
  en planta baja y en la tipo. Cambiar un tipo se guarda solo (700 ms después
  de dejar de tocarlo) y `guardarTipoDeMuro` les actualiza el espesor y la
  tarea a los muros que lo usan **en todas las plantas**.
- El muro guarda `tipo` (id); su `espesor` es la suma de las capas y su
  `tarea` la del núcleo, sincronizados: así el dibujo, el 3D y todo lo que
  ya leía `espesor` siguen igual. El **volumen de la mampostería sale del
  espesor del núcleo**, no del total con revoques.
- **Exterior** es el lado de la "cara exterior" de la referencia (el −normal);
  el canto lleva las capas del interior.
- **Zócalo por tramo**: cada muro elige la tarea de zócalo de cada lado
  (tareas en ml). Se mide por el pie de la cara, sin las puertas, y pasa al
  cómputo en metros.
- Un muro **sin tipo** sigue como antes (mampostería + espesor, terminaciones
  del ambiente), y su panel muestra esos dos campos.
- **La línea de referencia es la del núcleo** (pedido del usuario): marcar
  "cara exterior" es marcar la cara exterior del ladrillo; las capas
  exteriores crecen hacia afuera y las interiores hacia adentro sin correrlo.
  El muro guarda `revestimiento` (lo que suman las capas de cada lado, al día
  con el tipo, `medidasDelMuro`/`conSusTipos`) y `rangoDelCuerpo` ubica el
  cuerpo con eso. `Cuerpo.nucleo` es el eje y espesor del ladrillo solo: el
  hormigón se busca ahí, no en el revoque.
- **Mochetas**: una columna de hormigón que sobresale de la cara del ladrillo
  más que el revestimiento de ese lado suma sus dos costados (profundidad × 2)
  a cada capa de esa cara, en su franja de altura (`columnasEnLaCara`). Si
  sobresale menos, el revoque la absorbe.
- **Hormigón visto** (casilla de la columna): no hace mochetas, y se le resta
  a cada capa de la cara el ancho de su frente.
- **El ambiente puede tener terminación propia de paredes** (Paredes: "Las
  del muro" | "Propias"), que reemplaza las capas del lado del muro en todas
  sus caras: el baño con su revoque impermeable, porcelanato 0–2,10 y látex
  arriba, sin un tipo de muro para cada combinación. Orden en una cara: las
  suyas (`dibujo.caras`) > las del ambiente > las del lado del tipo. Al
  pasar a "Propias" arranca con las del muro. Las capas del ambiente también
  tienen `desde`.
- **Una cara que da a dos ambientes se corta donde cambia el ambiente**
  (`carasVisibles`): antes iba entera al ambiente de su punto medio, y el
  medianero entre dormitorio y baño llevaba una sola terminación.
- **Se agarra de** (antes "Línea de referencia" en el muro elegido): cambiarla
  ya **no mueve el muro**, como el ancla de una columna: el cuerpo queda y se
  corre la línea con sus puntos (`conOtraReferencia`); los muros que llegan a
  una punta van al cruce con la nueva línea para no despegarse. Así se toma el
  muro de la cara que se quiere alinear.
- **Mover el muro entero**: el cuadrado del medio de su línea. Se pega por sus
  puntas o por el medio a caras, esquinas y líneas de otros muros —gana la que
  menos corrige—; con "puntas unidas" los vecinos lo acompañan y sus aberturas
  se quedan donde estaban; las del muro van con él.
- **Caras terminadas** (`REFERENCIAS_DE_MURO`): un muro se agarra también de
  la cara exterior o interior **terminada** —el borde del revoque—, además de
  las del ladrillo y su centro. Es la que se alinea con la de otro muro cuando
  tiene que coincidir lo que se ve. Las vigas siguen con sus tres.
- **Precisión al mover muros**: arrastrando una punta, una esquina de otro
  muro a menos del imán manda sobre el "estirar derecha" —antes la punta
  quedaba atada a su línea y no llegaba a una esquina unos milímetros afuera—.
  Y con un muro elegido, las **flechas** lo corren 1 cm (10 con Shift)
  (`correrMuro`).
- **Uniones en corte** (`franjasEnPlanta`): cada muro se dibuja como tres
  polígonos —capa exterior, núcleo, capa interior— recortados en cada punta
  que comparte con otro muro. En una L, la capa del lado de afuera llega a la
  cara terminada de afuera del otro, el núcleo a la cara de afuera del núcleo
  del otro y la capa de adentro a la cara de adentro del núcleo del otro: cada
  capa forma su propia L, como lo dibujó el usuario. En una T (el otro sigue en
  línea con un compañero), el núcleo entra hasta el núcleo del otro y las capas
  terminan en su cara. Las capas se pintan en un grupo y los núcleos en otro,
  con la transparencia en el grupo: donde se pisan no se oscurece. El 3D usa
  los mismos cortes.
- **Esquinas con capas**: en la planta se dibujan primero las capas de todos
  los muros y encima los ladrillos, así en una esquina el ladrillo de uno corta
  las capas del otro (el revoque exterior da la vuelta, el interior se
  interrumpe). Y una cara cuenta como tapada si otro muro está a menos de 5 mm
  delante (`carasVisibles`): un desfasaje de milímetros dejaba un pedazo de
  cara suelto adentro de la esquina, que se computaba.
- **Herramienta Esquina**: clic en un muro y en otro, y se unen en escuadra
  como el chaflán de distancia cero de AutoCAD (`unirEnEsquina`): cada uno se
  alarga o se recorta hasta el cruce de sus líneas y comparten la punta. Con
  eso el cuerpo de cada uno tapa el del otro, el revoque exterior da la vuelta
  y no quedan pedazos de cara sueltos adentro de la esquina. Paralelos: avisa.
- **Herramienta Cortar** (tijera): parte un muro en tramos —el medianero en
  dormitorio, baño y pleno— para que cada tramo tenga su tipo. Al pasar sobre
  un muro muestra en rojo punteado dónde se lo puede cortar: las caras de los
  muros que llegan a él, prolongadas (`cortesDeMuro`); el corte se engancha
  ahí y un clic parte. Usa el mismo partir que el doble clic (`partirEn`).
- **Planta en corte**: un muro con capas se dibuja con el núcleo con el color
  de siempre y una franja gris clara por cada lado con capas, con su espesor
  (`franjasDelMuro`).
- **3D**: cada muro se levanta desde sus franjas de la planta
  (`franjasEnPlanta`), ya cortadas en las uniones: en una esquina cada capa
  forma su L con la del otro muro, igual que en la planta. El núcleo se arma en
  paños sin los vanos ni el hormigón; cada capa, como una piel que sólo se
  corta en los vanos y pasa por delante de columnas y vigas (cada paño se
  recorta de la franja, así conserva el bisel de la punta). Mismo grupo que el
  muro: se ve como una pieza.
- Sin hacer todavía: mochetas de vigas que cuelgan bajo el muro y columnas
  sueltas (que no tocan ningún muro), que no llevan terminación.
- Propiedades del muro, simple: tipo (+ Nuevo), la pila (exterior arriba,
  núcleo al medio, interior abajo, en una grilla alineada; la altura de cada
  capa se despliega abajo), zócalos, altura y referencia. El editor de capas
  por cara queda sólo para muros sin tipo.

#### Capas dibujadas sobre las caras, como polilíneas (23/11/2026)

Idea del usuario: el muro se dibuja igual y cada capa de terminación se dibuja
**encima de la cara**, como una polilínea de AutoCAD, con su tarea, espesor y
alturas. Lo que se ve es lo que se computa.

- **Modelo** (`Dibujo.capas: CapaDibujada[]`, `lib/planta-dibujo.ts`): tarea,
  espesor (0 = pintura), desde y hasta (techo / cielorraso / número) y
  **tramos**: `{muroId, cara: 1|-1|"a"|"b", desde, hasta}` en fracciones de la
  línea marcada del muro, como una abertura. Así la capa sigue al muro si se
  lo mueve o se lo alarga; al partir un muro (`partirEn`) cada tramo se
  reparte entre las dos mitades. El orden de la lista es la pila.
- **Geometría** (`lib/planta-capas.ts`): `piezasDeCapas` cruza cada tramo con
  las caras a la vista (`carasVisibles`) —si después llega otro muro, ese
  pedazo se va solo—, recorta la altura a la del muro (o al cielorraso del
  ambiente al que da la cara) y **apila**: cada pieza arranca donde termina la
  más alta de las capas anteriores que pisa en esa cara, tramo y franja de
  altura (el porcelanato sobre el revoque; el látex de 2,10 para arriba también
  sobre el revoque, no sobre el porcelanato). Las esquinas de una misma capa
  van **a inglete** (`ingletes`): da la vuelta como una sola polilínea, sin
  hueco afuera ni encimado adentro.
- **Dos maneras de ponerla** (herramienta Capa): **Por ambiente** — clic
  adentro de un ambiente y va por todo su perímetro (`tramosDeAmbiente`, caras
  con ese `ambienteId`, cantos incluidos); clic afuera de todos, por las caras
  que no dan a ningún ambiente (el revoque exterior). **A mano** — cada clic se
  pega a la cara más cercana (`puntoEnCara`); entre dos clics en caras
  distintas la polilínea dobla la esquina (`tramosDePolilinea`). Doble clic,
  Enter o "Terminar" la cierran; Esc la descarta. Con el puntero se ve antes
  la capa que saldría.
- **Panel**: el mismo renglón que las capas de un tipo de muro (`FilaDeCapa`,
  ahora exportado): tarea · espesor · altura. Con Seleccionar, tocar la capa
  la elige (contorno negro), con su superficie y Borrar capa.
- **Cómputo**: `medirCaras` mide cada pieza sobre las partes de su cara (sin
  vanos, en su franja de altura) más las mochetas de las columnas que tiene
  encima (`columnasEnLaCara` ahora dice dónde está cada columna), y la suma a
  `cara.capas` con `dibujada: true` y `capaId`. De ahí va a `porCapa`, a
  Medidas y al pase al cómputo sin nada aparte (`getPase` también junta sus
  tareas).
- **3D**: cada pieza con espesor es una piel entre sus alturas, sin los vanos
  de su muro, con el inglete de la planta. La pintura no se levanta.
- Probado con un ambiente de 4,00 × 3,00 con puerta: revoque 34,76 m²,
  revoque exterior 37,88, porcelanato 0–2,10 27,76, látex 2,10–techo 7,00;
  apoyos 0 / 0,02 / 0,02; ingletes exactos en planta y en 3D. En el baño de
  Andonaegui la capa por ambiente da 18,66 m², lo mismo que su azotado por
  terminación de ambiente.
- **Editar una capa** (con Seleccionar, tocándola): cada punta de sus tramos
  tiene un agarre, un poco hacia adentro del tramo —en un rincón caen dos y
  así no se tapan—, que se arrastra a lo largo de su cara y se pega a las caras
  de los muros que llegan, a las jambas y a las puntas de la cara. Tocar la
  capa elige también **el tramo** tocado (contorno más grueso): "Quitar tramo"
  lo saca. Sólo hay agarre donde termina el tramo, no donde lo corta otro muro.
- **La pila**: el panel de la capa lista las capas que la pisan o que ella
  pisa —en alguna cara, tramo y altura—, de la de contra el muro a la de
  afuera, con ↑ ↓ en la elegida. Mover es saltar sobre la vecina de esa pila
  en la lista de capas, que es lo que decide quién se apoya en quién.
- **Se mide por la línea media de cada capa** (`proporcionAlLargo`): con las
  esquinas a inglete, la capa de adentro de un rincón es más corta afuera que
  contra el muro. Así la pintura sobre el revoque mide la cara terminada, y
  superficie × espesor da el volumen justo.
- **Contorno del ambiente**: un borde de ambiente a menos de **15 cm** de la
  punta de una cara no la corta (`carasVisibles`): el contorno calcado sobre
  la cara terminada, o que termina antes de la punta de un muro que sigue unos
  centímetros, dejaba pedazos "sin ambiente" de 2 a 7 cm en rincones y puntas
  —el muro de 3,58 del dormitorio de Andonaegui tenía 5 caras en vez de 3—.
- **Qué cara es cuál**: en la lista de Caras del muro, pasar el puntero por una
  la marca en azul en la planta (el muro elegido ya va en naranja), afuera de
  sus capas dibujadas. La línea de color de cada cara que se dibujaba siempre
  queda sólo para las caras con capas de antes: las dibujadas ya se ven.
- **Pasar lo de antes** (`lib/capas-al-dibujo.ts`, acción
  `pasarCapasAlDibujo`, botón "Pasar capas al dibujo" en la barra del editor,
  sólo mientras haya algo que pasar y con el dibujo guardado): para **todas
  las plantas de la obra** —los tipos son de la obra—, mide cada cara como
  estaba, deja los muros con el núcleo **sin moverlos** (el que se agarraba de
  una cara terminada pasa a la del ladrillo con `conOtraReferencia`, y las
  aberturas quedan donde estaban), y le da a cada cara —reconocida por su
  clave muro|lado|ambiente— sus capas como tramos enteros. Capas iguales en el
  mismo lugar de la pila son una sola capa dibujada. Después vacía las capas
  de los tipos. Primero las plantas y después los tipos: si algo falla a mitad
  de camino ninguna planta pierde sus capas. Probado con un tipo de revoque 2
  + ladrillo 12 + grueso 1,5 + látex y con un baño con terminación propia: las
  capas pasan todas, el ladrillo no se corre y lo de antes queda vacío. Las
  superficies cambian décimas de m² porque cada capa pasa a medirse donde
  está (el revoque exterior antes se medía sobre la cara terminada).
- **Lo de antes, sólo mientras exista**: el tipo de muro muestra sus capas
  si las tiene pero ya no suma nuevas ("+ capa" no está: el tipo es el
  núcleo); las "Paredes" del ambiente y el editor de capas de una cara
  aparecen sólo si ese ambiente o esa cara tienen capas de antes. La lista de
  caras del muro queda para todos los muros: dice qué lleva cada cara.
- **La cara terminada incluye las capas dibujadas** (`Muro.acabado`, de
  `conAcabado` en `planta-dibujo.ts`; se calcula al leer el dibujo y en el
  editor cada vez, no se guarda): de cada lado, la pila más alta de capas
  dibujadas, apiladas por sus tramos sin geometría. `rangoDelCuerpo` la
  recibe aparte del revestimiento: cuenta para dónde está la cara terminada,
  pero el cuerpo termina antes. Así un muro agarrado de la "cara exterior
  terminada" tiene su línea —y sus puntos para moverlo— afuera de la última
  capa, y cambiar el agarre no lo mueve. En una esquina marcada por las caras
  terminadas, el ladrillo de cada muro llega al ladrillo del otro, no a la
  línea (`cuerpoDeMuro` ahora puede acortar una punta), y la capa da la
  vuelta con su inglete justo en la línea. Las esquinas y el borde de afuera
  de las capas dibujadas atraen al dibujar y al mover. Probado: L de 12 con
  2 de revoque exterior en los dos, agarrados de la cara terminada → ladrillo a
  2 cm, revoque de 0 a 2 con el inglete en el cruce de las líneas.
- **Capas por cara, desde Caras** (`CapasDeLaCara`): al elegir una cara del
  muro en su lista —también un canto, la punta del muro—, abajo aparecen las
  capas que lleva, con × para sacarlas de esa cara, y las que el muro lleva en
  otras caras, con + para que ésta las lleve también: es como el revoque da la
  vuelta por el canto de un muro partido, como la misma capa y no otra. Y "+
  nueva", con lo del molde. Un canto va entero; un lado, de punta a punta.
- **Un tipo nuevo desde un muro arranca igual al suyo** (`crearTipo`): con su
  núcleo y sus capas, para cambiar sólo lo distinto —lo de partir un muro y
  darle al tramo otro tipo—. Antes arrancaba sólo con ladrillo, del espesor
  total del muro con sus capas: el tramo perdía las capas del tipo y engordaba.
  Igual, las capas de un tipo son de todos sus muros; una vez pasadas al
  dibujo, cada muro lleva las suyas y no hace falta un tipo por cada variante.
- **Un tramo que llega a la punta marcada sigue hasta el final de la cara**
  (`piezasDeCapas`): un tramo de 0 a 1 —el que deja Copiar o el "+" del corte
  cuando la cara no pasaba de los puntos marcados— cortaba la capa en la
  punta marcada, y en una esquina la cara sigue un poco más allá (el cuerpo
  se estira hasta el del otro muro). La capa no llegaba al rincón: afuera
  quedaba el canto pelado y adentro se encimaba, sin inglete. Encontrado en la
  esquina del pasillo, el dormitorio y el estar de Andonaegui (muros de 8
  agarrados de la cara terminada, con capas de 2 cm): ahora el revoque da la
  vuelta por afuera y adentro hace el inglete.
- **Ingletes entre capas distintas** (`ingletes`, segunda pasada): una punta
  que no encontró pareja de su misma capa se une con la de otra capa que va a
  la misma profundidad y con el mismo espesor. Es la punta suelta de un muro
  con un revoque en el canto y otro en un lado —dos capas, el mismo revoque—,
  y el rincón donde llegan capas distintas. Cada punta se une una sola vez, y
  primero con las de su capa. Encontrado en la punta del muro de 0,61 entre
  los dos pedazos del dormitorio de Andonaegui.
- **Las aberturas en las capas**: en la planta, una capa se corta en los
  vanos de su muro que la cruzan **a su altura** (`trozosEnPlanta`): una puerta
  abre el revoque de piso a techo pero no el látex de 2,10 para arriba; las
  puntas conservan su inglete. Es sólo el dibujo: en el cómputo cada capa ya
  medía las partes de su cara —paños, y arriba de la puerta el dintel—, y el
  3D ya cortaba el vano a su altura. Verificado: muro de 3,00 × 2,60 con una
  puerta de 0,895 × 2,05 → revoque y mampostería 5,965 m² (7,80 − 1,835, con
  el dintel de 0,49 contado); el látex de 2,10 arriba, 1,50 entero.
- **Los costados de los vanos** (`costadosDeVanos`, en `medirCaras`): cada capa
  dibujada suma lo que entra en las puertas y ventanas de su muro —las dos
  jambas, el bajo del dintel y, en una ventana, el antepecho—, **hasta la mitad
  del ladrillo** de cada lado: la carpintería va al medio y cada cara termina
  lo suyo. Una jamba cuenta si la pieza llega hasta ella, en la franja de
  altura de la capa; el bajo del dintel y el antepecho, si la capa llega a esa
  altura (el revoque y el porcelanato hasta 2,10 sí sobre una puerta de 2,05;
  el látex de 2,10 para arriba no). Va sumado a la superficie de la capa, sin
  pasar por la línea media. Probado: muro de 12 con puerta de 0,895 × 2,05 →
  revoque 6,265 (5,965 + 0,246 de jambas + 0,054 de dintel); ventana de 1,20 ×
  1,10 con antepecho 0,90 → 6,756 (6,48 + 0,132 + 0,072 + 0,072).
- **Copiar es copiar las propiedades de un elemento a otros del mismo
  tipo** (como el igualar propiedades de AutoCAD): el primer clic toma y cada
  clic siguiente pone. Sirve para **muros** (también tocando sus capas
  dibujadas, que llevan a su muro), **aberturas** (nombre, medidas,
  antepecho, cómo abre y mano; se quedan en su muro y su lugar) y
  **ambientes** (piso y cielorraso). Ya no copia la terminación de una cara
  sola: con Copiar, cada cara tenía una franja invisible pegada al muro que se
  llevaba el clic, y se terminaba copiando la terminación de esa cara en vez
  del muro. El panel de Copiar usa las piezas nuevas: qué se tomó y qué se
  lleva, con × para tomar otro.
- **Copiar un muro se lleva sus capas dibujadas**: a la misma cara, salvo que
  cada muro tenga un solo lado que da afuera y no coincidan (se trazaron en
  sentidos contrarios), y entonces lo de afuera va afuera. Una capa que cubría
  toda su cara cubre toda la del otro; una parcial, la misma fracción. Lo que
  el otro tenía dibujado se reemplaza, y los tramos nuevos se suman a las
  mismas capas: siguen siendo una capa cada una.
- **Ojo, la mampostería** se sigue midiendo por el largo de la línea marcada
  (`mamposteriaDeMuro`): depende de qué línea se marcó. Al pasar, un muro
  marcado por la cara terminada pasa a la del ladrillo y su mampostería baja un
  poco. Medirla por el eje del ladrillo la haría independiente de eso.

#### Cómo se ve la planta (23/11/2026)

Pedido del usuario, con una planta de referencia: muros blancos con las capas
en líneas finas y el contorno de afuera con un poco de espesor, la estructura
con un rayado fino, los ambientes en pasteles, y poder ocultar el plano de
fondo y lo que se va dibujando.

- **Muros**: blancos. Cada pieza —núcleo, capas de un tipo de antes y capas
  dibujadas (cortadas en los vanos)— se dibuja primero con un trazo grueso y
  después todas llenas de blanco encima: de cada trazo queda la mitad de
  afuera del conjunto, así los muros que se tocan se leen como uno, sin línea
  en la juntura. Encima, las capas con línea fina gris; el núcleo no lleva
  línea propia, sólo se tiñe el elegido (naranja claro) o el encimado (rojo
  claro). Las capas dibujadas van blancas; la elegida y la que saldría con un
  clic, en el color de su tarea. Una pintura sigue siendo una línea de color.
- **Estructura**: columnas y vigas de hormigón con un rayado fino a 45°
  (patrón `rayado-de-hormigon`, del mismo tamaño en pantalla a cualquier
  zoom); la columna, blanca debajo para tapar lo que pisa. En modo
  arquitectura, al 70 %.
- **Las vigas, según el plano de corte** (`PLANO_DE_CORTE` = 1,20 m sobre el
  piso terminado, `enElCorte` en `planta-estructura`): la que está toda por
  encima va **en proyección**, sólo el contorno de trazos y sin relleno (es la
  de la losa de arriba, casi todas); la que está toda por debajo —una
  invertida, una de baranda— en **gris claro**, lleno; la que el plano
  atraviesa, **cortada**: rayada como las columnas. Las alturas salen de
  `medirEstructura` (las mismas del 3D y del cómputo). La metálica sigue
  hueca, con su eje de trazos, en el color que le toca.
- **Ambientes**: rellenos pastel (`PASTELES`), sin borde salvo el elegido.
- **Capas de dibujo** (botón "Capas" arriba a la derecha del plano): mostrar u
  ocultar el plano de fondo, ambientes, muros, capas, aberturas, cajones,
  estructura y cotas. Lo oculto no se toca. El botón dice cuántas hay ocultas.
- La línea de color de cada cara queda sólo para las del muro elegido.
- **Puertas** (`puertaEnPlanta`): un **marco** blanco con su línea en cada
  jamba —5 cm a lo largo—, la **hoja** como un rectángulo blanco de 4 cm,
  abierta a 90° desde el marco de la bisagra y apoyada en la cara del marco
  hacia donde abre, y el arco fino de la punta de la hoja al otro marco. Las
  puntas del muro en el vano se cierran con una línea de cara terminada a cara
  terminada (`jambas`), del grosor del contorno de los muros: los bordes del
  muro y de sus capas llegan hasta el marco. El vano de una puerta va sin
  borde de color. Las ventanas, como estaban.
- **El marco de una puerta** (`Abertura.marco`, en metros, del tipo como el
  ancho): de cara a cara. Se elige de una lista (`SelectorDeMarco`): el del
  muro —con sus capas—, 8, 10, 12, 15, 18, 20 cm, u "Otro" para escribirlo.
  Si es más angosto que el muro va al ras de la cara hacia donde abre. Se
  carga en la herramienta y en la puerta elegida (cambia todas las de su
  tipo).
- **El vano tapa el muro entero**: el blanco de una abertura va de cara
  terminada a cara terminada, capas dibujadas incluidas (`formaDeAbertura`).
  Antes tapaba sólo el cuerpo y los bordes de las capas asomaban en las jambas
  como un escalón al lado del marco.
#### La barra del 3D: cómo se mira arriba, qué se ve abajo (24/11/2026)

Pedido del usuario: "a esta sección quizás hay que darle un diseño más
dinámico, los filtros para el 3D lo veo medio incómodo, se deberían también
poder ver filtros por rubros".

Todo iba en un renglón —dos pares de píldoras, seis casillas y un desplegable
suelto a la derecha—, y encima cambiaba de forma al pasar a Avance. Nada decía
qué grupo mandaba sobre qué. Ahora son dos renglones, partidos por para qué
sirve cada cosa:

- **Arriba, cómo se mira**: Ver / Avance, el piso y Girar / Mover.
- **Abajo, qué se ve**: las partes del dibujo y el rubro, cada grupo con su
  rótulo.

Las partes (Muros, Capas, Aberturas, Pisos, Cielorrasos, Estructura) pasaron
de casillas a fichas que se prenden y se apagan. Casi todas arrancan puestas,
así que **la puesta es la callada** —blanca, con su borde— y la apagada es la
que se nota: al revés, el renglón entero sería una pared negra. Siguen siendo
las capas de vista compartidas con la planta.

**El rubro vive en los dos modos y se queda al cambiar de uno al otro**: se
mira el avance de la mampostería, se pasa a Ver y se la sigue viendo. En Ver,
lo que lleva alguna tarea del rubro queda sólido y **el resto del edificio
apenas insinuado**, con el mismo gris de Avance, para no perder de vista dónde
está parado lo que se mira; lo insinuado no se puede tocar. En Avance el mismo
desplegable elige de qué rubro son las tareas que se ofrecen, como antes.

Dos cosas del dibujo que esto obligó:

- Las piezas se agrupan **por clase y por lado** (del rubro o no), no sólo por
  clase: son dos mallas fundidas con materiales distintos.
- Con un rubro mirado, **las aristas guardadas no sirven**: `modelo.aristas`
  trae las de todos los sólidos de la clase y dibujarían también el contorno
  de lo insinuado. Salen de la malla sólida con `EdgesGeometry`, como en
  Avance.
- **La ficha también habla sólo del rubro mirado** (pedido del usuario: "¿eso
  por qué se ve? si sólo la aislación está en el piso"). Una cosa es de varios
  rubros a la vez —el ambiente tiene su piso, su cielorraso y sus paredes— y
  contarlos todos mientras se mira uno desmiente el filtro. El baño mirando
  Aislaciones muestra `Superficie` y `Piso: Cementicia doble horizontal`, sin
  el renglón del cielorraso, sin el porcelanato (que es de Pisos) y sin el
  campo de la altura del cielorraso.
  - Para eso cada renglón puede decir **de qué tarea sale cada pedazo de su
    valor** (`Renglon = [que, cuanto, partes?]`, `partes: {texto, tarea}[]`):
    con un rubro mirado el valor se arma con las suyas, y si no queda ninguna
    el renglón no va. Lo mismo `Campo.tareas`, para la altura del cielorraso.
  - **Lo que no sale de ninguna tarea se muestra siempre**: es lo que la cosa
    *es* y no de qué está hecha. La superficie, un espesor, un nivel. Por eso
    `Paquete de piso` —cuánto mide, no de qué está hecho— va sin partes.
- **El resaltado pinta sólo lo que está a la vista.** Pintaba todos los
  sólidos de la cosa elegida, y una cosa tiene varios: tocando el piso del
  baño mirando Aislaciones se encendía también su cielorraso de durlock —que
  es de Cielorrasos y estaba insinuado—, y parecía del rubro. Pasaba igual
  con una ficha apagada (el cielorraso aparecía de la nada) y con un piso
  elegido en otro nivel (quedaba flotando solo). Ahora el resaltado filtra
  por lo mismo que el edificio: capa de vista, rubro, nivel, y la tarea en
  Avance.

- **El avance se marca en el 3D** (pedido del usuario: "un selector de tareas
  por rubro para ver y en base a eso ir marcando qué está realizado").
  Migración `20261125100000_el_avance_se_marca_en_el_3d` (la aplica el
  usuario): tabla `avances_del_plano` —planta, piso, cosa (`muro:<id>`,
  `capa:<id>`, `columna:<id>`…), tarea, cantidad en la unidad del cómputo,
  fecha— y la columna `avances.desde_el_plano`.
  - **En el 3D**: Ver / Avance. En Avance se elige rubro y tarea —sólo las
    que el dibujo lleva— y el edificio muestra sólo lo que la lleva: lo hecho
    en verde, lo que falta en blanco, el resto apenas insinuado. Piso por
    piso: una planta tipo son varios pisos y cada uno avanza aparte. El panel
    dice cuánto va de la tarea (m² o m³ y %), y al tocar una cosa, la lista
    de sus tareas para tildar (ver abajo).
  - **Qué lleva cada cosa** (`Ficha.tareas`, en `modeloDePlanta`): el muro su
    ladrillo (mampostería sin vanos ni hormigón); el ambiente su piso y su
    cielorraso; losa, viga y columna su hormigón neto. Con las mismas cuentas
    que el pase al cómputo (`prueba49`).
  - **Lo que va sobre el ladrillo, por cara** (pedido del usuario: "capaz se
    revocó sólo la parte interior y la exterior se hace en otro momento"):
    revoques, aislaciones y revestimientos se marcan cara por cara. Cada lado
    de un muro es su cosa, `cara:<muro>:<lado>` (lado 1 / -1, o la punta a /
    b), con las capas de su tipo o de su ambiente; cada capa dibujada se parte
    en sus caras, `capa:<capa>:<muro>:<lado>`. En el 3D las franjas del tipo
    son de su cara, y una cara con capas que no tienen franja —las que toma
    de su ambiente, las de una punta— lleva una piel fina para verla y
    tocarla. La ficha dice a qué ambiente da ("Cara · Estar-Comedor Frente").
    El total de la tarea es el mismo: sólo se reparte distinto.
  - **De lo marcado a Avances** (`marcarEnElPlano`, `lib/avance-del-plano.ts`):
    la cantidad la rehace el servidor; cada cosa pesa lo que mide sobre lo que
    el cómputo tiene de su tarea, y la tarea lo que cuesta en su rubro (igual
    si no hay precios). Las cargas del plano del rubro se rehacen enteras, una
    por día, comentadas "Marcado en el 3D". Como `avances.porcentaje` es
    entero, se redondea el **acumulado** y cada día lleva la diferencia: diez
    marcas del 0,4 % hacen 4 % (`prueba48`). Las cargas a mano no se tocan.
    Una tarea que no está en el cómputo no se puede marcar.
  - **Las buñas y los cajones se marcan** (pedido del usuario, 25/11/2026: "no
    me deja marcar las buñas como realizadas"). `marcarEnElPlano` acepta
    `buna:<ambiente>` y `cajon:<id>` además de muros, ambientes, caras, capas y
    estructura. En Avance, una cosa **lleva** la tarea sólo si la mide en su
    unidad: la buña es hija de la placa, y el cielorraso heredaba la buña sin
    metros lineales —se pintaba pendiente y tapaba la buña—. El filo de lo
    hecho es verde (amarillo lo de a mano en parte): lo finito, como la buña,
    casi no es más que su filo.
  - **Lo cargado a mano sin piso también se ve** (cargas viejas, antes de ir
    por piso): sobre lo pendiente, del piso más bajo para arriba, después de
    lo de cada piso. Se reparte con todos los pisos aunque se mire uno, para
    que cada cosa quede igual.
  - **A mano: verde si completa el piso, amarillo si no** (pedido del usuario,
    25/11/2026: "se completó el 100 % pero sigue sin pintarse de verde
    oscuro… el verde claro debería ser amarillo para identificarlo más
    fácil"). Si lo de a mano llega a todo lo que le falta al piso, el piso se
    ve terminado, igual que lo marcado; si no, lo que cubre va en amarillo
    —hecho en parte, sin saber dónde—. La barra del panel, igual. Con medio
    por ciento de margen (`casiTodo`): el % se guarda al centésimo y dos
    cargas del 50 % tienen que completar el piso.
  - **Cada cosa, con todas sus tareas para tildar** (pedido del usuario: "una
    ventana tiene amure de premarco y colocación… cuando la selecciono que me
    figure qué tildar como realizado y qué queda pendiente"). En Avance, al
    tocar cualquier cosa —con o sin tarea elegida arriba— el panel lista
    **todas** sus tareas, cada una con su tilde, su rubro, lo que mide y
    "Pendiente" o el día en que se hizo; el día de arriba es con el que se
    marca. La tarea que se está mirando se resalta en la lista. Sin orden
    obligado entre pasos: se ve lo que falta, no se traba. Con un rubro
    elegido arriba, la lista trae sólo las de ese rubro (pedido del usuario:
    mirando Cielorrasos, el baño mostraba también el porcelanato y la
    cementicia); sin rubro, todas.
  - **Cada pieza, con sus tareas** (`Solido.tareas`): el piso de un ambiente
    lleva las de su piso (contrapiso, porcelanato y sus subtareas) y su
    cielorraso las suyas. En Avance se pinta, se toca y se resalta sólo la
    pieza que lleva la tarea mirada: con el contrapiso, el balcón ya no
    marca también la placa de su cielorraso. El cielorraso aplicado contra la
    losa tiene ahora su placa fina debajo de ella, para verlo y tocarlo aparte.
  - **Las aberturas llevan tareas** (migración
    `20261126100000_las_aberturas_llevan_tareas`: `tipos_de_abertura.tareas
    uuid[]`; `Abertura.tareas` en el dibujo). Son **del tipo**: en la
    herramienta Abertura y en la abertura elegida, "Tareas" con las suyas
    (× para sacar) y "Agregar tarea…" con todo el catálogo por rubro
    (`getTareasDelCatalogo`). Guardar el tipo las lleva a todas las de ese
    nombre en todas las plantas. Se miden según la unidad de la tarea
    (`cantidadEnUnidad`, `esPorUnidad`, `esPorMetro`): por unidad una cada una,
    en m² su vano, en ml su perímetro; gl no se mide. En el 3D son
    `abertura:<id>`; en el cómputo, un renglón por tipo, piso y tarea —"V01",
    con cuántas hay en unidades— (`delPlano`, `prueba-aberturas`).
  - **Subtareas** (pedido del usuario: "porcelanato canto rectificado y una
    subtarea, pastinado de juntas, que va de la mano"; migración
    `20261127100000_las_tareas_tienen_subtareas`: `tareas.madre_id`, un solo
    nivel; acción `vincularSubtarea`). Se arman en la lista de tareas del
    rubro: cada tarea tiene una flecha que la despliega, con sus subtareas
    (↳, × para soltarlas) y "Agregar subtarea…"; sin buscar, la subtarea
    sólo aparece debajo de su madre. La subtarea es **su propio renglón del
    cómputo**, con su precio, pero no se dibuja: donde el plano lleva la madre
    lleva también la subtarea, con su misma medida (`getSubtareas`, parámetro
    `subtareas` de `delPlano` y `modeloDePlanta`), si se cotiza en algo que
    mide lo mismo (`queMide`: m² con m², ml con ml…); una en gl no se pasa y se
    avisa. En el 3D va sangrada debajo de su madre en la lista para tildar, y
    con "↳" en el desplegable de tareas (`prueba-subtareas`).
  - El 3D busca los nombres y unidades en **todo** el catálogo
    (`getTareasDelCatalogo`), no sólo en las de m² y m³: una tarea de abertura
    por unidad salía "ya no está en el catálogo". Y el pase al cómputo junta
    también las tareas de las aberturas y las subtareas de todo lo dibujado.
- **Las vigas en las esquinas** (pregunta del usuario: "¿pasa lo mismo que
  con el muro?"). El nudo ya se contaba una vez: lo que dos vigas pisan es
  de la que se dibujó primero (`tapado`). Pero marcadas por el eje o por la
  cara de adentro no se pisaban: **faltaba** un cuarto o el rincón entero.
  Ahora `huellaDeVigaUnida` estira cada viga (y cada tabique) en sus puntas
  compartidas hasta tapar el ancho de la otra, como un muro, y el volumen se
  calcula con ese largo unido. Una L de 20 × 45 da 0,27 m³ marcada al eje,
  por adentro o por afuera (`prueba52`). En el balcón de Andonaegui
  (marcado por afuera) no cambia nada.
- **Varias formas de comprar un material** (pedido del usuario: el Sika
  Monotop en bolsa de 25 y de 5 kg, el ladrillo suelto o por pallet). Ya
  estaban las presentaciones (`material_presentaciones`), pero cargar una
  dejaba afuera el envase del material: con la de 5 kg, la de 25 desaparecía.
  Ahora el envase —o "suelto", si se compra de a uno— **siempre** cuenta y
  las presentaciones se le suman (`tamanosDe`, `envaseDe`; dos del mismo
  tamaño son una). En el catálogo, "Se vende en" muestra primero el suyo y
  después los agregados, y el "+" propone la unidad del material (kg en el
  Sika, un en el ladrillo). Cada material es su propio **desplegable**
  dentro del rubro: cerrado, una línea con su nombre y cómo se vende
  ("bolsa 25 kg · bolsa 5 kg"); abierto, arriba nombre, rubro y Guardar, y
  abajo una tabla "Se vende en · Cantidad · Unidad" con la forma propia
  (se guarda con Guardar: sus campos son del mismo formulario por el
  atributo `form`), las agregadas con su × y un renglón para agregar con +.
  Todo en las mismas columnas. 33 kg de Sika: 1 bolsa de 25 + 2 de 5; 300
  ladrillos: 2 pallets de 144 + 12 un (`prueba53`).
- **La barra de la obra, reordenada** (pedido del usuario: "que la
  funcionalidad sea mucho más simple"). En Obra: Estado, Presupuestos,
  Avances, Fotos, **Archivo** (era Documentos), **Plantas y 3D**, **Rubros y
  Tareas**, Materiales y **Gremios**, que salió de las solapas de
  Presupuestos (`/presupuestos/gremios`, ahora con su propio título y su
  ícono en la barra).
- **Archivo** (`/archivo`, `lib/archivo.ts`): todo lo que se fue cargando,
  en carpetas como un Drive, sin guardar nada dos veces —cada archivo sigue
  donde se cargó y se abre por `/archivos/<id>`, que controla el permiso—.
  Carpetas: Proyecto y Obra (documentos por rubro), Planos (el de cada
  planta), Fotos y Facturas (por mes), Cotizaciones (por rubro),
  Administrativa y Lote (por título; Lote también con los comprobantes de
  sus pagos). Sin obsoletos ni carpetas vacías. Mosaico de tarjetas del
  mismo tamaño, migas arriba ("Archivo › Cotizaciones › Demoliciones") y la
  carpeta en la dirección (`?ruta=`). "Subir documento" sigue siendo el de
  siempre, y al guardar vuelve al Archivo.
- **La lista de plantas, más simple** (pedido del usuario: "es clave ver un
  esquema muy simple, volumétrico, de todos los niveles… mucho más chiquito y
  sutil"). Arriba, tres tarjetas del mismo alto: Plantas, Pisos y **Niveles**
  —"±0,00 a +14,20" y al lado el **esquema** (`EsquemaDeNiveles`): cada piso
  de la definición de pisos como una caja apilada a su cota con su altura,
  con un poco de profundidad, sin textos adentro; al pasar el mouse dice
  piso, nivel, altura y planta, y un piso con planta se toca para abrirla
  (sin planta, punteado)—. Abajo, la tabla sólo con Planta, Pisos, Nivel,
  Altura y Superficie, en una línea, y al final de cada renglón subir, bajar
  (`moverPlanta`: renumera `plantas.orden`) y un ojo para abrirla. Así se
  ordenan las fundaciones abajo y el techo arriba de la planta tipo.
- **El cómputo como presupuesto, en PDF** (`/presupuestos/computo/presupuesto`,
  botón "Presupuesto PDF" en el cómputo): una hoja sin la barra de la app,
  con la obra, la fecha y el mes de los precios; cada rubro numerado como
  título ("3. Aislaciones"), sus tareas itemizadas (3.1, 3.2) con unidad,
  cantidad, materiales y M.O. (e integrado si alguna lo usa) por unidad e
  importe —sin columna de unitario—, y el subtotal del rubro; el logo de LAR
  arriba a la derecha; al final el resumen por rubro con su incidencia y el
  total. Todas las tablas con las mismas columnas (`ANCHO`, `table-layout:
  fixed`): los números del mismo ancho y con la misma separación, el título
  alineado como su dato, y el importe del resumen debajo del de cada rubro.
  Van sólo las tareas con cantidad. En el cómputo ya no están
  "Imprimir / PDF" (lo reemplaza este) ni la pestaña "Por nivel" (cada tarea
  muestra lo suyo por piso en su medición).
  "Imprimir / PDF" abre el diálogo del navegador, que la guarda en PDF (A4,
  cada renglón entero, los encabezados repetidos en cada hoja).
- **Sin "Pegar desde Excel"** en la medición de una tarea: era para cargar
  planillas de antes del plano y el 3D, que ahora miden solos.
- **Del cómputo al 3D** (pedido del usuario: "un botón que me lleve al plano
  y me muestre de dónde salen esos números"). En la medición de una tarea,
  la caja "Del plano" tiene "Ver en el 3D", y cada renglón (el piso) es un
  enlace: el 3D abre en Avance con esa tarea (`?desde=computo&tarea=…`), en
  ese piso (`&nivel=`, por su nombre) y, si el renglón es una pieza de la
  estructura —C03, V07—, con esa pieza elegida (`&cosa=`). El total del
  panel es el de los pisos que se miran, así coincide con el renglón; arriba
  aparece "← Cómputo" para volver. Si no coincide, es que el cómputo está
  viejo: el plano cambió desde el último pase ("Pasar de nuevo").
- **Esquina también en la estructura**: la herramienta Esquina está en el
  modo Estructura y une vigas y tabiques como une muros —clic en una, clic
  en la otra: se alargan o recortan hasta cruzarse sus líneas y comparten
  la punta—. `unirEnEsquina` es genérica (sólo usa las dos puntas de cada
  línea); con la punta compartida, `huellaDeVigaUnida` llena el rincón.
- **Tabiques de hormigón** (pedido del usuario: el núcleo del ascensor, "como
  las vigas pero con la altura de una columna"). Son una **variante de la
  viga** (`Viga.tabique`): se trazan igual —por su línea, con su espesor
  (`ancho`) y su línea de referencia, de punta a punta como los muros— con la
  herramienta Tabique del modo Estructura, y se nombran M01, M02 como en la
  planilla. En `medirEstructura` van **como una columna**: de la cara de
  arriba de la losa de abajo al fondo de la losa que tienen encima, y se
  quedan con el hormigón de los nudos (la losa y las vigas les ceden; ellos
  sólo a las columnas y a los tabiques de antes). Le sacan lugar al ladrillo
  como el resto del hormigón. En la planta van rayados (el plano de corte los
  atraviesa) con "M01 15"; en el 3D, del color de las columnas, con su ficha;
  al cómputo van por su tarea (sugerida: Tabiques H°A°) con espesor × alto ×
  largo; y se marcan en el avance como cualquier pieza (`prueba51`).
- **Del 3D se vuelve a la planta de la que se vino**: el botón 3D del editor
  abre `/plantas/3d?desde=<planta>`, y el 3D muestra arriba a la derecha
  "← <nombre de la planta>" para volver a ella sin pasar por la lista.
  Entrando desde la lista de plantas no aparece.
- **La estructura, en el rubro Estructuras del avance**: el 3D ya la ponía
  ahí por la tarea de cada pieza, pero las piezas dibujadas antes de que
  salieran con su tarea sugerida (`tareaSugerida`) no tenían ninguna —no se
  pasaban al cómputo ni aparecían para marcar—. En modo Estructura, solapa
  Planta, "Ponerles su tarea a las N piezas sin tarea" les pone a todas
  juntas la sugerida de su clase: Columnas H°A°, Vigas H°A°, Losa H°A°
  maciza (las metálicas no: se cotizan en kg). Después se guarda y se pasa
  el plano al cómputo; una losa de viguetas se cambia a mano.
- **La mampostería se computa por eje** (pregunta del usuario: en una
  esquina el 3D tomaba los dos muros, "¿se repite el material?"). No se
  repetía: **faltaba**. Se medía la línea marcada, y dos muros marcados por
  la cara de adentro de una L no contaban el rincón (marcados por la de
  afuera, lo contaban dos veces). Ahora `tramoDeMamposteria` mide por el eje
  del ladrillo de unión a unión: en una esquina cada muro llega al eje del
  otro —medio rincón cada uno, el rincón una vez—; en una T, hasta la cara del
  ladrillo de la pared a la que llega; suelto, donde se marcó. Una L de 20
  da 7,5 m² marcada al eje, por adentro o por afuera (`prueba50`). En la
  esquina del baño de Andonaegui: 2,26 → 2,47 m² (los 0,21 del rincón). Y el
  ladrillo de una esquina se corta **a inglete** (`franjasEnPlanta`): en el
  3D cada muro tiene su medio rincón y al tocar uno no se pinta el del otro.
  Los muros marcados por una cara cambian su cantidad: hay que volver a pasar
  el plano al cómputo.
- **Las capas de vista son las mismas en la planta y en el 3D**
  (`lib/capas-de-vista.ts`, `useCapasDeVista`): se guardan en el navegador
  —no en la base: son de quien mira— y lo que se oculta en uno se oculta en el
  otro, también en otra pestaña. El 3D muestra las que tienen volumen: Muros,
  Capas, Aberturas, Pisos (los ambientes), Cielorrasos (apagados al empezar:
  tapan el edificio desde arriba) y Estructura. Para eso las capas —las
  dibujadas y las de un tipo de antes— son su propia clase de sólido
  (`capa`), un pelo más cálidas que el ladrillo, con sus aristas aparte.
- **Espesores redondos**: la suma de las capas de un tipo se limpia del polvo
  de los decimales (0,16 y no 0,15999…, `espesorTotal`), y el espesor que se
  escribe —en la planta o en el 3D— va al medio centímetro
  (`aMedioCentimetro`): 12, 15, 16,5.
- **La cota del muro elegido** (`CotaDeMuro`): en vez del rótulo chico pegado
  al muro —quedaba encima del punto del medio y de la línea marcada—, una
  línea de cota de plano en naranja, afuera del muro pasando sus capas, del
  lado de la línea marcada (arriba o a la izquierda si va por el eje), con
  líneas de referencia, marcas a 45° y el largo en negrita en una pastilla.
  Mide el **muro terminado**: la línea marcada más el revoque de los cantos
  (las capas dibujadas en las puntas sueltas, `cantosDelElegido`): un
  tabique de 0,60 con 2 cm en la punta dice 0,62.
- **El largo a mano, desde la punta fija** (pedido del usuario): en Núcleo,
  "Largo" muestra ese largo terminado y se puede escribir (`darLargo`). La
  punta fija queda quieta y la otra corre por la línea del muro, descontando
  los cantos. La fija es la última que se tocó (`puntaFija`); sin tocar
  ninguna, la que está unida a otro muro. Se ve llena en el plano; la suelta,
  hueca. Con "se mueven juntos", lo que llega a la punta suelta va con ella.
- **En una T, ladrillo contra ladrillo** (pedido del usuario: "ahí pasa el
  revoque por adelante del ladrillo y no es real"). Un muro que llega contra
  otro —con la punta en el medio del otro (`muroQueLaRecibe`: la punta cae
  entre la cara terminada que tiene enfrente y el eje del otro, lejos de sus
  puntas), o donde el otro sigue de largo en un muro en línea— mete su
  ladrillo hasta el ladrillo del otro, y **las capas del otro de ese lado se
  cortan** entre las dos caras del ladrillo que llega (`franjasEnPlanta`,
  `deUnLado`): el revoque de la pared llega hasta el tabique y el del tabique
  termina contra él. Con capas dibujadas, el cuerpo del que llega se estira
  hasta el ladrillo del otro (`cuerpoDeMuro`, nunca se acorta), así la cara
  del otro queda tapada ahí y sus capas se cortan solas; las del tabique y
  las de la pared se unen a inglete en el rincón. Una punta más adentro que el
  eje del otro no es una T (un muro que nace en otro y sigue para el otro
  lado): sin eso, la pared que arrancaba adentro del tabique perdía un pedazo.
  Prueba: `prueba47` (T con revoque del tipo, con capas dibujadas, marcada al
  eje y a la cara del ladrillo; la del revoque da 24,96 m² como a mano).
- **Las capas que casi llegan al rincón, llegan** (`CASI_EN_LA_PUNTA` = 5 cm,
  `planta-capas`): un tramo que termina a menos de 5 cm de donde termina la
  cara va hasta ahí y hace su inglete con la del otro muro. A mano el rincón
  se marca sobre la cara terminada y la capa quedaba 2 cm corta, escalonada.
  Más de 5 cm se respeta: es que se quiso cortar ahí.
- **Muro recortado, capas cortas en la jamba** (la puerta del baño): cuando
  el vecino se toma por la cara terminada con capas dibujadas, el cuerpo del
  muro arranca *después* de su línea (estirar negativo). `carasVisibles` y el
  3D medían ese arranque con una distancia sin signo, así que las caras se
  corrían el doble del recorte y las capas terminaban unos centímetros antes
  del marco. Ahora usan `arranqueDe(cuerpo)`, con signo (`planta-trazo`).
- **Tipologías de abertura, de la obra** (tabla `tipos_de_abertura`,
  migración `20261124100000_las_aberturas_tienen_tipos_de_la_obra`; acción
  `guardarTipoDeAbertura`): en la herramienta Abertura, debajo de Tipo, el
  desplegable **Tipología** tiene los tipos —los de la obra, que mandan, más
  los ya colocados en la planta— con sus medidas y su marco, y al final
  "+ Nuevo tipo". Elegir uno lo pone en el molde; cambiarle ancho, alto, marco
  o cómo abre cambia el tipo (en la obra y en todas las suyas). "+ Nuevo tipo"
  propone el nombre que sigue (P3 después de P2; respeta los ceros: P03) y
  muestra el campo Nombre; el tipo nuevo —o uno que era sólo de la planta— se
  guarda en la obra solo al colocarlo, sin botón de guardar (`colocarAbertura`).
  Guardar un tipo lleva sus medidas, cómo abre y su marco a todas
  las aberturas de ese nombre en todas las plantas (como los tipos de muro);
  la mano, el antepecho y hacia dónde abre son de cada una. Cambiar un tipo
  de la obra desde una abertura lo guarda solo, un rato después de dejar de
  tocarlo. `Dibujo.tiposDeAbertura` (por planta) se sigue leyendo pero ya no
  se escribe. Un nombre que ya es tipo se coloca siempre con las medidas
  del tipo, y al elegir la herramienta el molde trae las de su nombre: antes
  quedaba en 0,80 aunque la P1 de la planta midiera 0,90. Cambiar medidas,
  cómo abre o el marco cambia también el tipo guardado; Copiar y renombrar
  llevan el marco.

#### El 3D como un programa de modelado (24/11/2026, sigue a la barra de arriba)

Pedidos del usuario: "este sector está muy desorganizado, quiero que sea más
amigable, más app de modelado 3D"; "lo que marqué podrían ser menús que al
hacer clic se expanden para que no molesten"; "el mover y girar podría estar
incorporado a la interfaz del 3D". La barra de dos renglones de arriba quedó
así:

- **Una sola barra**: a la izquierda volver y el título (la página se lo pasa
  al visor como `cabecera`), a la derecha Ver / Avance / Pintar y "Definir
  pisos" (`acciones`). Todo a 38 px de alto.
- **El mouse, como en cualquier programa de 3D**: arrastrar con el izquierdo
  gira, con la rueda apretada (o el derecho) corre la vista, la rueda acerca.
  Ya no hay selector Girar / Mover. Se anula el desplazamiento automático de
  Windows al apretar la rueda.
- **Dos menús que flotan sobre el modelo** (`Menu` en `Edificio3D.tsx`),
  cerrados al entrar: sólo su botón, con lo elegido ("Pisos · 2.º piso",
  "Capas · 2 de 8 rubros"). A la izquierda **Capas**: cada capa con su ojo y,
  debajo, los **rubros también con ojo** —varios a la vez; "Todos" los prende
  o los apaga juntos—. En Avance ese menú es **Rubro**, uno solo (es el que
  arma la lista de tareas), con la tarea en un desplegable. A la derecha
  **Pisos**, apilados como en el edificio, con su nivel. Al pasar de Ver a
  Avance con un solo rubro prendido, Avance arranca en él; al volver, queda
  prendido sólo el de Avance.
- **Los rubros, un acordeón de tareas** (25/11/2026; el usuario: "se
  deberían ver en acordeón para cada rubro, por ejemplo pisos, donde se vean
  las carpetas de nivelación"). En Ver el filtro es **por tarea**
  (`tareasApagadas`): cada rubro se despliega con su flechita y muestra sus
  tareas, cada una con su ojo; el ojo del rubro prende o apaga todas sus
  tareas juntas, y a medias se ve más tenue. Apagar la carpeta deja
  insinuado lo que sólo la lleva y sólido lo que lleva otra tarea prendida.
- **El menú de la izquierda en Ver se llama Filtros** y tiene dos secciones
  que se pliegan, **Capas** y **Rubros**, con una sola abierta a la vez
  (`SeccionPlegable`; pedido del usuario: "se hace muy largo, capas debería
  ser un acordeón y rubros otro"). Plegada, cada una dice en su rótulo lo
  que tiene prendido ("2 de 8").
- **El piso, capa por capa** (25/11/2026; el usuario: "cuando veo la carpeta
  desde el cómputo se ve todo el paquete entero; esas capas se deberían armar
  como capas"). Antes el piso de un ambiente era un solo sólido del espesor
  del paquete con todas sus tareas. Ahora cada capa es su losa, apilada de la
  losa hacia arriba en el orden de la lista, con su espesor y su tarea
  (`piso|<ambiente>|<i>`); termina en el 0,00. Una capa sin espesor va
  finita donde le toca. Así el 3D muestra también el orden: en el Balcón de
  Andonaegui la carpeta estaba cargada después del porcelanato y queda
  arriba de él.
- **El aviso de pisos sin planta** pasó a un número rojo en la esquina de
  "Definir pisos" (el porqué en su `title`), que es donde se arregla.
- Se sacaron los textos de ayuda (la pista de abajo, "Qué se ve", "el resto
  del edificio queda insinuado").
- **Planta ↔ 3D con el mismo botón en el mismo lugar**: en la planta, "3D"
  negro con letra blanca abajo a la derecha del dibujo; en el 3D, "2D" en ese
  lugar, que vuelve a la planta de la que se vino (sólo si se vino de una).
  `ui.botonDeVista`. El volver de arriba del 3D va a Plantas (o al Cómputo).
- Un elemento que la página le pasa al visor necesita `key` en él y en sus
  hijos, o React avisa "Each child in a list…" al entrar navegando.

#### Tabiques de hormigón y columnas: Desde NPT y Altura (24/11/2026)

Pedido del usuario: "para el tabique debería poder definir la altura… desde
el nivel de piso terminado y altura"; después: "podría ser siempre desde NPT,
por ejemplo para columnas y alturas".

- **Tabique** (`Viga` con `tabique`): `desde` (m sobre el NPT de la planta,
  puede ser negativo) y `altura` (m). Vacíos, de la losa de abajo al fondo de
  la de arriba, como antes (`medirEstructura`).
- **Columna**: los mismos dos campos, **Desde NPT** y **Altura**, en el editor
  y en el 3D. `Columna.altura` es nuevo; `arriba` (lo de antes: cuánto le
  falta al piso de arriba) se sigue leyendo, pero ya no se escribe: una
  columna que lo tiene muestra la altura que le da, y al escribirle una
  altura se borra. Las seis de Andonaegui quedaron como estaban (−0,05 / 2,80).
- Un tabique o una columna sin losa dibujada encima ni `bajoNpt` llega a la
  altura de piso a techo de la planta (2,65 en Andonaegui), no al piso de
  arriba.

#### El bote de pintura (24/11/2026)

Idea del usuario: "una herramienta tipo bote de pintura que al tocarla en el 2D
se pasa al 3D y se seleccionan las tareas de esa pintada: planchado con
enduido, fijador, látex… los cielorrasos también se pueden pintar". Decisiones
suyas: **un clic pinta esa cara del muro** (no el ambiente entero), **sólo lo
que queda a la vista**, y **las subtareas (enduido, fijador) las carga él** en
Rubros y Tareas.

- **El paquete es la tarea madre con sus subtareas**: se pinta con "Látex en
  muros interiores" y, si tiene de hijas el enduido y el fijador, el cómputo
  les da los mismos m² (`planta-computo.ts` ya lo hacía con el pastinado).
- **Cómo se entra**: el bote al final de las herramientas de Arquitectura abre
  el 3D en **Pintar** (`?modo=pintar`), con el menú de la pintura abierto y
  "Látex en muros interiores" elegida. Se ofrecen las tareas m² del rubro
  Pintura que no son subtareas.
- **Qué deja cada toque** (`lib/planta-pintura.ts`, acción `pintarEnPlanta`):
  - una **cara de muro**: una `CapaDibujada` con espesor 0, desde lo
    revestido hasta `"cielorraso"`, con el tramo de esa cara **en lo que da al
    ambiente tocado** (`carasVisibles` + `puntoEnCara` + `tramoDeCara`). Se
    suma a otra capa de la misma pintura que arranque a la misma altura.
  - un **cielorraso** o **la losa vista desde abajo**: la pintura entre las
    capas del cielorraso del ambiente.
  - un **cajón**: entre las capas del cajón.
  - Tocar otra vez con la misma pintura **despinta**.
- **Lo que tapa la pintura es sólo lo revestido** (tareas del rubro
  Revestimientos que arrancan del piso): un revoque hasta 2,50 es lo que se
  pinta; un porcelanato hasta 2,10 la hace arrancar en 2,10; uno hasta arriba
  no deja nada ("Esa cara está revestida hasta arriba").
- **Lo que se va a pintar se ve antes de tocar** (pedido del usuario: "al
  pasar el mouse debería identificar la cara que se va a pintar"). El modelo
  trae sus **caras pintables** ya calculadas (`modelo.caras`, de
  `carasPintables`): tramo, ambiente, puntas, hacia dónde mira y entre qué
  alturas iría la pintura. Con el mouse encima, el 3D busca la más cercana a
  lo apuntado, del lado que se ve, y la resalta en naranja entre esas alturas
  (en rojo si está revestida hasta arriba); un cielorraso o un cajón se
  resaltan enteros. **Tocar manda esa cara —su tramo—**, y el servidor la
  vuelve a buscar entre las suyas: lo resaltado es lo que se pinta.
- **La lista de pinturas va en el panel de la derecha**; a la izquierda, sólo
  el menú de Capas (plegado). Así no tapa el modelo.
- **Los cantos también se pintan** (pedido del usuario: "esos frentes de muros
  no los toma"): la punta de un muro que termina suelto es una cara pintable,
  con tramo `"a"` o `"b"`. Para no confundir un canto con la cara larga que
  dobla en su punta, la cara elegida tiene que **mirar para el mismo lado que
  lo tocado** (su normal contra la del triángulo).
- **Las subtareas también se ofrecen**, debajo de su pintura y corridas
  (pedido del usuario: "hay paredes que sólo se hace enduido, por ejemplo en
  los fondos de muebles"). Con el látex va su enduido solo; elegido solo, el
  enduido pinta sólo el enduido. Una misma cara con el látex y con el enduido
  solo lo contaría dos veces: es una u otra.
- **Cada pintura, su color** (pedido del usuario: "cada tarea que se pinta es
  un color diferente"). `coloresDePinturas` en `Edificio3D.tsx`: cada una
  arranca en el color que le toca por su id —así no cambia al agregar otra al
  catálogo— y, si ya lo tiene otra de la lista, pasa al siguiente libre: en
  la lista no hay dos iguales (con la paleta de las capas de la planta, de
  diez, el látex interior y el enduido salían del mismo verde). El color está
  en la muestra de la lista, en la piel de pintura del 3D, en el resaltado
  antes de tocar y en el cielorraso o el cajón pintados (el de su última
  pintura; una subtarea sólo si va sola). La piel de pintura y el cajón
  traen su tarea en `Solido.tareas` para eso.
- **Los cajones, su capa y prioridad** (pedido del usuario: "hay un cajón de
  durlock, ¿cómo lo pintaría? en el filtro no se puede seleccionar"). En el
  3D eran de clase `cielorraso` y se apagaban con los cielorrasos, y mirado
  desde arriba el clic le pegaba antes al cielorraso del ambiente, que lo
  tapa. Ahora son clase `cajon`, con la capa de vista **Cajones** (la misma
  de la planta), y al pintar, **si lo primero debajo del mouse es un
  cielorraso y detrás hay un cajón, gana el cajón**: se lo ve a través.
- **El cajón se pinta cara por cara** (pedido del usuario: "quizás sólo se
  pinta el frente y la parte de abajo, los laterales y la parte superior
  no"). `Cajon.pinturas`: cada pintura con sus caras —`"fondo"` o el lado
  `i` del contorno, el que arranca en `puntos[i]`—. Se mide el fondo entero y
  de cada lado lo que no va contra un muro por lo que baja (`bordesLibres`,
  que ahora da cada lado por separado). En el 3D, cada cara pintada es una
  piel de su color (clase `pinturaDeCajon`, con la capa Cajones); el bote
  distingue el fondo (lo tocado mira para abajo) de cada frente (el lado
  que mira para donde mira lo tocado); arriba no se pinta. Un cajón pintado
  entero de antes —la pintura como una capa más— pasa a ir cara por cara, en
  todas, la primera vez que se lo toca con esa pintura.
- **Subcapas y "ver sólo esta"** (pedido del usuario: "si quiero ver sólo los
  cajones, ¿cómo hago?"). En el menú Capas del 3D (`ListaDeCapas`) las
  subcapas van corridas debajo de la suya —Capas debajo de Muros, Cajones
  debajo de Cielorrasos—, y se prenden y apagan solas, aparte de su madre. A
  la derecha de cada una, **ver sólo esa** apaga todas las demás; tocado de
  nuevo vuelve a como estaban. Para eso `poner` (`lib/capas-de-vista.ts`)
  escribe sobre lo guardado en ese momento y no sobre lo del render: varias
  seguidas se pisaban y quedaba sólo la última.
- **El resaltado va en todos los pisos de la planta**: lo que se pinta en una
  planta tipo se pinta en todos sus pisos —siempre fue así, es el mismo
  dibujo—, y ahora se ve antes de tocar.
- **En el 3D la pintura se ve**: una piel de 4 mm, celeste (clase `pintura`,
  con la capa de vista Capas), sobre lo que pinta.
- Pinta la planta: si es la de varios pisos, se ve pintada en todos.
- Probado en Andonaegui (pintar y despintar una cara y el cielorraso del
  Dormitorio Frente): el dibujo quedó igual que antes, sin diferencias.

#### Cajones de cielorraso (23/11/2026)

Pedido del usuario: el durlock puede cubrir todo el ambiente —eso ya estaba,
el cielorraso del ambiente— o ser un **cajón**, como el de una cocina sobre la
mesada, con un frente de 20 cm o más; hay que computar su fondo y también lo
que baja.

- **Modelo** (`Dibujo.cajones: Cajon[]`): su contorno, como un ambiente; la
  altura de su **fondo**; y sus capas, como las de un cielorraso (placa,
  pintura).
- **Cómputo** (`medirCaras` → `cielorrasos` y `cajones`): a cada capa, el
  fondo más **los frentes por lo que baja**. Frentes son los lados que no van
  contra un muro (`bordeLibre`: se mira 6 cm afuera de cada lado, en ocho
  puntos, si hay cuerpo de muro; un lado a medias cuenta a medias). Lo que
  baja va de su techo —el cielorraso del ambiente donde está, si es más alto
  que el fondo, o la losa— al fondo. Donde hay un cajón el cielorraso del
  ambiente no se hace: se le descuenta su fondo. Probado: cocina de 3,00 ×
  2,00; cajón de pared a pared de 0,60 a 2,40 → placa 2,40 (1,80 + 3,00 ×
  0,20) y la pintura de la losa 4,20; uno de 1,20 contra el muro del fondo →
  1,20 (0,72 + 2,40 × 0,20).
- **Herramienta Cajón**: se contornea como un ambiente (clic en la primera
  esquina o Enter para cerrar); el molde trae el fondo —vacío, 20 cm bajo el
  techo de la planta— y las capas. Se dibuja punteado, como un cielorraso en
  un plano, y se edita igual que un ambiente o una losa (puntos, lados, doble
  clic). Su panel: fondo, frente que resulta, capas y las medidas (fondo, m de
  frente, total). En el 3D es un volumen del fondo a su techo.

#### Banquinas (26/11/2026)

El cajón al revés, en el piso: la base de albañilería —ladrillo u hormigón—
sobre la que apoyan los muebles de una cocina o un placard.

- **Modelo** (`Dibujo.banquinas: Banquina[]`, `leerBanquinas`): su contorno,
  como un cajón; su **alto** desde el piso terminado (10 cm si no trae uno que
  sirva); y sus capas. Sin pinturas por cara. Va en el JSON del dibujo: no
  hubo migración.
- **Medida** (`medirCaras` → `banquinas`, `MedidaDeBanquina`): lo de arriba
  (m²), los **frentes** —lo que no va contra un muro, con el mismo
  `bordesLibres` del cajón—, la superficie (arriba + frentes × alto) y el
  volumen (arriba × alto). **No** se le descuenta al piso del ambiente: el
  contrapiso corre por debajo.
- **Cómputo** (`delPlano`, renglón **Banquinas**, uno por tarea y piso): cada
  capa se lleva en la unidad de su tarea, como el muro elige entre m² y m³ —
  `cantidadEnUnidad(cuantoDeBanquina(medida), unidad)`: m³ el volumen, m² la
  superficie, ml los frentes, por unidad una por banquina—. Una en gl cae en
  "no se miden".
- **Herramienta Banquina**: al lado de Cajón, se contornea igual y se edita
  igual (puntos, lados, doble clic, Supr). En la planta va rayada color
  ladrillo, debajo de los cajones. El panel: alto, capas —con Albañilería,
  Mamposterías, Revoques y Contrapisos primero en el desplegable, que ordena y
  no filtra, como el del cajón— y las medidas.
- **3D**: un prisma del 0,00 a su alto, clase `banquina`, con la capa de vista
  **Banquinas** (subcapa de Pisos, prendida al empezar) y su ficha (alto,
  frentes, capas). Se marca el avance (`banquina:<id>` en `marcarEnElPlano`),
  con lo que mide en cada unidad.
- **Las capas ofrecen todo el catálogo que la banquina mide** (m², m³, metros,
  unidades), no sólo lo de m² como el cajón: con eso solo no se podía elegir
  el ladrillo común, que va en m³.
- **Revestimiento por lado** (pedido del usuario: "en alguno de los bordes
  puede llegar a tener colocación de revestimiento… la misma lógica del
  cielorraso"). `Banquina.revestimiento: { tarea, lados } | null`; los lados
  por su lugar en el contorno (el que arranca en `puntos[i]`, como las caras
  del cajón). **Por qué índices y no una marca en cada punto, como el anillo
  de la buña**: los puntos de la banquina los rehacen las herramientas de
  contorno que comparte con el ambiente y el cajón —mover una esquina pone un
  `Punto` nuevo— y la marca se perdería; con índices lo único que los corre es
  sumar o sacar puntos, y eso se arregla en tres funciones de
  `planta-dibujo.ts`: `ladosConPuntoAgregado` (el lado partido queda revestido
  en sus dos mitades), `ladosConPuntoQuitado` (el lado que arrancaba en el
  punto sacado se va; el anterior se queda con lo suyo) y `ladosCorridos`
  (correr un lado, con el escalón de `moverLado`: mismo criterio que
  `anilloCorrido`). El agarre del lado guarda los lados de al agarrarlo.
  - **Medida**: `revestido` (m², lo libre de esos lados por el alto: contra
    un muro no se reviste aunque esté marcado) y `largoRevestido` (m);
    `libres`, lo libre de cada lado.
  - **Cómputo** (`cuantoDelRevestimiento`): m² lo revestido, metros el largo,
    por unidad una banquina con algo revestido; m³ o gl, "no se miden". En el
    mismo renglón Banquinas: si es la misma tarea que una capa, se suman.
  - **Editor**: sección Revestimiento con "Lleva revestimiento" —arranca con
    los lados libres, más de 1 cm—, la tarea (Revestimientos, Zócalos y Pisos
    primero) y "x m² en N lados". En el plano, los lados revestidos con un
    trazo grueso gris azulado; con la banquina elegida, el punto del medio de
    cada lado, corrido hacia adentro como el de la buña, lo prende y apaga.
  - **3D**: una piel de 1 cm en cada lado revestido (clase
    `revestimientoDeBanquina`, con la capa Banquinas), con su tarea para el
    avance; la ficha suma el renglón Revestimiento (tarea y m²).

#### Buña del cielorraso (24/11/2026)

Pedido del usuario: ver dónde hay cielorraso y poder marcarle la **buña** —la
línea de terminación donde el cielorraso termina—, que en un baño va en todo
el perímetro y en un dormitorio puede correrse hacia adentro, por delante de
un placard. Se cotiza por metro lineal, así que se computa.

- **Modelo** (`Ambiente.buna: Buna | null`): la tarea y un **anillo**. El
  anillo en null es el caso común: no guarda forma, **es** el borde del
  cielorraso, y lo sigue si después se corre un muro o se corre ese borde.
  Recién cuando se le corre un lado o se apaga alguno se queda con sus puntos,
  y desde ahí es suyo.
  Cada punto dice si el lado que **arranca** en él lleva buña, así lo apagado
  no se despega de su lado cuando el anillo cambia de forma.
- **Por qué se congela entero y no por lado**: al tocarlo, los cuatro lados
  dejan de seguir al ambiente, no sólo el que se movió. Guardar nada más los
  lados movidos sería más fiel pero mucho más enredado, y "Volver al
  perímetro" alcanza para arrepentirse. El congelado trae además que agregarle
  un punto al contorno del ambiente **no** corre de lugar los lados apagados
  de la buña: ya no salen de ahí. Con índices contra el contorno del ambiente,
  esto fallaba en silencio.
- **Cómputo** (`medirCaras` → `bunas`, `lib/planta-bunas.ts`): la suma de los
  lados prendidos por la escala. Va al renglón **Buñas** del plano, por el
  mismo camino que los zócalos —lo otro que el plano da por largo— y con el
  mismo filtro: si la tarea no se cotiza por metro, cae en "no se miden". Hace
  falta tener la tarea cargada en el catálogo con unidad `ml`.
- **Editar**: tilde "Lleva buña" en la caja Cielorraso del ambiente, con el
  selector de tareas por metro y los metros que va dando. En el plano se
  dibuja ocre, **después de los muros** —que se dibujan llenos de blanco y la
  taparían, porque corre justo sobre la cara—. Se elige aparte del ambiente
  (`seleccion.tipo === "buna"`, con el id del ambiente): el panel sigue siendo
  el del ambiente y lo único que cambia es cuál de los dos anillos se agarra.
  Correr un lado es `moverLado`, el mismo de los ambientes, que recorta las
  esquinas solo; por eso devuelve también `origen` —de qué punto viejo sale
  cada nuevo—, que es lo que deja que cada lado se quede con lo suyo cuando el
  escalón agrega puntos.
- **Prender y apagar un lado**: un punto en el medio de cada lado, **corrido
  hacia adentro** del anillo. Sobre la línea se comía el clic con el que se
  agarra el lado para correrlo.

#### El cielorraso tiene su borde, y se dibuja en su modo (24/11/2026)

El usuario, probando la buña: "no sé qué estoy moviendo… es confuso si muevo
el área o la buña". El anillo de la buña nace encima del contorno del ambiente
y los dos juegos de agarraderas quedan uno sobre otro.

- **Hasta dónde llega el cielorraso** (`Ambiente.contornoCielorraso: Punto[] |
  null`): null —lo normal— es el contorno del ambiente. Con uno propio, el
  durlock muere donde se lo dibujó: el que termina contra el frente de un
  placard. De ahí sale el m² del cómputo (`medirCaras`, menos los cajones),
  que antes era siempre el ambiente entero y computaba placa donde no había.
  Se congela al tocarlo, igual que la buña, y "Que llegue hasta los muros" lo
  devuelve a null.
- **El 3D también usa ese borde** (25/11/2026; el usuario: "el durlock cuando
  lo dibujo me toma toda el área del ambiente"). El cómputo ya lo usaba, pero
  el 3D dibujaba el cielorraso con el contorno del ambiente y las cantidades
  de cada ambiente —las de Avance y la ficha— eran el ambiente entero, sin
  descontar los cajones: la placa de Andonaegui daba 73,84 m² en Avance y
  64 en el cómputo. Ahora el cielorraso del 3D es su borde, y lo que lleva
  se mide como en `medirCaras`: el borde menos el fondo de los cajones.
- **La buña sale de ese borde**, no del ambiente: la buña es el remate del
  borde del cielorraso, así que corrido el cielorraso la buña lo sigue sola y
  el caso del placard se arregla con un solo gesto.
- **Modo cielorraso** (`verCielorraso`, botón "Dibujar el cielorraso" en su
  caja): un velo blanco al 72 % tapa todo lo dibujado hasta ahí y el
  cielorraso, su buña y las agarraderas se dibujan encima. Es más barato y
  más parejo que atenuar cada cosa por su lado. Mientras está puesto, `tocable`
  es "none" para todo el resto del plano —el contorno del ambiente incluido—,
  así lo único que se puede mover es el cielorraso y su buña; tocar el
  cielorraso vuelve a él desde la buña, un clic en el vacío no suelta lo
  elegido (soltarlo apagaría el modo de rebote) y Escape sale del modo antes
  que de la selección.
- **La buña en el 3D** (25/11/2026; el usuario: "cuando pongo buña y voy al
  3D me muestra todo eso"). "Ver en el 3D" desde el cómputo no la encontraba:
  no se dibujaba ni era de ninguna cosa, así que el 3D caía en Ver con lo
  prendido. Ahora cada buña es su cosa (`buna:<ambiente>`, clase `buna`, capa
  de vista **Buñas** debajo de Cielorrasos): un perfil de 2 cm en el borde
  del cielorraso, hacia adentro y a su altura, por los lados que la llevan,
  en ocre como en la planta, con su tarea y su largo. Para eso `anotar`
  acepta lo que sólo tiene largo (antes lo descartaba: nada por metro
  llegaba a Avance). El 3D suma el largo sin redondear; el cómputo lo
  redondea al centímetro por piso (52,66 contra 52,64 ml).
- **Las agarraderas de la buña van en su color** (ocre, `colorDelContorno`) y
  las del cielorraso y el ambiente en naranja: dos anillos encima no se pueden
  distinguir por la forma.

#### El panel de propiedades, más simple (23/11/2026)

Pedido del usuario, con una referencia de otro programa: un panel con
secciones que se pliegan, íconos y dibujos, y poco texto. Las piezas están en
`components/PanelPropiedades.tsx` y son para todo lo que se elige en la planta:

- **Cabecera** (`Encabezado`): una tesela con el color y el ícono de lo que
  es, el nombre, un detalle chico y las acciones como íconos (borrar,
  escuadrar).
- **Secciones** (`Seccion`) con su cuenta (Pila 2, Tramos 6), plegables; la
  de Caras del muro arranca cerrada.
- **Renglones** (`Fila`) en tres columnas fijas —ícono, nombre corto, valor en
  una pastilla gris—: todo baja alineado. Campos en pastilla: `CampoNumero`
  (se escribe en cm y se guarda en m), `SelectorDeTarea` (por rubro),
  `Desplegable`, `Segmentado` (opciones con figura).
- **Dibujos**: `AlturaDeCapa` (el muro de piso a techo con la franja de la
  capa y dos bordes que se arrastran; va en la columna del nombre),
  `Pila` (renglones que se arrastran para reordenar), `MiniPlanta` (la capa
  de cerca en planta, con los muros de fondo; tocar una pieza elige su tramo)
  y `CorteDeMuro` (núcleo al medio, lo de afuera a la izquierda y lo de
  adentro a la derecha, cada capa con su espesor).
- **Medidas** al pie, en tres cajas: de la capa superficie, volumen y largo
  (por su línea media); del muro largo, mampostería sin vanos ni hormigón y su
  volumen.

Hecho para **la capa** (la nueva y la elegida) y **el muro**. El muro muestra
el agarre como cinco figuras del muro en corte con la línea en rojo, y el
zócalo de cada lado con el nombre del ambiente al que da. Elegir una
herramienta de dibujar suelta lo elegido: el panel muestra sólo sus opciones.
**Capas desde el corte del muro** (idea del usuario): arriba del corte,
cada lado dice a qué da ("Pasillo", "Baño") con su "+". El "+" agrega una
capa en esa cara de punta a punta del muro, con lo del molde de la
herramienta Capa, encima de lo que ya tenga, y la abre para definirla.
Tocar una capa dibujada en el corte la marca y abajo aparece con dos
acciones: abrirla, o **quitarla de este muro** (`quitarCapaDelMuro`): sale
de las caras de éste y sigue en los demás —"Borrar capa", en cambio, la borra
en todos—. Si era el único muro que la llevaba, la capa se va. Desde una capa a la que
se llegó así, el ícono de muro de la cabecera vuelve a ese muro. El núcleo
va en gris oscuro, como en la planta, para no confundirse con las capas.

Falta pasar al mismo diseño el ambiente, la abertura y la estructura.

#### Electricidad: las bocas (02/12/2026)
Pedido del usuario: una solapa "como Arquitectura y Estructura, pero para
electricidad", para **computar rápido** las bocas y lo que lleva cada una
(caja, bastidor, módulos, tapa), no para diseñar la instalación. Es el
tercer modo del editor: **Arquitectura | Estructura | Electricidad**, sobre
la misma imagen y escala, con lo de los otros modos atenuado. Va en
`dibujo.electricidad.bocas` (jsonb, sin migración, como la estructura).
Modelo y cuentas en `lib/planta-electricidad.ts`; lo de pantalla en
`components/ElectricidadDeLaPlanta.tsx`.

- **Dos clases de boca.** **Caja en muro**: vive en su muro como una
  abertura (`muroId`, `t`, `lado`), sobre la cara del **cuerpo** del muro
  (`puntoDeBoca`), a una altura desde el NPT **al eje de la caja**, con caja
  rectangular (5×10) o mignon (5×5). Hay alturas de un toque: 0,30 toma, 1,10
  llave, 1,20 mesada, 1,40 tablero, 2,20 aplique. **Centro**: un punto del techo, sin
  muro y sin altura cargada: va al cielorraso suspendido del ambiente donde
  cae y, si no tiene, al techo de la planta. Para el cómputo, las dos son una
  boca.
- **La tarea es el tipo.** Se había pensado en tipos con nombre (TC1, C1)
  como las aberturas; se descartó. Cada boca elige una tarea de Instalación
  Eléctrica por unidad (`tareasDeBoca`), y la tarea es **el armado entero**
  —"Boca de tomacorriente doble · Siglo XXII"—, con su **composición** del
  catálogo: caja, bastidor, módulos, tapa, mano de obra. Así el armado se
  carga una vez, vale para todas las obras, y sus piezas salen solas en el
  **Listado de materiales** y en el pedido "A cotizar" a la casa de
  electricidad ("Del cómputo a una sola cotización"). Decidido con el
  usuario: una tarea por armado y no seis tareas fijas (iluminación,
  tomacorriente, TV, portería, timbre, extractor) con los materiales mandados
  sueltos: un toma doble y uno simple compartirían composición, y era un
  segundo camino al listado, fácil de contar dos veces. Esas seis siguen
  siendo las clases de boca; cada una puede tener varias tareas.
- **Una boca sin tarea es "a definir"**: el chicote que se resuelve después.
  Se dibuja punteada (en rojo, como todo: ver los símbolos), Medidas la cuenta aparte y el pase no la lleva:
  la nombra en los pendientes. Un chicote que ya se sabe qué es (el del
  extractor) es una tarea más, con lo que lleva.
- **El molde guarda la tarea**, como el tipo de muro: se ponen varias
  iguales seguidas. En la ficha, "Ponérsela a las otras N a definir" (de su
  clase: cajas o centros), que nunca pisa una elegida.
- **Con Seleccionar**, la caja se desliza por su muro y pasa a la cara de
  donde se la suelte; el centro se pega a esquinas y guías. Las cajas siguen
  a su muro como las aberturas: no se corren al estirarlo
  (`bocasEnSuLugar`), se reparten al partirlo y se van al borrarlo.
- **Al cómputo** (`delPlano`): un renglón por tarea y por piso, etiqueta
  "Bocas", con cuántas hay. Sólo si la tarea se cotiza por unidad; si no, va
  a "no se pasan".
- **Las bocas pasan solas al guardar la planta** (pedido del usuario, 02/12:
  "si creo un tomacorriente debería ver el rubro electricidad en el cómputo
  con su tarea"). Es una excepción a "Con un botón, no solo al guardar" de
  "Del plano al cómputo", y **sólo para las bocas**: `guardarPlanta` llama a
  `pasarAlComputo(…, soloBocas)`, que se queda con las tareas que el plano
  mide o midió como bocas (`Pase.deBocas`) y no toca el resto. La tarea que
  falta se agrega al cómputo, y con ella el rubro queda activo. Corre si la
  planta tiene bocas o si el cómputo tiene renglones de bocas del plano —se
  pudo haber borrado la última—. Si falla, la planta queda guardada y el
  editor lo avisa (`aviso`).
- **En el 3D**, clase `boca`, roja como en el plano, con su casilla **Electricidad** en
  Filtros (es una capa de vista más, la misma del plano): la caja es su tapa
  apenas salida de la cara, el centro un cuadrado de 10×10 pegado al techo.
  Cada boca anota su tarea por unidad, para marcar avance.
- **Para elegirlas**, cada boca tiene un círculo invisible de 12 px de
  pantalla: el dibujo de una caja son pocos píxeles y no se acertaba.
- **Cada boca lleva su símbolo** (02/12, con la lámina de referencias de
  instalación eléctrica que pasó el usuario): `SIMBOLOS` en
  `lib/planta-electricidad.ts`. En muro: TUG, TUE, llave de 1, 2 y 3 efectos,
  combinación, sensor, aplique (boca de iluminación de pared), pulsador,
  campanilla, extractor, tablero seccional y "caja o chicote" (la boca sin
  símbolo). En techo: boca de iluminación de techo, de piso (va al piso
  terminado, también en el 3D), LED, extractor y sensor. Todo en **rojo**,
  como la lámina, el tablero incluido; una boca a definir, punteada —antes
  iba en gris; el usuario pidió (02/12) que todo lo de electricidad en el
  plano sea rojo, también las líneas de escalón y las cotas—;
  la elegida, con un círculo azul. Se dibujan en un sistema propio —x a lo
  largo del muro, y hacia afuera de la cara— para que queden de pie contra
  su muro gire como gire; con Béziers y no con arcos, que cambian de lado al
  espejarse.
- **El símbolo es cómo se dibuja; la tarea, lo que se computa.** Se eligió
  así y no deducir el símbolo del nombre de la tarea: el nombre es libre y
  la lámina trae alturas propias. Al elegir un símbolo, la altura pasa a la
  de la lámina (TUG 0,30; llave 1,10; pulsador 1,20; TS 1,40; aplique y
  extractor 2,20) y la tarea a la de la última boca de ese símbolo o, si no
  hay, a la única del catálogo cuyo nombre lo nombra (`tareaSugerida`). En
  la ficha, la altura sólo sigue al símbolo si estaba en la del anterior.
  "Ponérsela a las otras a definir" va ahora por símbolo, no por clase. Las
  bocas guardadas antes de los símbolos leen "caja o chicote" (en muro) y
  "boca de techo" (centro).
- **Las cajas se acotan solas** (02/12, pedido del usuario: "que detecte las
  cotas según los bordes de cada muro y que se puedan editar"). Una cadena de
  cotas sobre la cara, afuera del símbolo: del **eje de la caja** a cada borde
  del tramo libre de esa cara (`tramoLibreDeCara` en `lib/planta-trazo.ts`),
  que lo cortan los muros que llegan —como en `carasVisibles`, mirando apenas
  por delante, así la esquina de afuera no corta— y los vanos del propio
  muro. Se ve en vivo con la herramienta (tenue), en la última caja puesta
  (`recienPuesta`, una fila más afuera para no pisarse) y en la elegida. En
  esas dos, **el número se toca y se escribe**: la caja se corre para quedar a
  esa distancia de ese borde (`CotasDeBoca`, con un `foreignObject` escalado
  para que el campo tenga tamaño de pantalla con cualquier zoom).
- **Las cajas superpuestas se escalonan** (02/12, pedido del usuario: "una toma
  a 30 cm y otra a 1 m no se pueden pisar; una tiene que verse más adelante").
  Las de la misma cara a menos de un símbolo una de otra (20 px de pantalla,
  encadenadas) forman un montón: **la más baja contra el muro** y cada una de
  más arriba un escalón más afuera, con una línea punteada hasta su lugar en
  el muro (`escalonesDeBocas`). Es sólo dibujo: la caja sigue donde está. La
  que se está por poner entra en la cuenta, así se ve dónde va a quedar, y
  las cotas de esa cara salen afuera del escalón más alto. Como los símbolos
  son de tamaño de pantalla, lo que se pisa depende del zoom.
- **Una caja se alinea a plomo con otra** (02/12, pedido del usuario: "que
  detecte el centro de la otra para que queden alineadas en vertical"). Al
  ponerla y al arrastrarla, si pasa a menos de 8 px de pantalla del eje de
  otra caja del mismo muro, toma su misma posición (`alineadaConOtras`).
  Cuentan las de las dos caras: la de espalda, en el ambiente de al lado,
  también alinea. Alineadas en la misma cara quedan escalonadas, que es lo
  que muestra que se pegó.
- **Una caja sin tarea cuenta con la de su símbolo** (02/12, pedido del
  usuario: "cada caja va según su tarea: si es tomacorriente o iluminación
  LED, va según su tarea"; "la boca de iluminación va de la mano con la boca
  de electricidad"). `tareaEfectiva`: la elegida o, si no, `tareaSugerida`
  —la del catálogo que nombra al símbolo (TUG → "Toma de electricidad", TS
  → "Tablero de electricidad") y, si ninguna lo nombra, la única "Boca de
  electricidad"/"Boca de luz" (llaves, centros, apliques, LED, pulsador,
  chicote)—. No se graba en el dibujo: se resuelve al leer, en el pase
  (`getPase`), Medidas, el plano, la ficha y el 3D, así una tarea que se
  carga después en el catálogo la toman sola las cajas que ya estaban. En el
  desplegable, la opción vacía dice "<tarea> (por el símbolo)". A definir
  queda sólo la que no tiene ninguna en el catálogo. TV y teléfono todavía
  no tienen símbolo.
- **El armado lo dice cada caja, no la tarea** (02/12, decidido con el
  usuario: "si es boca de electricidad es una caja rectangular, módulo
  tomacorriente simple o doble… todo línea Cambre"; se eligió "en cada caja
  del plano" contra "una tarea por armado en el catálogo"). Cada caja en muro
  guarda sus `modulos` en orden (toma 10 A, toma 20 A, tecla de un punto,
  tecla de combinación, pulsador), hasta 3 en rectangular y 2 en mignon
  (`LUGARES`); sale con los de su símbolo (`modulosDelSimbolo`: TUG una
  toma, 2 efectos dos teclas…), cambiar el símbolo los rehace y achicar la
  caja recorta los de más. Las dibujadas antes leen los de su símbolo. En el
  panel, sección **Armado · Cambre**: un lugar por módulo (× saca), "+ …"
  suma, y abajo lo que lleva entera. `armadoDe`: centro → caja octogonal;
  caja en muro → su caja + con módulos, bastidor, módulos y "Tapa Cambre N
  módulos"; sin módulos, tapa ciega salvo aplique/sensor/campanilla/
  extractor (los cubre el artefacto); el TS nada (es su tarea). Medidas
  muestra **Lo que llevan las cajas** por los pisos.
  **Al pasar** (`armarBocas` en `plantas/actions.ts`, también cuando las
  cantidades no cambiaron) esas piezas van al desglose de la tarea **por
  unidad** —total de cada pieza sobre las bocas de la tarea: 3 tomas simples
  y 1 doble dan 1,25 módulos por unidad—, reemplazando sólo los renglones del
  armado (por material o por nombre, `PIEZAS_DE_ARMADO`); caño, cable y mano
  de obra quedan. Un renglón que ya estaba conserva precio y cotización; uno
  nuevo toma el de la composición del catálogo o el último computado con ese
  material, si no cero. Cada pieza es un material del catálogo buscado por
  nombre (tal cual, o uno único que empiece con él: se puede renombrar a
  "… Cambre Siglo XXII") y **si no está se crea, en "un"**. Guarda con
  `guardarDesgloseDe`. Como el desglose de la obra queda distinto del de
  modelo, la planilla va a avisar "distinto de la composición del catálogo":
  es esperable. Los nombres de bastidor/tapa mignon son supuestos, sin
  confirmar contra el catálogo de Cambre.

#### Del plano al cómputo (22/11/2026)
Botón **Pasar al cómputo** en el listado de Plantas. Lleva lo que el dibujo
mide a la medición de cada tarea (`computo_item_medicion`), y la cantidad de
la tarea sale de ahí como siempre. No hay nada que emparejar: el tipo de un
muro y cada capa **ya son tareas del catálogo**.

Decidido con el usuario:
- **Con un botón, no solo al guardar.** La cantidad de una tarea multiplica
  todos los precios, y un dibujo a medio hacer no tiene por qué moverlos. El
  botón muestra antes, tarea por tarea, lo que tiene hoy y con lo que queda.
- **Un renglón por tarea y por piso** —"Revoque grueso · 2.º piso · Paredes ·
  85,40 m²"—, no uno por cara: la cuenta cara por cara ya se revisa en el
  editor. El `nivel` es el nombre del piso (`nombreDePiso`), así el cuadro
  "Por nivel" los agrupa solo; la `etiqueta` dice de qué parte del dibujo
  sale (Muros, Paredes, Pisos, Cielorrasos). Una planta **sin piso asignado**
  va con su nombre y `unidades` = sus pisos iguales.
- **Lo que vino del plano lleva una marca** (`SignoDelPlano`, la plantita
  azul) al lado de la cantidad en la planilla, y dentro de la medición va
  aparte y **no se edita**: se corrige en el dibujo y se vuelve a pasar.
- **Lo de mano y lo del plano conviven, y se avisa.** Pasar el plano
  reemplaza **sólo** lo que había venido del plano; las vigas pegadas desde
  Excel no se tocan. La cantidad es la suma de las dos cosas. Si una tarea
  tiene de las dos, la marca va en ámbar y la medición lo dice: puede estar
  contada dos veces, y cuál sobra lo sabe quien computa.

Cómo está hecho:
- **Columna `origen`** en `computo_item_medicion` (`mano` | `plano`). Texto y
  no booleano: puede haber una tercera fuente. `guardarMedicionDe` borra y
  reescribe sólo lo de mano, y suma lo del plano a la cantidad.
- **`lib/planta-computo.ts`** (puro): `delPlano()` arma los renglones y
  `compararConComputo()` dice qué cambia. La unidad manda: en **m²** va la
  superficie; en **m³**, espesor × superficie (con un espesor único el renglón
  muestra la cuenta; una capa sin espesor queda en cero, a la vista); en otra
  unidad —ml, u— **no se pasa** y se avisa. Vale la unidad que la tarea tiene
  en el cómputo de la obra antes que la del catálogo.
- **`lib/pase-al-computo.ts`** (servidor): junta plantas, pisos, cómputo y
  catálogo. Lo usan la vista previa, el pase —que **rehace los números** y no
  toma los del navegador— y el cómputo.
- **Lo del plano que se borra es sólo lo de las tareas que se reescriben**
  (03/12/2026). El armado de las cajas (`c44077c`, 02/12) necesitó el item
  de todas las tareas del pase, y con eso se amplió también qué renglones del
  plano se borraban, mientras sólo se reescribían los que cambiaban. Como
  guardar una planta con bocas pasa **sólo las bocas**, cada guardado se
  llevaba la medición del plano de toda la estructura (en Andonaegui:
  columnas, losa, tabiques y vigas quedaron con su cantidad y sin renglones).
  Lo de mano no se tocó, y lo perdido sale del dibujo: se recupera pasando el
  plano de nuevo.
- **La medición se lee de a páginas** (`todasLasFilas`, `lib/paginar.ts`).
  Supabase da como mucho mil filas por consulta y corta sin error. Una obra
  grande pasa ese número en `computo_item_medicion`, y lo cortado se veía
  como si no existiera: tareas medidas con "Medir", el cuadro "Por nivel"
  sumando una parte, el avance sin reconocer lo del plano y —lo peor— el pase
  sin borrar los renglones viejos que quedaban afuera, con la medición dos
  veces. Las cuatro consultas van de a mil, con un orden que termina en el
  id: con empates, dos páginas pueden repetir una fila y saltearse otra.
- **`pasarAlComputo`** agrega al cómputo las tareas que faltan (con
  `alternarTarea`, o sea con su desglose de modelo) y crea el cómputo si la
  obra no tenía. Escribe los renglones nuevos **antes** de borrar los viejos:
  si falla en el medio quedan de más, que se ve, y no de menos.
- **Una tarea que el plano dejó de medir** y no tiene nada a mano queda en
  **cero**: su cantidad había salido del dibujo. Una que tenía la cantidad
  **escrita a mano, sin medición**, la pierde al pasar; la vista previa lo
  dice en la fila.
- **El cómputo avisa si el dibujo cambió** después del último pase: compara
  lo guardado como del plano con lo que el plano mide ahora (no hay fecha de
  pase que mantener). Sólo si alguna vez se pasó: una obra que no usa el plano
  no paga esa cuenta ni ve el aviso.
- Cada piso se mide con **su** altura de piso a piso, porque de ahí cuelga la
  estructura que le saca lugar al muro: dos pisos de la misma planta con
  distinta altura dan distinta mampostería.

**El hormigón** (23/11/2026) va por el mismo pase, **pieza por pieza**: un
renglón por columna, viga y losa, con su nombre de etiqueta (C01, V03), que
es como se computa una estructura y se controla contra su planilla.
- **Cada pieza lleva su tarea** (`tarea` en `Columna`, `Viga`, `Losa`, en el
  jsonb, sin migración), como un muro lleva su tipo. Columnas y vigas eligen
  entre las tareas en m³; una losa también entre las de m², que es como se
  cotiza la de viguetas. Sin tarea, la pieza no se pasa y la vista previa la
  cuenta como pendiente.
- **El molde arranca con una tarea sugerida**: la del catálogo cuyo nombre
  dice "columna", "viga" o "losa maciza", en m³ y de Estructuras
  (`tareaSugerida`). Así la primera pieza ya sale con tarea; si la obra usa
  otra se cambia en el molde una vez. En la pieza elegida, **"Ponérsela a las
  N columnas sin tarea"**, igual que con los muros: casi todas las piezas de
  una clase son la misma tarea, y elegirla una por una es trabajo sin
  decisión. Sólo toca las que no tienen.
- **La cuenta del renglón**: ancho × alto × largo (`prisma`) si la pieza no
  le cede nada a otra; si cedió un nudo —la viga que entra en la columna o
  que cubre la losa—, su volumen ya descontado (`directo`, con seis
  decimales), porque las tres medidas darían la pieza entera y el nudo se
  contaría dos veces. Una losa maciza va espesor × superficie (`superficie`).
- **Las metálicas no se pasan**: se cotizan en kg y el plano todavía no sabe
  cuánto pesa el metro de cada perfil. La vista previa lo dice.
- **El nivel de una pieza es el piso de su planta**: la estructura dibujada en
  la planta del 1.º piso es la que sostiene el 2.º, pero va con "1.º piso",
  igual que los muros de esa planta. Andonaegui la nombra "sobre 1.º" en su
  planilla de Excel: si hace falta que coincidan, es una etiqueta.

**La mano de obra del hormigón, por m² de losa** (03/12/2026, pedido del
usuario: "tengo cotizado la mano de obra por m² y en el cómputo está el
hormigón por m³"). El contratista cobra la estructura por **m² de losa en
planta**, con columnas y vigas incluidas en ese precio (decidido con el
usuario, frente a m² de encofrado o de superficie cubierta). Se arma con lo que
ya había: la mano de obra es una tarea en m² **subtarea de la del hormigón de
losa**. Lo que cambió es que una pieza de estructura mide a cada subtarea **en
su propia unidad** (`agregarPieza` en `delPlano`): la losa da su volumen a la
madre en m³ y su superficie —el polígono entero, sin descontar nada— a la hija
en m². Antes la hija copiaba el renglón de la madre y, como m² no mide lo
mismo que m³, no se pasaba. Colgada de una columna o una viga, la subtarea en
m² no tiene qué medir y se avisa como "no se mide". El 3D ya le daba a la losa
superficie y volumen, así que el avance no cambió. Si el desglose del hormigón
traía mano de obra por m³, hay que sacarla de ahí para no pagarla dos veces.

- **Cómo dibujar la losa para que los m² den** (pregunta del usuario: "si la
  superpongo a la viga, ¿se duplica?"). No: la losa le gana a la viga y la
  viga cede lo tapado, así que los m³ totales son los mismos (paño de control
  4,00 × 3,00: 2,481 m³ con la losa al eje o encima de la viga). Lo que cambia
  son los m²: 11,17 hasta la cara interior, 12,00 al eje, 12,85 hasta la cara
  exterior. Dibujarla **hasta la cara interior** además deja a la viga "sin
  losa encima", y su cara de arriba baja al fondo de losa de la planta. Se
  dibuja encima de las vigas de borde y, entre dos losas, que se encuentren en
  el eje: **losa contra losa no se descuenta**, y superponerlas sí duplica.
- **En el 3D, cada pieza se dibuja sin lo que le ganan las otras** (el
  usuario: "si superpongo la losa con la viga queda todo superpuesto, se ve
  desprolijo"; después, lo mismo con las columnas). Dibujadas enteras, sus
  caras caían en el mismo plano y se veían a rayas. Ahora el dibujo sigue la
  misma prioridad que el hormigón (`medirEstructura`): la **losa** sin las
  columnas y los tabiques; la **viga** sin las columnas, los tabiques, las
  losas y el nudo con una viga dibujada antes; el **tabique** sin las columnas
  y los tabiques de antes; la columna y la metálica, enteras.
  `sinLoQueLeGanan` (en `planta-estructura.ts`) corta la altura de la pieza en
  tramos donde otra empieza o termina y en cada tramo le resta la huella de
  las que lo ocupan (`restar`: un convexo menos un polígono cualquiera, en
  pedazos convexos; lo cóncavo, como una losa en L, se corta en triángulos).
  Lo que nada pisa va entero y sin partir. Los pedazos son del mismo grupo de
  aristas, así que se leen como una sola pieza. Sirve también para la viga
  invertida del borde de un balcón con la losa más baja: arranca sobre la
  losa en vez de cruzarla. Sólo cambia el dibujo, y se controló así: en
  Andonaegui, el volumen dibujado de cada una de las 25 piezas es el
  hormigón que dice su ficha, y dentro de cada planta no queda ningún par de
  piezas que se pise.
- **Los tabiques, también en m²** (el del núcleo del ascensor "no tiene losa,
  en los bordes está separado de la estructura"): no entran en el m² de losa,
  así que su mano de obra cuelga de la tarea del tabique. Un tabique ahora se
  mide en m³ y también en m², y la unidad de la tarea elige. Los m² son el
  **volumen neto sobre el espesor**, no largo × alto: el largo de un tabique
  está estirado hasta la esquina, y en un núcleo de cuatro las esquinas iban
  dos veces (2,00 × 2,00 a ejes, 2,60 de alto: 20,80 m², no 22,36). El 3D le
  da al tabique esa misma superficie, para el avance.
- **La escalera** (hecha el 17/12/2026, ver "Herramienta Escalera" al final):
  donde está no hay losa, así que no suma m² de losa. El contratista la cobra
  por **m² de proyección en planta**, tramos y descansos.
- **El encofrado, común y visto, en m²** (el usuario: en las caras que quedan
  de hormigón visto "se contempla un fenólico para el encofrado que es negro
  que permite que quede mejor la superficie"; decidió que se computen los dos,
  y que lo visto se marque en el plano). `lib/planta-encofrado.ts` mide la
  superficie contra el molde: los costados de cada pieza, de abajo hacia
  arriba, y el fondo de losas y vigas; no la cara de arriba ni el pie de
  columnas y tabiques. Lo que toca otro hormigón no va —se mira un punto 5 mm
  afuera de cada celda de la cara—, así que no depende de quién se queda con
  el nudo: es la cáscara de todo el hormigón junto. Quién se queda con una
  cara compartida en el mismo plano sí sigue la prioridad (columna, tabique,
  losa, viga); el canto de la losa al ras de la viga de borde es de la losa,
  y es visto si cualquiera de las dos lo marcó.
  Cada pieza guarda `vistas` (números de lado de su huella: la columna 0 a 3
  desde arriba en el sentido del reloj, la viga 0 y 2 los costados y 1 y 3 las
  puntas, la losa el borde `i` del punto `i` al siguiente) y la viga y la losa
  `fondoVisto`. El `visto: true` de antes de una columna se lee como sus
  cuatro lados, y el revoque mira ahora si es visto **el lado que da al
  muro**. En el editor, con la pieza elegida, un círculo afuera de cada lado
  lo marca; lo visto se dibuja con un trazo verde azulado. Los lados de la
  losa siguen pegados a su borde al sumarle, sacarle o correrle un punto.
  Las tareas se eligen **una vez por planta** (`Estructura.encofrado` y
  `encofradoVisto`, en m²; en Planta → Encofrado), y pasan un renglón por
  pieza. Si el encofrado común estaba dentro del precio del m³, hay que
  sacarlo de ese desglose. Controlado con cuentas a mano (columna sola, losa
  sola, losa con columna, viga de borde) y en Andonaegui: 143,22 m² en la
  planta tipo, y la L02 cuadra lado por lado (25,31 de fondo; el canto que da
  a la L01 es sólo los 5 cm que la L02 baja más, sin los frentes de C03 y
  C04, que son de ellas).

No va todavía: lo que se mide por perímetro (zócalos) y las aberturas por
unidad.

### Contratistas y proveedores (el catálogo)
Proveedores, contratistas y "varios" viven en una sola tabla (`proveedores`)
separada por `tipo`, y el catálogo es **uno solo para todas las obras**: el mismo
plomero sirve en dos edificios. Hasta ahora se creaban al vuelo desde el
formulario de un gasto o una cotización y no había forma de tocarlos: un nombre
mal escrito quedaba así para siempre.

Se editan en **Presupuestos → Contratistas**
(`presupuestos/contratistas`). El botón está al lado de "Nueva cotización"
porque es ahí donde uno se da cuenta de que el nombre está mal: al ir a cargar.
Se guardan **nombre y apellido** (el mismo campo `nombre` de siempre, que es como
figura en los desplegables) y **teléfono**. Se probó agregar un campo "contacto"
aparte y se sacó: en un contratista el nombre ya es el de la persona, así que
repetía el mismo dato.

La pantalla entra por una obra pero edita el catálogo entero, así que lo dice
arriba y muestra, de cada uno, el uso **en esta obra** (cotizaciones y gastos)
aparte del de las demás. Son dos preguntas distintas: "¿con este trabajé acá?" y
"¿por qué no me deja borrarlo?". Sólo se puede eliminar el que no tiene nada
cargado en ninguna obra; las dos claves foráneas son `on delete restrict`.

Ojo con el RLS: **agregar lo puede hacer cualquiera** (la política
`proveedores_insert` estaba abierta desde siempre, porque el form de gastos lo
necesitaba), pero **modificar y borrar son de admin**. Un update bloqueado por
RLS no da error: no toca ninguna fila y parece que guardó. Por eso las acciones
piden `.select()` y avisan si no volvió nada.

No se puede cambiar el `tipo` desde acá, y es a propósito: el trigger
`chequear_presupuesto_coherente` exige que la mano de obra la cotice un
contratista, pero corre al escribir el **presupuesto**, no al cambiar el
proveedor. Mover un contratista a proveedor dejaría sus cotizaciones
inconsistentes y la base recién lo rechazaría en la próxima edición de cada una.

### Certificados de obra (16/12/2026)
El certificado es lo que une **Avances** con **Gastos**: cuánto del trabajo de
un contratista se reconoce en un período y, por lo tanto, cuánto se le debe.
Se arma desde la ficha del contratista (sección "Sus certificados", sólo si
tiene mano de obra cotizada y aprobada), y se paga desde Gastos con el vínculo
puesto. Pantalla: `obras/<obra>/certificados/<id>`.

**Qué es un certificado.** Uno por contratista y período, numerados correlativos
por contratista dentro de la obra (`certificados`). Lleva un renglón por cada
rubro en que el contratista tiene cotizada **mano de obra** (o "mano de obra y
materiales") aprobada (`certificado_rubros`). Los materiales sueltos no se
certifican: se pagan contra factura como siempre.

**Cada renglón** guarda lo cotizado, el % certificado antes, el % de este
período y lo que **Avances decía** a la fecha de cierre (`avance_cargado`).
Se propone certificar Avances − lo ya certificado, pero se puede cambiar: el
que certifica es el admin, no la planilla. Cuando el acumulado no coincide con
Avances se ve en rojo, para que la diferencia sea una decisión y no un
descuido. Monto = cotizado × % del período. El cotizado es la suma de las
cotizaciones aprobadas del rubro al momento de armarlo.

**Descuentos.**
- **Fondo de reparo**: % del bruto, 0 por defecto; el nuevo copia el del
  certificado anterior del mismo contratista.
- **Anticipo**: lo pagado al contratista **sin certificado** (gastos de los
  tipos que se certifican, no anulados, con `certificado_id` nulo) menos lo ya
  descontado en otros certificados. Al crear se propone descontar todo lo que
  entra. Si se baja un % y el anticipo queda más grande que el certificado, se
  guarda recortado (es lo que ya muestra la vista previa) en vez de dar error.
- Los descuentos se reparten entre los renglones en proporción al bruto, y el
  último absorbe el redondeo, para que "falta pagar" por rubro sume exacto el
  total. Cuentas en `lib/certificados-calculo.ts` (sin base, se pueden probar
  sueltas).

**Estados.** Borrador → Aprobado; "pagado" no es un estado: sale de los gastos
vinculados (Sin pagar / Pagado en parte / Pagado). Sólo hay un borrador por
contratista a la vez: "Nuevo certificado" lleva al que ya existe. Aprobado
queda **fijo en la base** (triggers `chequear_certificado_fijo`,
`chequear_renglon_fijo`, `chequear_certificado_no_se_borra`): no se edita
ni se borra; vuelve a borrador sólo si no tiene pagos. Borrar la obra entera sí
arrastra sus certificados.

**El pago.** En un certificado aprobado cada renglón tiene **Pagar**, que abre
Gastos → nuevo con `?certificado=&rubro=`: contratista, rubro, tipo, concepto
"Certificado N.° X" y lo que falta de ese rubro ya puestos (en pesos). Se puede
pagar en partes. El gasto guarda `gastos.certificado_id` y el trigger
`chequear_pago_de_certificado` exige que el certificado sea de la misma obra y
contratista y esté aprobado. El detalle del gasto muestra qué certificado paga.
Si se borra el certificado (sólo posible en borrador, o sea sin pagos) el FK
queda en nulo.

**Permisos.** Crear, editar, aprobar y borrar: admin. Leer: quien ve la obra.

**Afuera por ahora**, a propósito: certificar por tarea en vez de por rubro, y
certificados de materiales. El ajuste por CAC ya está (ver "Forma de pago:
por avance o por cuota, con CAC").

**Tipos.** `lib/database.types.ts` tiene las tablas nuevas escritas a mano y
comparadas columna por columna con la base. Regenerar el archivo entero con el
CLI actual (2.109) **rompe Plantas**: cambia `Json` en los insert
(`NonNullable<Json>`) y `plantas/actions.ts` deja de compilar. Si algún día
se regenera, arreglar eso primero.

### Remitos, depósitos y traslados: de la factura a la obra (16/12/2026)

Pedido: al cargar un gasto se cargan la factura y los materiales, pero faltaba
el remito de entrega —de esa factura, qué entró y qué quedó pendiente— y la
trazabilidad de lo que se compra, se recibe y queda en un depósito antes de ir
a la obra (los artefactos sanitarios, por ejemplo). Migración
`20261216190000_remitos_y_depositos`, aplicada.

- **Remitos de toda compra.** Los retiros del acopio pasaron a ser los remitos
  de cualquier compra de materiales; la tabla sigue siendo `acopio_retiros`
  (con `acopio_retiro_items`) para no mover lo cargado, y ahora lleva
  `numero`, `deposito_id` (null = la obra), el archivo (Drive, carpeta
  "Remitos / mes") y `automatico`. Pantallas en `/gastos/<id>/remitos/nuevo` y
  `/remitos/<id>/editar` (`RemitoForm`, `ItemsDeMaterial` con `sinPrecio`
  salvo en un acopio). El nuevo arranca con lo que falta llegar.
- **Al cargar la compra** (`GastoForm`, bloque *Estado de la compra*, arriba
  del detalle): "Entregado" (con *Lugar de entrega*: en obra o un depósito)
  crea un remito `automatico` con todo el detalle y la fecha del gasto, que se
  rehace cada vez que se guarda el gasto; "Entrega parcial" guarda y lleva a
  cargar el remito; "Pendiente de entrega" no crea nada.
- **Lugar de entrega nuevo** (`LugarDeEntrega`, `lib/depositos.ts`): en el
  gasto y en el remito, "Nuevo lugar de entrega…" pide nombre y dirección y lo
  agrega a los depósitos al guardar (si ya existe con ese nombre, usa ése).
  Con remitos cargados a mano el campo no se ofrece y no se tocan
  (`guardarEntrega` en gastos/actions.ts). Editar un remito automático lo
  vuelve manual. Un acopio no lleva automático.
- **Lo ya cargado**: la migración dio por entregadas en la obra, el día de la
  compra, todas las compras de materiales anteriores que no eran acopio.
- **Depósitos** (`depositos`): uno para todas las obras, los carga el admin
  (solapa Entregas). Lo guardado sigue siendo de la obra que lo pagó. No se
  puede borrar uno con entregas.
- **Traslados** (`traslados`, `traslado_items`): del depósito a la obra; cada
  renglón dice de qué compra sale (`gasto_id`), así todo lo que entra se sigue
  hasta su factura. No se puede llevar más de lo que hay. Se borran, no se
  editan.
- **Cuentas** (`lib/entregas-calculo.ts`, puro): por compra y material,
  pendiente = comprado − remitos (nunca menos de cero; en un acopio sin detalle
  no hay pendiente), en depósito = remitos ahí − traslados desde ahí, en obra =
  remitos a la obra + traslados. Lectura en `lib/entregas.ts`.
- **Dónde se marca lo que llegó**: Materiales → **Estado de entregas** →
  *Pendiente de entrega*, una tarjeta por compra (`LlegadaDeCompra`): se
  tilda lo que llegó (al tildar, *Llegó* trae lo que faltaba y se puede bajar),
  se elige la fecha y "Guardar lo que llegó" (`recibirMarcado`) arma un remito
  en la obra con eso; lo no tildado sigue pendiente. En un acopio el remito va
  sin precio y toma el del acopio. "Cargar remito" queda para número, foto o
  depósito. El pendiente en rojo del Resumen lleva ahí. Las tablas de columnas
  fijas llevan la clase `tabla-fija` (celular.css las deja como tabla).
- **Resumen**: sin título de sección; cada rubro con su nombre a la izquierda
  y las cifras a la derecha; cada material se abre para ver sus compras
  (`MaterialDesplegable`), con columnas de ancho fijo iguales en todos.
- **Dónde se ve**: la ficha del gasto tiene *Entregas* (comprado, en obra, en
  depósito, pendiente, y cada remito o traslado con su foto); Materiales tiene
  la solapa **Entregas** (pendiente de entrega con "Cargar remito", en
  depósito con "Llevar a obra", traslados, depósitos); el Resumen cambió la
  columna Compras por En obra, En depósito (sólo si hay algo) y Pendiente.
- Afuera por ahora: los remitos no aparecen en la solapa Archivo ni en el
  reordenamiento de Drive; una vista de un depósito con lo de todas las obras.

### Superficies: venta, construcción y lote en la planta (16/12/2026)

Pedido: sin modelar todo el 3D, sacar rápido los m² de obra, de venta y del
lote marcando áreas en la planta, cada una en su capa para que no se pisen.

- El modo "Venta" del editor pasó a llamarse **Superficies**, y su grupo de
  herramientas trae **Venta** (la de siempre: tipo, unidad, porcentaje),
  **Construcción** (con tipo; la descubierta no suma a obra) y **Lote**.
  Cochera y Repetir unidad siguen ahí.
- Cada superficie del dibujo guarda su `clase` (`venta` | `obra` | `lote`);
  un dibujo de antes, sin clase, es de venta. No hubo migración del dibujo.
- En la planta, cada clase tiene su capa (`supVenta`, `supObra`, `supLote`
  en lib/capas-de-vista.ts, prendidas al empezar) y su color: venta por tipo,
  construcción violeta punteado, lote verde punteado. La que se está dibujando
  se ve siempre. Se apilan lote abajo, venta arriba.
- Cuentas (lib/planta-superficies.ts, `medirSuperficies`):
  - venta: sólo las de venta, por su porcentaje, × pisos iguales;
  - obra: si la planta tiene alguna de construcción, cubierta + semicubierta
    de ésas; si no, de las de venta como antes (`obraDesde` dice cuál);
  - lote: no se multiplica por los pisos, el terreno es uno.
- En la obra: `sup_construccion_plantas_m2` y `sup_venta_plantas_m2` se leen
  cada una por su lado (el edificio puede tener construcción dibujada y la
  venta a mano; Datos de obra muestra cada campo como corresponda).
  `sup_lote_plantas_m2` (migración
  `20261216180000_superficie_del_lote_desde_las_plantas`) reemplaza a
  `lote_superficie_m2` sin borrarla: `superficieDelLote()` en
  lib/superficies.ts, usada en Lote, Estado, Beneficio y Resumen. Una planta
  con sólo el lote no cuenta como piso del edificio.
- Las unidades funcionales y el 3D usan sólo las de venta.

### Forma de pago: por avance o por cuota, con CAC (16/12/2026)
Pedido del usuario: a un contratista se le paga **por certificado de avance
físico** o **en cuotas fijas** (en 3 De Febrero, semanas de $1.300.000 y
después $1.500.000), y cualquiera de las dos puede ajustarse por **CAC desde un
mes base**. Cuentas en `lib/forma-de-pago.ts` (puras, probadas sueltas);
lectura en `lib/contratos.ts`. Migración
`20261216170000_forma_de_pago_y_cac_en_contratos`.

**Va en la cotización, no en el contratista** (lo eligió el usuario): un
mismo contratista puede tener un rubro por avance y otro por cuota. Columnas en
`presupuestos`: `pago_modalidad` (Avance / Cuota, default Avance: todo lo
anterior sigue igual), `cuota_cada` (Semanal / Quincenal / Mensual),
`cac_ajusta`, `cac_mes_base` (primer día del mes) y `cac_cada_meses`
(1, 2, 3, 6; null = en cada pago o certificado). Se edita en
`presupuestos/<id>/pago`, que se abre desde la columna **Pago** de "Sus
cotizaciones" en la ficha del contratista (sólo admin).

**Por cuota no hay certificado** (decisión del usuario: opción A). Cada cuota
es un gasto común de mano de obra del contratista en ese rubro, y cuentan
también los que ya estaban cargados antes de elegir la modalidad. La cuota va
en **tramos** (`presupuesto_cuotas`: desde qué día rige y cuánto), porque se
**renegocia** (el usuario lo confirmó: el paso a 1.500.000 fue renegociado, no
CAC). Cada tramo tiene su propio mes base (null = el de la cotización): un
monto renegociado está en pesos de cuando se acordó. En la ficha, "Sus cuotas":
cuota de hoy (con CAC), pagado, **% pagado del contrato contra % de avance**
—el avance es sólo una referencia, no frena nada— y la diferencia en pesos de
hoy ("Adelantado" en rojo si se le pagó por delante de lo hecho, "Atrasado" en
verde). **Pagar cuota** abre el gasto con contratista, rubro, tipo, la cuota
de hoy y el concepto "Semana N" (N = sus pagos en ese rubro + 1), y al guardar
vuelve a la ficha. Esos gastos **no son anticipos**: `anticipoDisponible`
excluye los rubros por cuota, y `renglonesPropuestos` sólo certifica los de
avance.

**CAC, siempre contra el mes base**, nunca encadenado: factor = índice del mes
que toca / índice del mes base. El mes que toca es el del pago o del cierre del
certificado; con "cada N meses", el último aniversario del mes base
(`mesDelAjuste`: base enero trimestral → abril, julio…). Si ese índice todavía
no salió, el último publicado (`indiceDelMes`, lo mismo que el cómputo). Usa la
misma tabla `indices_cac` del cómputo. Para comparar pagado contra avance con
CAC, cada pago se lleva al mes base dividiéndolo por su factor (un peso de
enero no vale uno de junio).

**En el certificado por avance**, cada renglón guarda `cac_factor` y
`cac_mes`: bruto = cotizado × % × factor. Si el rubro suma varias
cotizaciones con ajustes distintos, el factor se pondera por lo cotizado
(`factorDeRenglon`). Se recalcula al guardar el borrador (con la fecha de
cierre) y queda fijo al aprobar (el trigger de renglones ya lo cuida). La
columna CAC aparece sólo si algún renglón tiene factor distinto de 1.

**Bordes que quedaron así, a propósito**: dos cotizaciones por cuota en el
mismo rubro se suman y la cuota y el CAC salen de la más nueva; una cotización
en dólares por cuota no tiene sentido y no se frena.

### IVA y crédito fiscal
El monto del gasto es el **total con IVA adentro**. El comprobante define si hay
crédito: **Factura A** discrimina IVA (da crédito), **B** lo tiene incluido pero
no computable, **C** sin IVA, **Sin factura** efectivo. El IVA se saca hacia
atrás (neto = total / (1+alícuota)), no es el 21% del total. La columna `iva` en
la base es generada (0 salvo factura A). **El crédito fiscal es de la empresa
cuyo CUIT está en la factura** (`empresa_factura_id`), que puede NO ser la que
pagó — es un dato propio, arranca en la pagadora. Economía muestra el total y
una columna por empresa en el balance.

### Gastos administrativos
Cuarto tipo de gasto, al lado de Materiales, Mano de obra y Ajuste de saldo. Es
para lo que la obra paga pero no compra ni contrata: impuestos del terreno (ABL),
honorarios de agrimensor, tasas municipales. Se cargan en el rubro **Impuestos**
(está en el catálogo, inactivo hasta que se lo marque). Diferencias con un gasto
normal: el **gasto** no está atado a los flags del rubro
(`usa_materiales`/`usa_mano_obra`) — se puede cargar en cualquiera. En todo
lo demás es un gasto común: se reparte entre las socias, suma al total y al
balance, y **puede llevar Factura A con IVA/crédito fiscal** como el resto. El
"proveedor" de estos gastos va en una tercera categoría, **Varios** (junto a
Proveedor y Contratista); ahí se cargan los ABL, AFIP, agrimensores, etc.
Economía lo muestra como una tercera fila en "En qué se gastó", pero sólo si la
obra tiene alguno.

**También se cotiza** (08/10/2026). Al principio no: "un impuesto se paga, no
se contrata ni se presupuesta". Para un impuesto sigue siendo cierto, pero no
para un honorario profesional —una gestoría municipal pasa su presupuesto antes
de empezar, igual que un contratista—, y esa cotización había que forzarla como
"Mano de obra y materiales". Ahora es el cuarto tipo de cotización, con su
casilla `rubros.usa_administrativo` (apagada por defecto) y su bloque en la
solapa. Lo cotiza **cualquiera**: el trigger `chequear_presupuesto_coherente`
sólo exige contratista para la mano de obra y proveedor para los materiales, y
un tipo que no nombra pasa derecho —un honorario lo factura una gestoría
cargada como contratista, un agrimensor cargado en "Varios" o un estudio
cargado como proveedor—. En el formulario eso se ve en que el desplegable
ofrece las tres categorías y el rótulo pasa a "Quién lo cotiza".

### Gastos entre las socias
Un gasto común lo puede poner **una socia, todas en partes iguales, o el dinero
en cuenta**. "Entre las socias (partes iguales)" es una opción más del
desplegable "Empresa que pagó": guarda `gastos.compartido = true` y deja
`empresa_pagadora_id` en null, igual que el pago compartido del lote. El
centinela del desplegable es `GASTO_COMPARTIDO` en `lib/reparto.ts` (el módulo
puro que comparten el form cliente y el server action).

El balance (`obra_balance`) le acredita a cada socia **la misma parte** de lo que
salió de los bolsillos (`monto - monto_caja`), sin mirar el porcentaje. Con
socias 50/50 los saldos no se mueven; con 60/40 la del 40 queda poniendo de más y
aparece en la liquidación —que es lo correcto: puso más de lo que le tocaba—. Lo
que se sigue repartiendo por porcentaje es el gasto (`le_corresponde`): eso no
cambió.

Tres bordes que ya están resueltos: no aplica al **ajuste de saldo** (ese va de
una socia puntual a otra); si la cuenta cubre el gasto entero **no queda
compartido**, porque no lo puso nadie de su bolsillo; y la **factura sigue siendo
de una sola empresa** —el crédito fiscal no se divide—, así que el titular hay
que elegirlo a mano en vez de heredarlo de la pagadora, que no existe.

Ese titular manda también en la columna **Facturado** del balance: un gasto
compartido con factura a nombre de una socia se le atribuye **entero** a ella,
no la mitad a cada una. La plata se sigue partiendo al medio; lo que no se parte
es el comprobante.

### Lote (la compra del terreno)
El terreno se lleva **aparte** de los gastos de construcción: es una compra de
inmueble en dólares, y su valor no debe inflar el m² de obra. Decisión de diseño
tomada con el usuario: el lote NO pasa por `gastos` ni por el balance entre
socias (queda fuera de la liquidación; si una socia pone más del terreno, esa
diferencia se lleva por afuera por ahora). Vive en columnas de la obra
(`lote_valor_usd`, `lote_superficie_m2`, `lote_vendedor`, `lote_detalle`) más una
tabla `lote_pagos`. Una obra, un lote.

Cada pago tiene una `categoria`: **Compra** abona el valor del lote (baja el
saldo), y Escribanía/Sellos/Comisión/Otro son gastos administrativos de la
operación (aparte del saldo). La categoría es lo único que decide de qué lado
cae un pago: una comisión cargada como "Compra" abona el terreno y no aparece en
administrativos —pasó con una comisión inmobiliaria, y desde afuera parece un
error de suma—. Los montos se guardan en su moneda (`monto` + `moneda`); la
conversión a USD se hace **en la lectura** con `getConvertidor` (al dólar de la
fecha de cada pago), no se persiste. Todo se mide en dólares porque así se compra
un inmueble.

La vista Lote (solapa bajo Economía) muestra valor lote / pago a la fecha /
saldo pendiente / gastos administrativos / total abonado por lote / incidencia
de lote (US$ por m² de venta). "Gastado en construcción" e "Inversión total
(lote + construcción)" se sacaron de este panel: esa pregunta —cuánto sale el
desarrollo entero— ya la contesta el pie de la torta de Economía/Dólares (más
abajo, "inversión total = obra + lote"), y repetida acá con otro nombre
("desembolsado") confundía más de lo que aclaraba.

**Qué se edita dónde.** La solapa Lote quedó para lo que se consulta y lo que
pasa todos los meses: los números, el reparto y los pagos. Lo demás se fue:

- La **ficha del terreno** se edita en **Editar obra → Datos lote** (esa pantalla
  tiene dos solapas: *Datos obra* y *Datos lote*). Son datos que se cargan al
  comprar y después casi no se tocan. En la solapa Lote se muestran en sólo
  lectura, con enlace a editarlos, porque son la identidad del terreno.
- El **alta de un pago** tiene su propia pantalla (`lote/nuevo`), a la que se
  entra por el botón de arriba, igual que "Nuevo gasto" en Gastos. Antes el
  formulario vivía desplegado al pie y era lo más largo de la página.

La ficha incluye, además de valor/superficie/vendedor: **propietario** (titular
registral, que puede no ser quien vende), **partida inmobiliaria** y la
nomenclatura catastral desglosada en **circunscripción / sección / manzana /
parcela**. Va desglosada porque así figura en la escritura y así la pide el
municipio; en la solapa Lote se muestra armada (`Circ. II · Secc. B · Mz. 45`).
Todo se guarda como texto, incluso lo que parece número: una parcela puede ser
"12a" y una sección "B".

En la tabla de pagos cada uno ocupa **una sola columna de moneda: la que se
cargó**. Un pago en dólares deja "Monto en $" vacío; uno en pesos muestra los
pesos ahí y su dolarización al cambio de esa fecha en "Monto en U$D". Antes las
dos columnas repetían el mismo número en los pagos en dólares, que son casi
todos. La columna en dólares siempre tiene algo, porque el lote se mide así. Estado repite un resumen compacto. `lib/lote-tipos.ts`
tiene las categorías puras (sin base), porque el form cliente las necesita y
`lib/lote.ts` es sólo servidor —mismo patrón que `ambitos.ts`/`documentos.ts`—.

Cada pago lleva la **socia que lo hizo** (`lote_pagos.empresa_id`, obligatorio en
el form, nullable en la base para no romper pagos viejos sin asignar). Con eso el
lote tiene su **propia liquidación** —aparte del balance de obra—: cada socia
pone su porcentaje del terreno, y se sugiere quién le transfiere a quién,
reusando `calcularLiquidacion`. El reparto se calcula sólo sobre lo **atribuido**
(pagos con empresa); lo que queda "sin asignar" se muestra aparte y no descuadra
los saldos. Un pago sin empresa aparece marcado en rojo hasta que se le asigna
una socia editándolo.

Un pago puede ser **entre las socias** (`compartido = true`, `empresa_id` null):
en el desplegable "Pagó" está la opción "Entre las socias (partes iguales)". Una
cuota de US$ 2.000 compartida suma US$ 1.000 al "puso" de cada socia (monto /
cantidad de socias). Sirve para las cuotas del terreno que ponen las dos juntas
sin tener que cargar dos pagos. El centinela del desplegable es
`PAGO_COMPARTIDO` en `lib/lote-tipos.ts`.

### La solapa Balance (Economía), de arriba abajo
En este orden, todo a lo ancho y **sin párrafos explicativos**: las tarjetas en
una línea (Total gastado · Facturado · En efectivo · Crédito fiscal · Dinero en
cuenta · Resta pagar), el gráfico de torta, la ejecución presupuestaria en
cuatro columnas, el **balance entre empresas** (aporte por moneda y
diferencia), y el **terreno** reducido a qué puso cada socia y —si el precio
pactado no está saldado— cuánto le resta según su porcentaje.

La pantalla mostraba lo mismo varias veces: dos tablas de saldos, dos
liquidaciones, y el desglose de la torta repetido en tarjetas. Se fue todo lo
duplicado, más Plazos (vive en Estado) y Últimos gastos (vive en Gastos).

Las tarjetas van en **orden de jerarquía**: el total gastado primero y al lado
su desglose —facturado, en efectivo, crédito fiscal, que son partes de ese
mismo total—, después el dinero en cuenta y al final **Resta pagar**, en rojo.
Esa última es lo aprobado menos lo pagado de cada rubro **y tipo** (la
cotización de la mano de obra no se mide contra lo gastado en materiales) y
lleva a Presupuestos, que es donde está el desglose. Se probó como una tabla
rubro por rubro en el Balance y sobraba, porque ese detalle ya estaba a un
click.

**Dinero en cuenta va en verde**, el contrario del rojo de Resta pagar: es plata
que está, y sus dos saldos no pueden ser negativos. Los dos van con el **mismo
tamaño** —no hay un número principal con una aclaración chica abajo—, porque son
dos cuentas distintas y ninguna manda sobre la otra. **El lado que está en cero
no se muestra**: si todo entró en dólares, un "$ 0,00" arriba se lee como que no
hay plata. Con la cuenta vacía queda el cero en pesos, que es cómo se dice "no
hay". Mismo criterio en la columna "Quedan" de Ingresos, salvo que ahí se
muestran siempre los dos para que las filas no queden de alturas distintas.

`VERDE` y `ROJO` viven en `components/ui.ts` desde que los comparten el balance
y los ingresos.

Dos cosas de ese número: un rubro que se pasó **no compensa** lo que falta en
otro —no devuelve plata—, así que suma sólo lo que todavía hay que poner; y
debajo va cuántas combinaciones no tienen cotización aprobada, porque hoy casi
ningún material está cotizado y sin esa línea se lee como todo lo que falta de
la obra.

**Las tarjetas son enlaces**: llevan al listado de gastos con la columna
Comprobante ya filtrada (`gastos?ver=efectivo`, `facturado`, `credito-fiscal`,
`todos`), que es la pregunta que sigue al número —"¿en qué se fue todo eso en
efectivo?"—. No hay pantallas nuevas: reusa el listado con sus filtros estilo
Excel, así que al llegar se puede seguir acotando a mano. El atajo viaja como
una **intención** y no como una lista de valores, porque cuáles existen depende
de los datos de cada obra (una puede no tener ninguna factura C): se resuelven
contra los que hay. La de Dinero en cuenta lleva a Ingresos, que es donde está
su detalle.

Ojo: la de **crédito fiscal** lleva a las facturas A —las únicas que lo
discriminan—, pero el total de la tarjeta del listado es lo facturado, no el
IVA. El IVA aparece en el desglose por empresa, no gasto por gasto: la columna
de IVA del listado se sacó y no volvió.

**El desglose "A nombre de quién"**, arriba del listado: qué parte de lo que se
está viendo es de cada socia —facturado, efectivo y crédito fiscal—, que es la
pregunta que sigue a entrar por una tarjeta ("de estos $ 10.404.662, ¿cuánto es
mío?"). Tres decisiones: se **rehace con cada filtro** (vive en `GastosLista`,
no en la página, y se calcula sobre lo filtrado) así siempre habla de las filas
de abajo; cada columna aparece **sólo si tiene algo** —entrando por Facturado no
hay efectivo que poner, entrando por Efectivo no hay crédito—; y sale **sólo al
llegar por una tarjeta** (`ver` presente), porque la solapa Gastos se abre para
cargar y revisar movimientos, no para leer un resumen.

Usa `repartirComprobantes` (`lib/comprobantes.ts`), un cálculo puro que antes
compartía con el balance entre empresas; desde que el balance se simplificó,
este desglose es el único lugar donde se ve lo facturado, lo efectivo y el
crédito fiscal **por empresa**.

El listado suma además el **total de lo que se está viendo** al lado del
contador ("34 gastos de 36 · $ 43.250.000"). Deja afuera anulados y ajustes de
saldo, igual que todos los totales de la app, así cuadra exacto con la tarjeta
de la que se vino.

#### La tabla "Balance entre empresas": aporte por moneda y diferencia
Cinco columnas: Empresa · Particip. · Aporte en dólares · Aporte en pesos ·
Diferencia. **Nada se valúa**: lo que cada socia puso en pesos son pesos y lo
que puso en dólares son dólares, como en el resto de la app. Antes eran nueve
columnas en tres bloques (comprobantes, lo que puso, el reparto) con una
liquidación sugerida abajo, y no se entendía cuál era el número que importaba.

**Qué cuenta como aporte** de una socia, en la moneda en que salió: lo que pagó
de su bolsillo (el gasto menos lo que salió de la cuenta; un gasto cargado en
dólares y pagado sin la cuenta salió en dólares, con parte de la cuenta la
diferencia la puso en pesos), su parte de los gastos compartidos (en partes
iguales, como en la vista), lo que metió en la cuenta (`ingresos` de socia) y
los ajustes de saldo (suma a la que transfirió, resta a la que recibió). Lo
pagado con la cuenta no es de nadie: esa plata ya contó como aporte cuando
entró. Se calcula en la página, sobre `gastos` e `ingresos`; `obra_balance`
sólo aporta la ficha y el porcentaje.

**La diferencia** es lo que cada una puso de más (+, verde) o de menos (−,
rojo) respecto de lo que le toca por su porcentaje del total que pusieron las
socias, **moneda por moneda**; suma cero entre todas. Es más simple que el
`saldo` de la vista, que descontaba lo puesto por inversores y compradores del
total a repartir: acá los terceros no entran, la tabla habla sólo de las socias
entre sí. La columna de dólares y su línea de diferencia aparecen sólo si
alguna socia puso dólares.

**Lo facturado, lo efectivo y el crédito fiscal por empresa** salieron de esta
tabla —eran la mitad de las columnas y otra pregunta— y siguen en el desglose
del listado de gastos, que llega por las tarjetas de arriba.

**Lo que se perdió a propósito**: la tabla "Total por empresa" —obra + terreno
sumados— y su liquidación consolidada. Resolvía un caso real: una socia pone el
terreno entero y la otra compensa pagando la obra diaria, y las dos
liquidaciones por separado apuntan en direcciones opuestas. Si vuelve a hacer
falta, `SocioLote` (en `lib/lote.ts`) ya devuelve el reparto **en las dos
monedas** —los pesos salen de valuar cada pago al dólar de su fecha— justamente
para poder sumarlo con la obra, que se lleva en pesos.

El reparto del lote entre socias vive en la solapa Lote, que es donde se lo va a
buscar. Si hay pagos sin socia asignada, lo puesto queda corto contra el total:
por eso el aviso debajo de la tabla.

Ojo: `getPagoLote` —el que alimenta el formulario de edición— no convierte nada,
así que devuelve `usd: null` y `ars: 0`. No es un dato, es "no calculado".

### Detalle por rubro
En "En qué se gastó", cada rubro es un enlace a `/obras/<slug>/rubro/<rubroId>`:
arriba **cotizado / gastado / falta pagar** del rubro, y abajo los gastos
separados en **Materiales / Mano de obra / Administrativo**, un bloque por tipo
con su propia comparación contra lo cotizado (y quién cotizó).

Lo cotizado sale de `getPresupuestosDeObra` —las cotizaciones **aprobadas**—. Un
tipo aparece si tiene gastos **o** si tiene cotización, para que un rubro
cotizado y todavía sin gastar se pueda mirar.

**No hay totales del rubro entero, y es a propósito.** Los había, arriba, en tres
tarjetas, y mentían: comparaban la cotización de la mano de obra contra lo
gastado en materiales *más* mano de obra. En Albañilería daba "cotizado
$82.000.000, gastado $21.504.662, falta pagar $60.495.338" cuando los $82M eran
sólo lo de Hugo y de los $21M la mitad era material que nadie había cotizado. El
número no significaba nada. Se sacaron: la comparación vive en cada bloque,
contra su propia cotización, que es la única que cierra.

Cada tipo es un **acordeón** (`details` nativo, sin JavaScript) y arrancan todos
**cerrados**: los números viven en el encabezado, que es lo que se viene a mirar,
y la tabla de gastos es el detalle que se abre cuando hace falta.

Ojo con el `summary`: ponerle `display: flex` **borra el triangulito nativo**, que
es la única señal de que el bloque se abre. Por eso el contenido va adentro de un
`span` inline-flex con `width: calc(100% - 28px)`, y el summary queda con su
display por defecto. Mismo patrón en la pantalla de contratistas.

Los tres números (cotizado / gastado / falta pagar) van **siempre**, con el
**mismo rótulo en todos los bloques** y en columnas de **ancho fijo**, para que
arranquen en la misma vertical. Nada de "Cotizado · Hugo" ni "Sin cotización
aprobada": un rótulo que cambia de largo de bloque en bloque corre la columna y
la pantalla se lee torcida. Quién cotizó pasó adentro del bloque, al abrirlo.

Lo que no se puede calcular es un **guión**, no un cero: un cero se leería como
"no falta nada". Y pasarse de lo cotizado sale como **número negativo bajo el
mismo rótulo**, en vez de cambiarlo por "Se pasó" —el signo ya lo dice y la
columna queda igual—. Va en **rojo pleno**, igual que el falta: se probó con un
rojo suave y quedaba desdibujado justo en el número que más se mira.

La tabla de adentro tiene las columnas en **el mismo orden que Gastos** (fecha,
destino, detalle, comprobante, pagó, monto), para no tener que releer el
encabezado al saltar de una pantalla a la otra. No están Rubro ni Tipo: acá
serían la misma respuesta en todas las filas. El detalle **no es un enlace**: se
probó llevando al gasto y sobra, porque a esta pantalla se entra a leer.

Ojo con eso último: hoy a esa pantalla se entra sólo desde el gráfico de torta,
que lista los rubros **con gastos**. Un rubro cotizado y sin gastar no tiene
puerta de entrada desde Economía; se llega por URL. Si molesta, hay que decidir
si Economía los lista. La
porción "Lote / Terreno" lleva a la solapa Lote; los gastos sin rubro no llevan a
ningún lado, porque no hay adónde ir.

La ruta es `rubro/[rubroId]`, en singular, para no confundirla con la solapa
`rubros`, que es otra cosa (qué rubros usa la obra). `GraficoTorta` acepta un
`href` opcional por porción: así el mismo componente sigue sirviendo en Dólares,
donde no hay enlaces.

### Destino, comprobante y detalle por proveedor
La columna del listado de gastos se llama **Destino**, no "Proveedor /
Contratista": es adónde fue la plata, valga quien valga (proveedor, contratista
o varios). Cada destino es un enlace a `proveedor/[proveedorId]`, **la cuenta
corriente con esa persona en la obra**: cuánto cotizó, cuánto se le pagó, cuánto
falta y la lista de pagos. Acá la comparación cierra porque los dos lados son
del mismo destino —a diferencia de los totales por rubro, que mezclaban la
cotización de uno con los gastos de todos y hubo que sacar—.

El comprobante es **una sola columna** y la etiqueta es el comprobante entero
(`components/EtiquetaComprobante.tsx`): gris para efectivo, celeste pastel para
factura, y si el archivo está cargado la etiqueta misma abre el visor, que es
donde se descarga. No hay "Ver" aparte ni renglón de IVA bajo el monto:
"Factura A" ya dice que lo tiene. El verde y el rojo no se usan acá porque ya
significan plata a favor o en contra en toda la app.

Con el comprobante en una columna y las columnas cortas sin partirse
(`white-space: nowrap`), el ancho que sobra se lo queda **Detalle**, que es lo
único que se escribe largo.

### Semanas de obra y flujo
Cada gasto sabe en qué **semana de obra** cae: se calcula de la fecha, no se
carga. `lib/semanas.ts` es puro (lo usan el listado y el formulario, que corren
en el cliente) y no necesitó migración: sale de `obras.fecha_inicio`.

Las semanas van de **lunes a domingo**, contadas desde el lunes de la semana en
que arrancó la obra —no en bloques de siete días desde la fecha exacta—. En obra
la semana es la del calendario y a los contratistas se les paga el viernes; con
un inicio que cayó miércoles, contar de a siete días correría el número. Si la
obra arrancó un miércoles, esos tres días son igual la semana 1.

Ojo, esto ya nos pasó: **el número depende de `fecha_inicio`**, así que si ese
campo está mal las semanas salen corridas y no se parecen a las que uno viene
escribiendo a mano. En 3 De Febrero decía 02/02/2026 y la obra había arrancado
el 20/02: daba dos semanas de más.

Lo anterior al arranque —acopios de material, anticipos, señas— **no cae en
ninguna semana**. En vez de dejar el lugar en blanco (que se lee como un dato
que falta) va la etiqueta **"Previo al arranque"** en ámbar (`ui.tagPrevio`);
el formulario lo avisa al elegir la fecha, y en el flujo tienen su propia fila,
que entra al acumulado para que la columna cierre con el total.

La semana se muestra debajo de la fecha, no en su propia columna: es la misma
respuesta contada de otra manera. También la encuentra el buscador ("semana 22").

**La semana no se muestra en el listado de gastos.** Se calcula de la fecha y su
trabajo es agrupar en el flujo; en la tabla no ocupa lugar. La columna Detalle
tiene sólo lo que se escribió, y si no se escribió nada **queda vacía** —tampoco
va "Previo al arranque"—. El buscador sí la encuentra: "semana 11" filtra igual
aunque no esté a la vista.

Se probó al revés, con una etiqueta "Semana 22" delante del texto en las cuatro
tablas de gastos (había un `DetalleDeGasto` para eso). Con datos reales quedaba
al lado del texto que uno escribe, que muchas veces dice lo mismo, y la columna
se veía cargada de una información que ya está en la fecha.

**Y el detalle es opcional.** Era obligatorio y casi siempre terminaba siendo la
semana escrita a mano; con la fecha, el rubro, el destino y el monto el gasto ya
está identificado. Vacío se guarda como `null`, no como cadena en blanco. Ojo con
eso al mostrarlo: un `null` en JSX **no dibuja nada y TypeScript no lo marca**,
así que una columna Detalle vacía pasa desapercibida. En la tabla de movimientos
de Ingresos cae a "Sin detalle", para que la fila no quede con un hueco mudo que
se confunda con un dato que faltó cargar.

Hubo un intento de que la semana fuera un **dato cargado y corregible**
(`gastos.semana`, con una casilla en el formulario), pensando en el pago del
lunes que corresponde al trabajo de la semana anterior. Se descartó al día
siguiente por simplicidad: que la semana salga siempre de la fecha deja a todos
los gastos identificados igual, sin depender de que alguien se acuerde de
marcarla, y el flujo puede agrupar por semana con todo adentro. La columna se
borró en vez de dejarla sin uso —mismo criterio que con `contacto` en
proveedores—; si el caso vuelve, es agregarla de nuevo.

La solapa **Flujo** contesta *cuándo* se gastó, que es lo que los totales no
dicen: un gráfico de barras por mes (gastos e ingresos, `GraficoBarras`, SVG sin
librerías como el de torta) y nada más. Los meses sin movimiento aparecen igual:
una obra parada es información y saltearlos deformaría el gráfico. El promedio
por mes se calcula sobre los meses **con** gasto —dividir por los parados lo
hunde y no
dice nada del ritmo real—.

Los ingresos de esa pantalla son lo que entró **a la cuenta**; muchos gastos los
paga una socia de su bolsillo sin pasar por ahí, así que las dos columnas no se
restan entre sí: el acumulado es de gastos, no un saldo de cuenta.

Ojo con el `viewBox` de `GraficoBarras`: es de **ancho fijo** y los grupos se
reparten adentro. Con un ancho proporcional a la cantidad de meses, dos meses
estirados al ancho de la pantalla agrandaban la tipografía cuatro veces.

**La solapa Flujo es sólo el gráfico.** Tenía debajo una tabla mes a mes y un
acordeón semana a semana, y entre las tres decía lo mismo de tres maneras. Acá se
viene a ver la forma; el monto exacto de cada barra aparece **al pasar el mouse**
(el `title` de cada rectángulo) y lo que da la magnitud es el **eje de la
izquierda**, con sus líneas de referencia. Se probó escribir los montos sobre las
barras —girados, con halo blanco— y ensuciaba justo lo que tiene que leerse de un
vistazo.

Las marcas del eje usan `formatMoneyEje` ("$ 4 M", "$ 500 k"), el **único lugar
de la app donde se redondea**: no es un dato sino una referencia para leer una
altura de reojo. El techo se redondea al múltiplo lindo más cercano
(`escalaDe`), porque marcas en "$ 12.904.662" no se leen de costado.

**El período se elige** (`?periodo=`, selector a la derecha del título del
gráfico, con la forma del segundo nivel de solapas): *Toda la obra* mes a mes
—lo de siempre—, **un año solo** mes a mes, o **Año a año** con una barra por
año. Una obra de dos o tres años junta treinta meses en un gráfico de ancho
fijo y las barras se vuelven palitos; con un año a la vista vuelven a leerse,
y el año a año contesta la otra pregunta —cuánto se fue en cada año— sin
sumar barras de reojo. Tocar un año en el año a año lo abre mes a mes. Las
tarjetas **Egresos**, **Ingresos a la cuenta** y **Promedio por mes**
responden al mismo período que el gráfico (con un año elegido la etiqueta lo
dice: "Egresos 2026"); la semana de obra es siempre la de hoy. El selector
sólo aparece con **dos años o más**: con uno, "toda la obra" y ese año son el
mismo gráfico y el año a año sería una sola barra. Un `periodo` inválido en la
URL cae a toda la obra sin error. En esta pantalla las series se llaman
**Egresos** e Ingresos, y no Gastos: es la pareja natural de un flujo.

**Tocando un mes se entra a `flujo/[mes]`**: ese mes semana por semana, con cada
barra de gastos **partida por rubro** —apilada, en los colores de
`lib/paleta-rubros.ts`—, la tabla de semanas y en qué se gastó el mes. El
desglose por rubro va acá y no en el gráfico de meses a propósito: arriba lo que
se busca es el ritmo, y partir cada barra en cinco colores lo tapaba; recién
entrando a un mes uno pregunta "¿en qué se fue?". El orden del apilado sale del
peso de cada rubro **en el mes entero**, no semana a semana, o las barras no se
pueden comparar entre sí.

El **arranque de la obra** se marca con una línea de puntos ámbar rotulada
"Arranque de obra" (`PuntoBarras.marca`), en el gráfico de meses y en el del mes.
Sin eso, lo que queda a la izquierda parece obra y no lo es: son acopios de
material, anticipos e impuestos del terreno, que a veces se vienen pagando de
mucho antes. Se probó en cambio partir lo previo por tipo de gasto y se descartó:
el problema no era qué tipo eran sino que no se entendía por qué estaban ahí.

La marca sólo aparece si **quedó algo a la izquierda**: pegada al borde no separa
nada. En el gráfico de meses eso significa que la obra tiene movimientos en un
mes anterior al de arranque; en el del mes, que hay gastos previos. Los hitos se
dibujan en su propia pasada y **fuera del enlace** de cada grupo: una línea
clickeable que lleve a otro mes sería una trampa.

Ojo con filtrar un mes: **`fecha` es una columna `date`, no texto**, así que
`like "2026-05-%"` no filtra nada y la consulta vuelve vacía **sin dar error**
—pasó, y el mes se veía en cero—. Va por rango, `gte(desde)` y `lt(hasta)`, con
`hasta` en el primer día del mes siguiente para no tener que saber si el mes
tiene 28, 30 o 31 días (`rangoDeMes` en `lib/meses.ts`).

En Flujo **no hay "resultado del mes"** aunque el gráfico muestre las dos series
juntas, por lo mismo de siempre: los ingresos son lo que entró a la cuenta y
muchos gastos los paga una socia de su bolsillo sin pasar por ahí. Restarlos
daría un número que no es el saldo de nada.

**Los colores todavía no coinciden con la torta de Economía.** Comparten la
paleta, pero cada gráfico la reparte según el orden en que le llegan los rubros,
y en Economía el lote ocupa un lugar y corre a todos los demás: albañilería sale
azul allá y negra acá. Para unificarlo habría que darle al lote un color fijo
—no es un rubro— y dejar que los rubros tomen la paleta por su propio orden.

### Cómo se sale de una pantalla de detalle
A un mes del flujo, a un rubro, a un proveedor, a los contratistas se entra
desde otra pantalla y **no están en las solapas**, así que salir dependía del
botón del navegador. Cada una lo resolvía a su manera —un botón a mitad de
página, una nota gris al pie, o nada— y en el mes del flujo directamente no se
encontraba.

`components/Volver.tsx`: siempre el mismo, siempre **arriba del título**, con el
nombre de adónde vuelve ("← Balance", "← Gastos", "← Flujo"). Dice adónde va y
no "volver" a secas, que obliga a adivinar. La pantalla de destino se llama
**Balance** —el nombre de la solapa que queda marcada al llegar— aunque su
título grande diga "Economía": lo importante es que todas las vueltas al mismo
lugar se llamen igual.

**Gastos es un caso aparte**: es una solapa, así que normalmente no lleva
vuelta —se sale por las mismas solapas—, pero entrando desde una tarjeta del
Balance funciona como detalle y ahí sí la muestra. De eso se encarga el `ver` de
la URL; un `ver` inventado se ignora y la pantalla abre sin filtro ni vuelta.

Los formularios no llevan: ya tienen **Cancelar** al lado de Guardar, que es la
salida que corresponde ahí.

**Editar un pago desde la cuenta de un proveedor (09/12/2026)**. Pedido del
usuario: en la cuenta corriente se ve todo junto y es donde salta el error,
pero no había cómo entrar a un pago. Cada fila de Pagos tiene un **lápiz ✎
directo a la edición**, con `?volver=` a la cuenta. El mismo lápiz está en el
listado de Gastos, al lado de ↻. **El "Ver" a la ficha se sacó de las dos
listas** (pedido del usuario, el mismo día): con el lápiz no tenía sentido. La
factura se abre desde la columna Comprobante, y la ficha —que sigue
existiendo— se alcanza desde Materiales, que es donde hace falta para los
retiros de un acopio. La ficha todavía le pasa un `volver` a su botón Editar,
si llega con uno. Guardar, Cancelar,
Anular, Reactivar y Eliminar vuelven ahí en vez de a Gastos; un error de
validación lo conserva. `lib/volver.ts` sólo acepta rutas de la misma obra:
cualquier otra cosa se ignora y se vuelve a Gastos como siempre.

**Un solo aspecto en toda la app (24/11/2026)**. Pedido del usuario: "que tenga
la misma estética en toda la app, con más protagonismo". Había una docena de
volver distintos —texto gris, subrayado, botón secundario, una nota al pie—.
Ahora todos son `Volver` con `ui.volver`: borde, flecha y el nombre de adónde va,
38 px de alto, arriba a la izquierda. `enBarra` le saca el aire de abajo cuando
va en una barra (editor de plantas, 3D, presupuesto). Donde la cabecera de la
obra ya pone su volver solo (detalle de rubro, subir fotos) se sacó el
repetido.

### Resumen de la obra en PDF (09/12/2026)
Pedido del usuario: una hoja para descargar con lo importante de la obra, sin
recorrer las solapas. `app/obras/[obraId]/resumen/page.tsx`, con **"Resumen
PDF"** en la barra lateral, arriba de Editar obra —es de toda la obra, no de
Economía ni de Obra—. Como el presupuesto del cómputo, es una página sin la
barra de la app y con `BotonImprimir`: el PDF lo guarda el diálogo de
impresión del navegador ("Guardar como PDF"). Se eligió así antes que una
librería de PDF: nada que instalar, se ve en pantalla igual que sale, y la
plantilla es la misma página.

Trae, en este orden: economía general (total gastado, también en dólares;
inversión total obra + lote; lo ingresado y el dinero en cuenta, cada moneda
por su lado; lo que resta pagar de lo cotizado; avance físico y presupuesto
consumido), gastos por rubro (cotizado, gastado, incidencia), ingresos por
origen —socias, inversores y **compradores, que son las ventas**—, el lote
(pactado, pagado, falta, gastos de la operación y lo que puso cada socia), el
balance entre socias y el beneficio estimado. Cada número sale de la misma
cuenta que su solapa: el balance entre socias se sacó del Balance a
`lib/balance-socias.ts` y lo usan los dos (comprobado que el Balance da lo
mismo que antes).

### Drive ordenado por rubro y por mes (15/12/2026)
Pedido del usuario: "el drive no está organizado… que vaya organizando en
carpetas por rubros". Hasta acá cada obra tenía cinco carpetas sueltas
(`documentos`, `comprobantes`, `fotos`, `plantas`, `portada`; después también `unidades`) con todo junto:
las cotizaciones mezcladas con los documentos, y gastos, ingresos y pagos del
lote en una sola carpeta. El Archivo de la app ya lo ordenaba, pero sólo en
pantalla.

Ahora Drive repite el orden del Archivo, para que un archivo esté en el mismo
lugar se lo busque en la app o en Drive. El camino de cada cosa sale de
`carpetaDrive` (`lib/carpetas-drive.ts`): Proyecto y Obra por rubro,
Administrativa y Lote por título, Lote/Pagos, Planos, Portada, Unidades (la
imagen de cada una), Cotizaciones
por rubro, y **Fotos, Facturas (gastos) y Cobros (ingresos) por mes**. Los
meses van como **"2026-12 Diciembre"** y no como en el Archivo, porque Drive
ordena por nombre. Cobros no está en el Archivo de la app: los comprobantes
de ingresos no se listan ahí.

- **Al subir**, cada server action le pasa a `subirArchivo` el camino en
  `carpeta` (antes era `tipo`). El borrador de gasto puede no tener fecha:
  su comprobante va al mes de hoy y al terminar el gasto se muda al suyo.
- **Al editar** se muda lo que cambia de lugar (`acomodarEnDrive` +
  `de…` en `lib/orden-drive.ts`): gasto o ingreso con fecha en otro mes
  (sólo si cambió el mes: si no, ni se le pregunta a Drive), cotización
  pasada a otro rubro, documento editado. Si Drive falla ahí, lo guardado
  queda y el archivo se sigue abriendo: sólo queda en la carpeta vieja.
- `moverArchivo` cambia la carpeta y no el id, así que lo guardado en la base
  sigue sirviendo. `asegurarCarpeta` compara el nombre exacto, porque
  "Portada" no tiene que reusar la "portada" vieja.
- **Ordenar lo ya subido**: `/obras/<obra>/drive/ordenar`, sólo admin. GET
  cuenta qué iría a cada carpeta sin tocar nada; POST lo mueve de a uno y
  manda a la papelera de Drive las carpetas viejas que quedaron vacías (una
  con algo adentro se deja). Si algún archivo da error, no toca las carpetas
  viejas. Se puede volver a correr, por ejemplo después de renombrar un
  rubro: lo que ya está en su lugar da "ya estaba". Corrido el 15/12/2026 en
  las tres obras (3 de Febrero 18, Andonaegui 8, Lar III 3): todo movido y la
  segunda pasada dio "ya estaba" en los 29. Es lento, unos 2 s por archivo:
  en Vercel una obra grande podría pasarse del tiempo de la función, así que
  conviene correrlo en local.
- **Ojo:** el conector de Google Drive de Claude no ve esta carpeta. La app
  usa su propia autorización con permiso `drive.file`, que solo alcanza a los
  archivos que crea la propia app.

### Beneficio estimado (si el negocio cierra)
La app contestaba cuánto sale la obra, pero no si conviene. La solapa
**Beneficio** (última de Economía) pone las dos patas juntas:

    Venta estimada     = valor de venta por m² × superficie de **venta**
    − Costo de obra    = objetivo por m² × superficie de **construcción**
    − Terreno          = lo pactado + los gastos de la operación
    = Beneficio, y el margen sobre la venta

El **valor de venta** (`obras.valor_venta_m2_usd`) se carga a mano en Editar
obra: es una estimación que se corrige con el mercado, no sale de ningún dato
del sistema. Por eso es una columna suelta y no una vista.

Va por m² de **venta** y no de construcción porque lo que se cobra es lo
vendible. Y el costo de obra se mide contra el **objetivo**, no contra lo
cotizado ni lo gastado: es el número con el que se decidió arrancar, está
completo desde el día uno y no se mueve. Lo aprobado hoy cubre casi sólo mano
de obra y lo gastado sube mientras la obra avanza; con cualquiera de los dos el
beneficio saldría inflado. El terreno entra por lo pactado y no por lo pagado:
el saldo también hay que ponerlo.

Con cualquiera de las cuatro patas en falta **no muestra medio número**: dice
qué hay que cargar. `lib/beneficio.ts` es puro y devuelve null en ese caso.

Vive en Economía y no en Obra —donde estuvo un rato—: no habla de cómo va la
construcción sino de si el negocio cierra. Es la pregunta del desarrollador, no
la del director de obra. En **Estado** quedó lo otro: el valor del m² real
(objetivo, cotizado, gastado, gastado por m² de venta) en cuatro números
pelados. Se sacó de ahí la proyección "si sigue a este ritmo termina en", que
con 4% de avance daba US$ 2.744 el metro contra un objetivo de 800: no servía
para decidir nada. El cálculo sigue en `lib/metro-cuadrado.ts` por si vuelve.

### Fotos por rubro
Las fotos se agrupan **por rubro en acordeones cerrados** —"Albañilería · 2
fotos · 2 cargas"—, y adentro va una carga por registro con sus miniaturas. Con
varias cargas la lista de tarjetas era interminable. Con un solo rubro a la
vista (filtrando por uno) el acordeón abre solo: cerrado sería una pantalla con
una línea y nada más.

El visor ampliado recorre todas las fotos con las flechas **en el orden en que
se ven**: la lista plana se arma sobre el orden ya agrupado, o las flechas
irían a otro lado que la vista.

Ojo con el compilador de React acá: los `useCallback` atados a listas que se
arman en el render lo obligan a saltear el componente entero
(`react-hooks/preserve-manual-memoization`, que es **error** y no warning).
Quedaron como funciones sueltas —de memoizar se encarga el compilador— y el
efecto del teclado depende sólo de cuántas fotos hay, que es un número.

### Borradores de gasto (25/09/2026)
Un gasto se carga con la factura en la mano, y a veces falta un dato —el
cambio, a nombre de quién salió, un precio— y había que elegir entre
inventarlo o perder todo lo escrito. Ahora el alta tiene **Guardar borrador**
(sin validar nada, `formNoValidate`) y el borrador aparece **arriba de todo en
el listado de Gastos, con fondo violeta** y la etiqueta *Borrador*; su enlace
dice **Seguir** y abre el alta con todo como estaba
(`/gastos/nuevo?borrador=<id>`, título "Borrador de gasto"). Desde ahí se
vuelve a guardar como borrador, se **descarta** (botón rojo a la izquierda,
pregunta antes) o se guarda como gasto con las validaciones de siempre, y
entonces el borrador se borra.

**No es un gasto con otro estado: es otra tabla** (`gastos_borradores`). Se
pensó `gastos.estado = 'Borrador'`, que reusaba la edición entera, y se
descartó: un gasto a medio cargar no cumple los checks de `gastos` (quién lo
pone, que la cuenta alcance, factura y titular coherentes) y las cuatro vistas
de saldos, el control de la cuenta y una veintena de consultas de la app
tendrían que saltearlo igual que a los anulados. Un olvido y un borrador
descuadra el balance. En tabla aparte no lo puede sumar nadie.

**Se guarda el formulario tal cual** (`campos` jsonb: nombre del campo →
valores, como los manda el navegador; `lib/borradores.ts`), no columnas
interpretadas: interpretar es lo que un gasto incompleto no permite (sin fecha
no hay cotización, sin monto no hay reparto). Así vuelve también lo que no es
columna de ningún lado, como el modo *el gasto es en pesos: descontar dólares
al cambio*. `GastoForm` recibe `borrador` y cada estado arranca de `gasto`
(editar), del borrador o vacío; `gasto` sigue vacío porque el gasto todavía no
existe. Un campo nuevo del formulario que no se lea del borrador no rompe
nada: sólo arranca vacío al retomarlo.

**El comprobante sí se guarda**: sube a Drive al guardar el borrador (columnas
`comprobante_*` de la tabla), se ve con *Ver* en `/ver/<id>` (`lib/archivos.ts`
lo busca también en los borradores) y al terminar **pasa al gasto** sin volver
a subirse. Si se reemplaza o se quita, el viejo se borra de Drive; al
descartar, también. Los archivos de *varias facturas, una por socia* **no** se
guardan en el borrador (sí sus montos y números): se adjuntan al terminar.
Borrar la obra se lleva los borradores por cascada y su comprobante de Drive.

**Los ve y los toca quien ve la obra** (RLS con `puede_ver_obra`), no sólo
quien lo empezó: está en el listado de todos, y si sólo lo pudiera borrar
quien lo cargó, el que lo termina crearía el gasto y el borrador quedaría en
la lista para cargarse dos veces. El gasto que sale de él pasa por las reglas
de siempre (una empresa carga a su nombre). Un error al guardar el gasto
vuelve al borrador (`?borrador=<id>&error=`), no a un alta vacía. Los
borradores no entran en filtros, búsqueda, contador ni totales del listado.

### Materiales: qué se compró, no sólo cuánto salió
Un gasto de materiales dice "Corralón Chivilcoy, $ 5.218.446": sirve para la
plata, no para la obra. El **detalle** lo completa: 2.500 ladrillos, 40 bolsas
de cemento, y a cuánto cada uno.

Dos tablas (`20260820130000_materiales.sql`). El **catálogo** (`materiales`:
nombre, unidad, rubro opcional) es **uno solo para todas las obras**, como el de
proveedores, y con su mismo RLS: agregar lo puede hacer cualquiera —hace falta
al cargar un gasto—, modificar y borrar es de admin. El **detalle**
(`gasto_materiales`) cuelga del gasto con `on delete cascade` —sin él no
significa nada—, pero el material usado no se puede borrar del catálogo
(`restrict`).

**El monto del gasto no sale del detalle.** Sigue siendo el de la factura, que
puede traer un flete o un descuento que no son items. Por eso el precio
unitario es opcional (la cantidad no) y una fila a medio llenar no se guarda,
en vez de rechazar el gasto entero.

**Número de factura** (`gastos.numero_factura`, texto y opcional): el campo
aparece en el formulario con cualquier comprobante, **también sin factura**
(25/09/2026): lo pagado en efectivo puede venir con un presupuesto o un remito
numerado, y ese papel es el que identifica la compra. Con efectivo el rótulo
dice *Nº de comprobante* en vez de *Nº de factura*; la columna es la misma,
que a pesar del nombre guarda el número del papel, sea cual sea. Es texto
porque el formato lleva punto de venta y guion (0001-00001234). Se ve en la
etiqueta del comprobante del listado de gastos ("Factura A · 0001-00001234",
"Efectivo · presupuesto 0452") y entra en la búsqueda. Y en el resumen
de **Materiales** cada material lista debajo sus compras —fecha, comprobante
con número, cantidad y costo— con enlace a la ficha del gasto: es lo que
vincula el material con la factura de la que salió.

**La ficha del gasto** (`/obras/<slug>/gastos/<gastoId>`, sólo lectura). Desde
Materiales se llegaba directo a la edición, y una pantalla llena de campos
invita a tocar algo sin querer. La ficha muestra todo lo cargado en una
grilla —fecha, estado, rubro, tipo, proveedor, comprobante con número, monto
(y su valuación si fue en dólares), IVA y titular del crédito fiscal, quién
pagó, lo que salió de la cuenta, observaciones— y la tabla de materiales de la
compra con los precios tal como se cargaron (dice "sin IVA" si son netos).
Arriba, dos acciones y nada más: **Ver factura** (sólo si hay archivo, abre el
visor y vuelve a la ficha) y **Editar gasto**. **Todo enlace a un gasto va a
la ficha**: la columna del listado de Gastos dice "Ver", los movimientos de
Ingresos dicen "Ver" en los gastos (y "Editar" en los ingresos, que no tienen
ficha), y las compras de Materiales también. La edición se alcanza sólo desde
el botón de la ficha.

**El "← Volver" sale solo.** `Volver` sin props, puesto en `ObraHeader`, se
muestra en toda pantalla más honda que `/obras/<slug>/<solapa>` (fichas,
formularios, catálogos, detalles) y vuelve a la pantalla anterior; si la
anterior es un formulario que acaba de guardar, o no hay historial, va a la
solapa. Antes cada pantalla de detalle ponía el suyo con destino fijo
(`<Volver href>` con el nombre de adónde va), que sigue existiendo para las de
primer nivel con un origen claro —Gastos entrando por una tarjeta del
Balance— pero se sacó de las hondas para no tener dos.

**Un gasto entre las socias facturado en varias facturas** (`gasto_facturas`).
El corralón parte una compra grande en dos facturas, una a nombre de cada
socia, con montos iguales o los que diga cada papel, para que cada una
compute su crédito fiscal. Se probó y se descartó "dos gastos enganchados":
el gasto es **uno** —un monto, un reparto entre las socias, un detalle de
materiales que cierra contra el total—; lo que se parte es el comprobante.
En el formulario, con "Entre las socias" **o pagando con la cuenta** (la plata
de la cuenta es de todas) y factura, la casilla *Se facturó en más de una
factura, una por socia* despliega una tarjeta por socia: monto
(`InputMonto`), número y archivo. Tienen que **sumar el gasto** (se muestra
la suma y lo que falta; el server action rechaza si no coincide al centavo).
Con eso el gasto queda sin titular, número ni archivo propios (`null`): cada
dato vive en su factura; tipo y alícuota siguen en el gasto. El **crédito
fiscal** se reparte proporcional al monto de cada factura
(`repartirComprobantes` lee `facturas` y saltea la cadena titular/pagadora),
y lo facturado también. Una factura por socia (`unique (gasto_id,
empresa_id)`); las de monto cero se descartan. Al editar, cada archivo se
conserva salvo que se suba otro o se marque Quitar; desmarcar la casilla borra
las facturas y sus archivos. La ficha lista las facturas con su parte del IVA y
un "Ver factura de X" por archivo; el listado y Materiales muestran los
números unidos con "+".

**Acopios** (`gastos.es_acopio`, `acopio_retiros`, `acopio_retiro_items`). Se
paga y se factura hoy, pero el material entra a la obra después y al pagar no
se sabe del todo qué va a ir. La casilla *Es un acopio* en el gasto de
materiales lo marca: es un gasto como cualquiera para el balance, el crédito
fiscal y lo gastado del rubro, pero **su detalle no tiene que cerrar con la
factura** (el aviso del cierre se reemplaza por una nota) y sus items, si se
cargan, son *lo que quedó acopiado* en el corralón, **no consumo**. Lo que
entra a la obra se registra desde la ficha del acopio, **retiro por retiro
con fecha** (`/gastos/<id>/retiros/nuevo`, `RetiroForm` con el mismo
`ItemsDeMaterial`); el precio del item es opcional y, si falta, se toma del
item del acopio para ese material (con el IVA sumado si el acopio se cargó
neto). En **Materiales**, el consumo del rubro suma los retiros y no los items
del acopio, cada retiro aparece como compra "Retiro del acopio · proveedor"
con la fecha del retiro, y debajo de la tabla del rubro va una línea por
acopio: pagado, cuánto entró en cuántos retiros y cuánto queda. El listado de
gastos lleva la etiqueta ámbar "Acopio". Se eligió retiros con fecha y no
"editar el acopio agregando items" para saber cuándo entró cada cosa.

**Precios con o sin IVA, y el cierre contra la factura.** El monto lleva el IVA
adentro, pero una factura A lista los precios netos y una compra sin factura
sólo tiene el precio final. La marca `gastos.precios_con_iva` (una por gasto,
no por renglón: una factura lista todos sus precios igual) dice cómo leer el
precio unitario: `true` = final; `false` = neto, sólo posible en factura A. En
el formulario la casilla *Los precios incluyen IVA* aparece sólo con factura A
y arranca destildada; para B, C o sin factura no se pregunta y se guarda
`true`. Debajo del detalle va la cuenta, en el orden en que se lee la factura
(así la pidió el usuario el 25/09/2026): **Total del detalle** (lo que suman
los renglones), **Descuento aplicado** (porcentaje y monto), el IVA de la
alícuota si son netos, y **Total abonado** —el monto de arriba del gasto, que
no se vuelve a escribir—. El resumen de Materiales le suma la alícuota a los
precios netos para que el costo no mezcle netos con finales. Los gastos
anteriores quedaron como finales, que es lo que se venía escribiendo.

**El descuento se calcula solo** (`gastos.descuento_detalle`, 25/09/2026). El
corralón lista a precio de lista y abajo descuenta —un 42 %, y redondea el
total—: el detalle sumaba $ 4,9 M contra una factura de $ 2,85 M y la cuenta
quedaba en rojo sin forma de decir por qué. El descuento es **lo que el
detalle suma de más sobre lo abonado**, llevado a la base de los precios (sin
IVA si son netos: la factura descuenta antes del IVA), y el renglón lo muestra
como "42,01 % · − $ 2.064.406,94", o "Sin descuento". **No hay campo para
escribirlo y siempre cierra.** Se probó antes con campos —monto y porcentaje,
después sólo el porcentaje de la factura con una *Diferencia* que mostraba el
redondeo— y el usuario lo simplificó: el total abonado ya está cargado arriba,
así que escribir el descuento era cargar dos veces lo mismo y abría una
diferencia que no existe. Un porcentaje que no figura en la factura es ahora
la señal de un precio mal escrito. Lo único que se avisa es lo contrario: si
el detalle suma **menos** que lo abonado no hay descuento posible, aparece
**Falta en el detalle** en rojo (falta un material o un precio, o hay un flete
que no es item) con el botón *Usar el total del detalle como monto* (no
cuando se paga con la cuenta, donde el monto sale de lo que se saca de cada
lado). En un acopio eso no es error —lo detallado puede ser una parte— y se
dice sin rojo. **No frena el guardado.**

Se guarda **el monto, no el porcentaje** (viaja en un campo oculto; el server
action lo recorta a la suma del detalle y lo pone en cero sin detalle): lo que
manda es el total de la factura, y el porcentaje se deriva. Al editar un gasto
se recalcula con lo que haya en pantalla, no se lee de la base. Los precios de
los items **quedan a precio de lista**, como en el papel —la ficha del gasto
muestra al pie el descuento aplicado con su porcentaje y el total con
descuento—, pero **el costo en Materiales sale descontado**: el descuento se
reparte entre los materiales en proporción a su subtotal (`factorDescuento` en
`lib/items-material.ts`). En un acopio, el precio que un retiro toma del
acopio también sale descontado; el que se escribe en el retiro, no. Los
gastos guardados antes del 25/09 tienen descuento cero hasta que se los abra y
se los vuelva a guardar.

En el formulario el bloque se llama **"Detallar materiales de compra"** y no
"Detalle": el campo de arriba ya se llama Detalle —el texto libre del gasto— y
dos cosas con el mismo nombre en la misma pantalla se confunden. Los items se
agregan con el **"+" de cada fila**, que inserta la siguiente **abajo de
ella** (así se lee una factura, renglón por renglón), y se sacan con el
**tacho** rojo. Sin filas no hay renglón donde poner el "+", y el primero se
agrega con un botón **+ Agregar material**. Hasta el 25/09/2026 eran un "+"
verde y una "✕" roja sueltos, y un guion en el subtotal y en la unidad vacíos
que se leía como un control más: ahora son botones cuadrados con el borde de
`ui.secondaryButton` y dos íconos nuevos del juego de la barra lateral
(`mas` y `tacho` en `IconoObra`), y lo vacío queda vacío.

La solapa **Materiales vive en Obra**, no en Economía: la plata de esas compras
ya está en Gastos; acá interesan las cantidades.

Adentro tiene **dos solapas propias** (`components/MaterialesNav.tsx`, mismo
patrón y estilo que `EditarNav`, con una ruta por solapa):

- **Resumen** (`materiales`) — "lo que se usó por rubro": acordeones que se
  arman solos con el detalle de cada gasto, sumando las compras del mismo
  material en un renglón. Acá no se carga nada.
- **Catálogo** (`materiales/catalogo`) — la lista que se ofrece al detallar una
  compra, con el alta y la edición, también en acordeones por rubro.

Estaban las dos apiladas en una sola pantalla y el catálogo quedaba abajo de
todo el consumo: para corregir un nombre mal escrito había que bajar una pared
de acordeones. Son dos preguntas distintas —qué entró a la obra, y qué se puede
elegir al cargar—, y una se consulta mientras la otra se edita.

Ojo con los server actions: viven en `materiales/actions.ts` (compartidos) pero
`rutaDeVuelta` apunta a **`materiales/catalogo`**, que es donde están los
formularios. Volver al resumen dejaría el "listo, se guardó" sin mostrar qué
cambió.

**Materiales y rubros se cruzan por nombre.** El catálogo de materiales es
común y su `rubro_id` apunta a los rubros de la **plantilla** (`obra_id` nulo);
un gasto apunta al rubro de su obra, que es otra fila con otro id. Durante un
tiempo el "De este rubro" del desplegable comparaba ids y nunca coincidía, y
el alta desde el gasto le pegaba al material el rubro de la obra (los dejaba en
"Sin rubro" en el catálogo; la migración `materiales_rubro_de_plantilla` los
enderezó). Ahora `getMaterialesCatalogo` (`lib/materiales.ts`) trae cada
material con el **nombre** de su rubro, los formularios pasan el rubro del
gasto por nombre, y el alta busca el rubro de la plantilla por nombre antes de
insertar.

**El desplegable de material es propio** (`SelectorMaterial`): un `<select>`
nativo no pliega grupos y con el catálogo entero se hacía infinito. Cada rubro
es un acordeón; el del gasto va primero, en negrita y abierto, los demás
cerrados pero a mano —una compra de albañilería puede traer un material de
impermeabilización—. Arriba un buscador que mira en todos los rubros y abre
los que tienen resultado. Manda el id por un input oculto `item_material`, así
el server action lee lo mismo de siempre. Al cambiar el rubro arriba, vuelve a
arrancar con ése abierto (ajuste de estado durante el render, no en un efecto).

**El alta desde el gasto no sale del formulario.** "Cargar un material nuevo
al catálogo" en `ItemsDeMaterial` era un enlace al catálogo (en otra pestaña) y
se perdía el gasto a medio cargar. Ahora abre un panel ahí mismo —nombre y
unidad— que llama a `crearMaterialDesdeGasto`, un server action que **devuelve
el material en vez de redirigir**; el componente lo suma a su catálogo en
estado y lo deja elegido en la primera fila sin material (o en una fila nueva).
El material queda con el rubro del gasto, para que la próxima vez aparezca en
su acordeón. Si el nombre ya existía, se devuelve ese. Dos cuidados: los
botones del panel son `type="button"` y el Enter en el nombre se frena, porque
un Enter suelto mandaría el gasto entero.

Sin precio cargado el costo va con guion y no con cero, que se leería como
"salió gratis".

Los items viajan al server action como **tres listas paralelas**
(`item_material`, `item_cantidad`, `item_precio`) que se cruzan por posición:
es como el navegador manda un campo repetido, y evita inventar un formato propio
adentro de un input. Al guardar se reemplaza el detalle entero (borrar e
insertar): no tiene historia propia y nadie referencia sus `id`.

### El presupuesto también lleva los materiales
Un presupuesto de corralón **ya es** una lista de materiales con cantidades y
precios: guardarlo como un monto solo (`presupuestos.monto`) era tirar casi todo
el papel. Ahora lleva su **número** (`presupuestos.numero`, texto: viene
"P-0012/26", con letras y barras) y sus items en `presupuesto_materiales`,
espejo de `gasto_materiales` (`20260821120000_presupuesto_materiales.sql`).

Al cargar un gasto de materiales, si el proveedor elegido tiene presupuestos con
items aparece **"Traer de un presupuesto"**: se elige uno por número/fecha/monto
y los items entran hechos. Después se sacan con la ✕ los que no vinieron y se
corrigen las cantidades. `gastos.presupuesto_id` guarda de cuál salió.

Cuatro decisiones que conviene no deshacer:

- **La carga a mano en el gasto no se sacó.** Los presupuestos grandes se
  cotizan primero; la compra chica se carga directo en el gasto, como siempre.
  El presupuesto es de dónde se **copia**, no dónde viven los items.
- **El gasto se queda con copia propia**, no apunta a la lista del presupuesto.
  Lo cotizado y lo comprado son dos hechos distintos: si el gasto la
  referenciara, corregir un presupuesto viejo reescribiría qué se compró. Por
  eso `presupuesto_id` es `on delete set null` —la compra ocurrió igual— y los
  items del gasto siguen colgando del gasto.
- **No se elige solo aunque haya uno.** Un corralón puede tener varios
  presupuestos abiertos en la misma obra, y traer el equivocado en silencio es
  peor que un click de más. Se filtra por **proveedor y no por rubro**: la
  compra puede ir a otro rubro que la cotización.
- **El monto puede salir de los items, pero sólo en el presupuesto.** Con la
  casilla *"Sumar los materiales cotizados"* el campo pasa a sólo lectura (gris)
  y muestra la suma, que se actualiza sola al tocar un renglón. Destildada, se
  escribe a mano como siempre. En el **gasto no existe la casilla**: ahí el monto
  es el de la factura, que trae IVA, flete o descuentos que no son items —esa
  decisión no cambió—. Lo que cambió es el presupuesto, donde el total del
  corralón **es** la suma de sus renglones y rehacerla a mano se desincroniza.
  Se guarda la intención (`presupuestos.monto_desde_items`) y no sólo el número,
  igual que `gastos.cotizacion_manual`: sin eso, al reabrir un presupuesto no se
  sabría si el monto se escribió o se calculó, y editar un renglón dejaría el
  total viejo mintiendo. El monto se **recalcula en el server action**, que no le
  cree al campo del formulario: llega de sólo lectura, pero llega igual.
  La casilla se ata al tipo (`sumando = desdeItems && tipo === "Materiales"`) en
  vez de resetear el estado: si no, pasar a mano de obra dejaba el monto de sólo
  lectura y vacío, sin forma de escribirlo.

#### Un presupuesto, dos facturas
El proveedor puede partir un presupuesto en **dos facturas, una por socia**, para
repartir el crédito fiscal: la factura es de un solo CUIT
(`gastos.empresa_factura_id`) y así cada empresa computa su parte. En la app son
**dos gastos con el mismo `presupuesto_id`** —la FK no es única, no hizo falta
tocar nada— y cada uno con su titular. La plata cierra sola: el *Restante* del
rubro suma los dos contra lo cotizado.

Lo que sí hubo que resolver es el **doble conteo de materiales**. El material
entró una sola vez; partir la factura es un acto fiscal, no una segunda entrega.
Si se trae la lista del presupuesto en las dos facturas, Materiales muestra 6.600
ladrillos donde entraron 3.300, **y nadie avisa**. Por eso:

- El detalle va en **un** gasto y el otro queda sin items, enganchado igual al
  mismo presupuesto. Por eso el desplegable dejó de llamarse "Traer de un
  presupuesto" y ahora es **"Presupuesto del proveedor"**: hace dos cosas
  —vincular y copiar— y sólo la primera es obligatoria.
- Por eso también `getPresupuestosConItems` devuelve **todos** los de materiales
  y no sólo los que tienen items: al segundo gasto hay que poder vincularlo.
- Si los materiales ya están detallados en otra factura del mismo presupuesto,
  **no se traen** y se explica por qué, en ámbar, con un *"Traerlos igual"* por
  si de verdad fue una segunda entrega.
- La etiqueta del desplegable y la ficha del presupuesto dicen **cuánto se
  facturó contra él** ("ya cargado $ 1.000,00", "Facturado $ 1.000,00 en 1 gasto
  · restan $ 9.208.280,90"), que es lo que deja ver si falta la otra mitad.

Ojo con la **auto-exclusión**: al editar un gasto, lo suyo no cuenta como "otra
factura" (`otrasFacturas` filtra por `gasto?.id`). Sin eso, abrir el gasto que
tiene el detalle se avisaría a sí mismo y mostraría su propio monto como ya
cargado.

En la solapa Presupuestos, cada ficha abre **qué se cotizó** en un acordeón
—"7 materiales cotizados · $ 9.209.280,90"— con la tabla material / cantidad /
precio unitario / subtotal, en el mismo orden que el formulario. Antes la ficha
decía cuánto salía pero no qué era, y para verlo había que entrar a Editar. Sin
precio va **guion y no cero**, que se leería como gratis. Acá el `summary` no
lleva `display: flex` —el contenido es una línea sola— así que no hace falta el
truco del `span` para conservar el triangulito.

Ojo con el componente: `ItemsDeMaterial` guarda las filas en estado propio, así
que cambiarle `iniciales` no lo mueve. Traer otro presupuesto lo **remonta** con
un `key` que sube. Y tiene un prop `origen` que sólo cambia los textos (la
factura dice qué se compró; el presupuesto, qué se cotizó). Para que el
formulario pueda usar la suma de monto, avisa el total por `onTotal`: se le pasa
el `setState` de arriba **directamente**, porque su referencia es estable y si no
el efecto se dispararía en cada render.

`lib/items-material.ts` es el módulo puro que comparten los dos server actions:
lee las tres listas paralelas del formulario. `getPresupuestosConItems`
(`lib/presupuestos.ts`) devuelve los presupuestos que **tienen** items —uno sin
detalle sería un renglón que al elegirlo no hace nada— sin filtrar por estado,
porque del que se está por comprar es justamente del que todavía no se aprobó.

### Avances (hechos en la otra máquina)
Historial por período: se carga cuánto se avanzó en esos días, no el total; el
acumulado lo arma la suma. El estado sale del acumulado (no se elige). El avance
general pondera cada rubro por lo que cuesta: su **mejor costo conocido**, que
es la cotización aprobada si ya la hay y si no el estimado del cómputo, rubro
por rubro (20/11/2026). Un rubro sin ninguna de las dos pesa cero y queda
afuera del ponderado, en vez de entrar con peso inventado; sólo la obra que no
tiene ni cotizaciones ni cómputo cae al promedio simple. La fórmula está en
`lib/avances.ts` y, igual, en la vista `obra_resumen` de la base.

**La carga a mano, tarea por tarea** (25/11/2026; el usuario: "la parte manual
hay que ver cómo tener una lógica similar al marcado del 3D"). Migración
`20261128100000_el_avance_se_carga_por_tarea` (la aplica el usuario): tabla
`avances_de_tarea` —tarea, cantidad en su unidad, día, comentario—.
- **La pantalla del rubro** lista sus tareas del cómputo (`getTareasConAvance`,
  `lib/avance-del-rubro.ts`) con lo que tiene el cómputo, lo hecho (3D + a
  mano, con su %), un campo "Hoy" en su unidad y en cuánto queda; abajo, el día,
  qué se hizo y **cuánto suma al rubro**, calculado mientras se escribe. Sin
  tareas en el cómputo, el formulario de porcentaje de siempre.
- **La misma cuenta que el 3D**: `rehacerCargasDelRubro` junta lo marcado en el
  3D y lo cargado a mano en `cargasDelPlano` —cada tarea pesa lo que cuesta;
  lo hecho de cada una se suma con tope en su cantidad— y rehace las cargas
  `desde_el_plano` del rubro. `marcarEnElPlano` usa la misma función. El
  comentario dice de dónde salió ("Marcado en el 3D: 3 cosas · Cargado por
  tarea: 1 carga").
- **3D y a mano van de la mano** (pedido del usuario: "si pongo a mano 10 ml
  de buña, después en el 3D me tiene que mostrar que ya hay 10 ml
  realizados"). Cada tarea que viene del plano (`enElPlano`: alguna medición
  de su renglón es de origen plano) tiene en la pantalla del rubro un botón
  negro **3D** que abre el 3D en Avance con esa tarea (`?desde=avance:<rubro>`,
  y el volver dice "Avance" y vuelve al rubro). "Hecho" dice de dónde salió
  (en el 3D, a mano, o los dos). En el 3D, el total de la tarea suma lo
  cargado a mano (`aMano`, de `avances_de_tarea`) y lo dice aparte; como no
  tiene piso, entra mirando todos los pisos. "Hoy" no se completa con lo
  marcado en el 3D: el 3D ya lo guarda al marcar y se contaría dos veces.
- **Lo de a mano y lo del 3D se suman** (`hechoDeTarea`), piso por piso y con
  tope en lo que tiene cada piso: "si en el 3D marqué 10 % y a mano 10 %, el
  avance es 20; no en el 3D es tanto y a mano tanto, es confuso". Lo de a mano
  es lo hecho que no se marcó cosa por cosa; en el 3D se pinta en verde claro
  sobre lo pendiente, así no se pisan. (Un rato valió el mayor de los dos,
  pensando que lo de a mano eran las mismas cosas que después se marcaban: al
  usuario le resultó confuso y se volvió a sumar.) Ni el rubro ni el 3D
  desglosan "tanto en el 3D, tanto a mano": un solo número.
- **A mano, piso por piso** (pedido del usuario: "que detecte como el cómputo
  los cálculos por piso… se despliegan como acordeón los pisos, cada uno con
  sus m², y ahí completo; si fueron 10 % se pinta el 10 de alguna superficie
  en color clarito"). Migración `20261129100000_el_avance_a_mano_va_por_piso`:
  `avances_de_tarea.piso` (null: sin piso). Los pisos de una tarea salen de
  sus mediciones del plano en el cómputo (el renglón "1.º piso" es el piso
  que se llama así, `nombreDePiso`). En la pantalla del rubro, una tarea con
  pisos se despliega y cada piso lleva lo que tiene, lo hecho y un campo de
  **porcentaje** (`pct_<tarea>_<piso>`), que se guarda como cantidad de ese
  piso; sin pisos, un campo en su unidad. La cuenta es por tarea **y piso**:
  en cada uno, lo marcado más lo de a mano; lo sin piso, aparte. En
  el 3D, en cada piso, lo de a mano que falta ubicar se pinta en **verde
  claro** sobre las cosas pendientes de la tarea, en el orden del dibujo,
  hasta cubrirlo; marcándolas pasan a verde.
- **Inicio y fin** (migración `20261130100000_el_avance_tiene_inicio_y_fin`:
  `fecha_inicio` en `avances_del_plano` y `avances_de_tarea`; null es en el
  día). La carga a mano y el marcado del 3D eligen "En el día" o
  "Desde/hasta" (`ElegirFechas`), para saber cuántos días llevó. Las cargas
  del rubro van desde el primer inicio de lo que las hizo hasta su día.
- **Un solo historial** (el usuario: "cargado por tarea e historial deberían
  ser lo mismo"): período, días, tarea, piso, avance (un solo número: la
  cantidad, o "+15 %" en las de antes), qué se hizo y quién. Junta lo cargado a
  mano (se borra desde ahí), lo marcado en el 3D por día, tarea y piso (con su
  botón 3D) y los porcentajes del rubro de antes (se editan). Las cargas que
  arma el sistema no se listan: son la suma de esto. Arriba, sin el texto
  "N cargas desde…".

### Documentos (hechos en la otra máquina)
Se clasifican por dos ejes: **ámbito** (de obra / de proyecto / administrativa
/ lote) y **rubro**. Administrativa y Lote van por título en vez de rubro —el
boleto de compraventa o la escritura no son de un rubro de construcción, igual
que un seguro no es de albañilería—. Un documento puede tener varios archivos
(PDF + DWG). Versiones: "Nueva versión" deja la anterior Obsoleta sola; el
encadenado es explícito (`reemplaza_a`). `getTitulosUsados` da los títulos ya
usados **agrupados por ámbito**, para no sugerir "Escritura" al cargar un aviso
de obra. Desde la solapa Lote, el botón **Documentación** entra ya filtrado
(`documentos?ambito=Lote`).

### Ficha de obra (hecha en la otra máquina + esta)
`domicilio` (calle y altura, aparte de `ubicacion` = localidad),
`unidades_funcionales`, `pisos` (número sobre PB), `valor_m2_usd`. El listado de
obras muestra domicilio/unidades/pisos, no el total gastado; el
nombre/domicilio/localidad van en tres escalones de jerarquía.

### Superficies (dos campos a mano)
Dos números directos: **superficie de construcción** (`sup_construccion_m2`, lo
que se levanta, con muros) y **superficie de venta** (`sup_venta_m2`, la neta
vendible de las unidades). Son distintos y no se derivan uno del otro: un depto
vende 35 m² y se construye 36. Se cargan a mano en Editar obra. (Hubo un intento
con desglose cubierta/semi/descubierta + coeficientes; se simplificó a dos
campos.) La superficie del **lote** (terreno) va aparte, en la solapa Lote
(`lote_superficie_m2`).

`lib/superficies.ts` (puro, sin base) devuelve las dos. Con ellas —más el valor
del lote— salen: incidencia del lote, valor del m² de obra (gastado /
construcción) y valor del m² de venta (gastado / venta). El gastado/m² se muestra
sobre las dos superficies; el objetivo y el desvío van sobre la de construcción.

La **incidencia va siempre sobre la superficie de venta**, nunca sobre la de
construcción: lo que se recupera es lo vendible, así que es contra eso que se
mide cuánto pesa la tierra. Se mostraban las dos y sobraba una.

### Superficies de venta marcadas en las plantas (13/12/2026)
Pedido del usuario: marcar sobre el PDF de cada planta lo que se vende, como la
herramienta de ambiente, desglosado en **cubierto, semicubierto y descubierto**,
cada tipo a un **porcentaje de venta** (cubierto 100 %, semicubierto 50 %…), y
que eso alimente Datos de obra "avisando que anula lo cargado a mano". Con eso
salen el valor del m² de venta y la incidencia del lote. Vuelve el desglose
que antes se había simplificado, pero ahora medido y no tipeado.

- **Modo Venta** en el editor de plantas (al lado de Electricidad), con la
  herramienta **Superficie**: un contorno que se dibuja y corrige igual que un
  ambiente o un cajón. Va en `dibujo.superficies` (`lib/planta-superficies.ts`:
  tipo, nombre, puntos, `porcentaje`). Sólo se ve en su modo: en los otros
  tapaba el dibujo.
- **Porcentaje por tipo y cada una el suyo** (respuesta del usuario): los tres
  de la obra van en `obras.venta_pct_*` (se cargan en Datos de obra, arrancan
  100/50/25); `porcentaje` null en la superficie es "el de su tipo".
- **m² de obra** = cubierta + semicubierta **enteras**, sin porcentaje (el
  usuario: "de las plantas saco los m² de obra y los m² de venta"; la regla
  de qué entra la elegí yo y se la dije). Lo descubierto no es construido. Un
  hall común se marca cubierto al 0 %: suma a la obra, no a la venta.
- **m² de venta** = cada superficie por su porcentaje. Las dos, por los pisos
  iguales de su planta (`plantas.repeticiones`).
- Los totales se guardan en `obras.sup_venta_plantas_m2` y
  `sup_construccion_plantas_m2` (`recalcularSuperficiesDeLasPlantas`, en
  `lib/superficies-de-plantas.ts`), al guardar una planta, la definición de
  pisos, la obra (los porcentajes) o al borrar una planta. Así Beneficio, Lote,
  Estado y el Resumen los leen sin abrir los dibujos.
- **Las de las plantas mandan**: `lib/superficies.ts` las prefiere si no son
  null. Lo cargado a mano **no se pisa**: queda guardado, Datos de obra lo
  muestra como "reemplaza los X m² cargados a mano" (el campo, de sólo
  lectura, con lo de las plantas) y vuelve solo si se borran todas las marcadas.
- El aviso sale al cerrar la **primera** superficie de la obra, si hay m²
  cargados a mano (`preguntar`, "Marcar igual").
- **3D**: una lámina de 4 cm sobre el piso, del color de su tipo (azul,
  verde agua, ocre: los mismos del plano), con su capa de vista
  "Superficies de venta" **apagada de entrada** —tapaba el piso y el
  avance—. Su ficha dice entera, porcentaje y de venta. No llevan tareas.
- Pozo: el Enter que cierra un contorno tiene que hacer `preventDefault`. Si
  cerrar abre una pregunta, el foco ya está en su Cancelar y el mismo Enter lo
  apretaba (la superficie no se creaba y no se veía por qué).
- Probado en Andonaegui (planta tipo, 4 pisos): 46,28 m² semicubierta al 30 %
  → 13,88 m² por piso, 55,54 m² de venta y 185,12 m² de obra en la obra; al
  borrarla volvieron los 420 / 378 m² de a mano.

### Muro arrastrado entero: se apoya en una línea (13/12/2026)
Pedido del usuario: "los muros se deberían mover más simples… lo quiero correr a la línea guía".
Agarrado del cuadradito del medio, si una de sus caras —o la línea con que se
marcó— pasa a menos del imán de una línea **casi paralela** (hasta 5°:
`GIRO_PARA_APOYAR`) —una auxiliar, la línea o una cara de otro muro, el
borde de una capa—, el muro gira lo que le falta sobre el medio de esa cara
y se asienta entero en ella. Así un muro apenas torcido queda derecho de un
solo arrastre. Si no hay dónde apoyarlo, sigue el imán de antes (una punta o
su medio a una esquina o una línea). Cerca del tramo y no de su
prolongación: un muro lejano en la misma línea no lo agarra. Probado con un
muro torcido ~4° contra una auxiliar: quedó con su cara justo en ella.

### Esquinas de muros sin juntas donde sigue el mismo material (13/12/2026)
Pedido del usuario: en una esquina se veía un cuadradito en el revoque de
afuera, otro en el de adentro y una diagonal en el ladrillo. Tres cosas:
- `franjasEnPlanta` corta también las **capas** a inglete en una L: la cara
  hasta la cara del otro, el borde contra el ladrillo hasta el del otro. Antes
  cada capa seguía hasta la cara del otro muro y las dos se pisaban.
- En el editor, las capas se dibujan por lados (`lineasDeCapas`): un lado que
  coincide con uno de la capa de otro muro **del mismo material** —las mismas
  tareas en ese lado de su tipo de muro— no se dibuja. Vale para la esquina y
  para dos muros en línea. Si el material cambia, la junta queda.
- La diagonal era el trazo negro de abajo asomando por el borde suavizado de
  los dos rellenos blancos: el relleno lleva un trazo blanco de 1 y el negro
  pasó de 3 a 4, así de afuera se ve igual.
El 3D usa las mismas franjas: las capas ya no se encastran en las esquinas.

### Cota del muro que se escribe, y el punto del teclado numérico (13/12/2026)
Pedido del usuario: "editar la cota directamente poniendo el número" y que
el punto del teclado numérico sea coma "para todos los números".
- `CotaDeMuro`: con un clic en el número del muro elegido aparece un campo;
  Enter (o salir del campo) le da ese largo terminado con `darLargo`, como el
  Largo del panel —la punta fija queda—. Escape cancela. Se abre en el
  `onClick` y no al apretar: el foco que el lienzo toma con el clic lo
  cerraba en el acto.
- `CampoNumero` (`PanelPropiedades.tsx`) pasó de campo de número del
  navegador a texto con `inputMode="decimal"`: muestra y acepta coma (y punto),
  y las flechas suben y bajan de a un paso como antes.
- `components/PuntoDelTecladoNumerico.tsx`, en el layout raíz: en todo campo
  de texto con `inputMode="decimal"` la tecla `NumpadDecimal` escribe una coma
  (`execCommand("insertText")`, así entra al deshacer y React se entera). En
  un nombre o un mail el punto sigue siendo punto; los `type="number"` del
  navegador ya toman el punto y no aceptan coma, quedan como están.
- Probado: cota 5,17 → "4" + punto del teclado numérico + "5" → 4,50 m; en el
  panel, flecha arriba 4,5 → 4,51.

### Cajones y banquinas contra la punta terminada del muro (13/12/2026)
Pedido del usuario: no podía armar la unión de un cajón de durlock o una
banquina con la punta de un muro que lleva revoque.
- Al **correr un lado** (de cajón, banquina, ambiente, losa, buña) el lado se
  frenaba sólo a la altura de las esquinas del ladrillo, los ambientes y la
  estructura. Ahora usa las mismas que atraen al dibujar (`verticesMenos`):
  la cara terminada con sus capas —también la de la punta—, los cruces de las
  auxiliares, el punto guía; y además las **auxiliares paralelas** al lado.
- `verticesMenos` suma las esquinas de **cajones y banquinas**: uno se dibuja
  y se arrastra contra el otro.
- Probado: el lado del cajón del Dormitorio Frente, soltado a ~2 px de la
  punta del muro de 0,60, quedó en la cara del revoque (3041,12), no en el
  ladrillo.

### Pintura en 3D que da la vuelta en la punta del muro (13/12/2026)
Pedido del usuario: en una punta con revoque y pintura, en el 3D asomaba el
canto gris del revoque entre la pintura del costado y la de la punta. La
pintura se levantaba sobre los puntos de la cara (`en(s0, n0)`), que en la
esquina quedan un revoque más acá del canto de afuera. Ahora usa los puntos
de la pieza ya a inglete (`pieza.puntos[0..1]`, que `piezasDeCapas` une con
la pintura de la otra cara) y les suma la piel hacia afuera. Verificado con la
planta tipo guardada (muros fc47ddac y 069efb05): la pintura de los costados
termina en 3041,09 —el canto del revoque— y no en 3037,29.

### Cotas de la puerta y pegada al medio del muro (13/12/2026)
Pedido del usuario: "cuando se coloca una puerta también debería mostrar las
cotas … detectar el centro de los muros".
- `tramoDeAbertura` (en el editor): el tramo libre de la cara del muro hacia
  donde abre —con `tramoLibreDeCara`, como las cajas: lo cortan los muros que
  llegan y los otros vanos—, las jambas y las dos distancias.
- `CotasDeAbertura`: de la cara de cada muro a cada jamba. Se ven con la
  previa al colocar (más tenues) y con la abertura elegida; en la elegida el
  número se toca y se escribe (con coma o punto), y la abertura se corre a esa
  distancia.
- `pegadaAlMedio`: al colocar, en la previa y al deslizarla, si el centro
  pasa a menos del imán del medio del tramo libre, se pega ahí.
- Probado: P1 de 0,895 en el muro de 0,97 del Pasillo Frente → 0,06 / 0,06
  pegada al medio; escribiendo 0,10 arriba quedó 0,10 / 0,02.

### Avance en 3D: el tilde al instante, y en amarillo lo empezado (13/12/2026)
Pedido del usuario: el tilde tardaba en ponerse verde, y una tarea con
subtareas —látex de cielorraso, con su enduido y fijado— con sólo la subtarea
hecha tenía que verse en amarillo: ahí falta terminar algo.
- `Edificio3D`: `alInstante` guarda lo recién tildado o destildado y se
  superpone a las marcas del servidor (`marcasDelServidor`) hasta que éstas
  ya lo dicen; si guardar falla, se saca. La cantidad sale del modelo, como la
  calcula el servidor. El tilde ya no se bloquea mientras se guarda.
- `empezadasDeLaTarea`: las cosas con alguna subtarea marcada (`madre` = la
  tarea que se mira) y la tarea sin marcar van como "aMano" (amarillo). En la
  lista, la tarea dice "En curso" en amarillo.
- Probado en el baño del 4.º piso (enduido hecho, látex no): amarillo y "En
  curso"; tildado el látex, verde y 25 % al instante con el servidor todavía
  guardando; destildado, quedó como estaba (sin marcas de látex en la base).

### La app en la tablet y el celular: menú y pantallas (13/12/2026)
Pedido del usuario: desde el celular "no es lo más cómodo visualmente". La
página medía 678px en una pantalla de 375px y el teléfono la achicaba entera.
- `app/celular.css` (importado en `app/layout.tsx`): las media queries, con
  `!important` porque los estilos van inline. Muchas reglas reconocen un
  estilo por cómo React lo escribe en el atributo (`[style*="…"]`), así se
  ajusta todo lo que comparte un estilo de `components/ui.ts` sin tocar
  pantalla por pantalla. Tres tamaños:
  - ≤1024px: las tablas se corren de costado dentro de su lugar; la lista de
    Gastos (`.tabla-de-gastos`) pasa a tarjetas —destino y monto arriba, el
    detalle, y al pie fecha, rubro, tipo, comprobante y pago—, con los
    filtros en una fila.
  - ≤900px: lo que va en fila baja de línea cuando no entra; el formulario
    con su resumen al costado, uno abajo del otro; Presupuestos
    (`.resumen-de-rubro`) en dos columnas.
  - ≤700px: la barra lateral se esconde y la abre un botón de tres rayas
    (`MenuEnCelular`, en `ObraSidebar` y `AppSidebarRail`; tocar un destino
    o afuera la cierra); márgenes chicos (`.marco-de-pantalla`, que pone
    `AppShell` y la lista de obras); grillas anchas a una columna; tarjetas
    de un número en una línea; títulos de 28px; campos de 16px (el iPhone
    agranda la página con menos).
- El editor de plantas y el 3D (`.marco-completo`) quedan afuera de las
  reglas generales: tienen su propio armado. El 3D en el celular queda para
  después.
- Ojo: el servidor de prueba no tomaba los cambios de `globals.css` sin
  reiniciarse; por eso las reglas viven en su propio archivo.
- Probado: 27 pantallas en 375px y 23 en 768px sin pasarse del ancho; el
  menú abre, navega y se cierra; los filtros de Gastos se abren; en 1366px
  todo igual que antes.

### Electricidad: el armado Cambre como una tapa de 4 módulos (13/12/2026)
Pedido del usuario: una TUG con un toma doble Siglo XXII blanco lleva caja,
bastidor, el toma y una tapa blanca de 4 módulos; "un gráfico de 4 módulos y
ahí voy agregando qué llevan".
- `lib/planta-electricidad.ts`: el bastidor rectangular tiene 4 módulos (antes
  3 lugares) y el mignon 2. Cada pieza de `MODULOS` dice cuántos `ocupa`:
  tecla, combinación, pulsador, TV y datos, 1; toma 10 A y 20 A, 2; toma doble
  10 A, 4. `entra`, `ocupados` y `losQueEntran` reemplazan al `slice` por
  cantidad. La tapa es de los módulos ocupados (1 a 4).
- La boca en muro suma `color` (blanco o gris, como el catálogo Cambre) y
  `horizontal` (la rectangular acostada: `cajaDe` cambia ancho y alto, y así
  la dibujan el plano y el 3D). Lo guardado antes sale blanco y parado.
- Los módulos y las tapas llevan el color en el nombre del material ("Tapa
  Cambre 4 módulos blanca"). Los nombres de antes siguen en
  `PIEZAS_DE_ARMADO` (`PIEZAS_DE_ANTES`) para que al pasar al cómputo se
  reemplacen y no queden repetidos; esos materiales viejos no tenían precio.
- `ElectricidadDeLaPlanta`: `ArmadoDeLaCaja` dibuja la tapa de frente
  (`TapaCambre`, proporción 81 × 116) con su ventana de módulos y cada pieza
  del largo que ocupa (`DibujoDeModulo`); tocar una la saca. Al lado, las
  piezas para sumar con los módulos que ocupan; la que no entra, apagada.
  Arriba, Vertical/Horizontal y el color.
- Una caja guardada con más de lo que entra (tres teclas y una toma) se
  queda con lo primero que entra.
- Probado en la herramienta Caja en muro, sin guardar: toma doble llena la
  tapa y apaga lo demás; acostada y gris; tecla + combinación + TV + datos.

### Electricidad: lo que es la caja sale de lo armado (13/12/2026)
Pedido del usuario: una tecla de un efecto y otra de combinación en la misma
tapa tienen que verse así en el plano; "más rápido armar lo que dice que es
desde el gráfico de los módulos".
- `simboloDelArmado` (lib/planta-electricidad.ts): sólo teclas → llave de
  tantos efectos (la de combinación sola, "Comb."); sólo tomas → TUG, o TUE si
  hay una de 20 A; sólo pulsadores → pulsador. Si mezcla o lleva TV/datos, o
  la caja es de otra cosa (aplique, sensor), queda lo que era. Al cambiar, la
  altura y la tarea siguen como al elegir el símbolo a mano.
- El símbolo de llave dibuja un brazo por tecla de la tapa y el de
  combinación con doble remate (`Trazos` recibe `modulos`); hasta 4 brazos.
- `nombreDeBoca`: el título dice "Llave de 2 efectos · 1 de combinación".
- Probado con Caja en muro, sin guardar: tecla + combinación → 2 ef. con un
  brazo de combinación; sacar la tecla → Comb.

### Electricidad: los centros de techo se acotan a las paredes (13/12/2026)
Pedido del usuario: "cuando pongo bocas de iluminación en cielorrasos no
detecta las cotas desde las paredes para poder ubicar los centros".
- `cortesDeCentro` (lib/planta-electricidad.ts): desde el centro, un rayo en
  cada una de las cuatro direcciones del muro más cercano hasta la primera
  cara de muro que corta. Así en un ambiente girado van derechas con sus
  paredes.
- `CotasDeCentro` (ElectricidadDeLaPlanta) dibuja las cuatro cotas con su
  marca a 45° en la pared. Salen con el centro elegido, con el recién puesto
  (la herramienta Centro ahora recuerda el último, como la caja) y, más
  claras y sin tocar, con el que se está por poner.
- Tocar un número y escribir la medida corre el centro sobre esa línea hasta
  quedar a esa distancia de esa pared; la otra dirección no se mueve.
  `cambiarBoca` acepta `p` para los centros.
- Arreglo de paso: al tocar el número de una cota de caja o de centro, el
  clic enfocaba el plano y el campo se cerraba solo; ahora `preventDefault`.
- Probado en el Estar-Comedor Frente, sin guardar: 2,47 → 1,50 a la
  izquierda y la derecha pasó de 3,07 a 4,04.

### Cómputo: el desglose muestra la cantidad en la obra (13/12/2026)
Pedido del usuario: con 8 tomas, 4 simples y 4 dobles, el desglose decía 0,5
de cada tapa y se leía mal; "mostrar el total según la cantidad".
- Primero fue una columna de sólo lectura al lado de "Cant. por un". El
  usuario: "ese 0,5 es confuso, ¿cómo sería medio módulo?". Ahora, en la
  obra (con algo computado), **la cantidad se escribe y se lee para la obra
  entera**: 8 cajas, 4 tapas de 2 módulos, 4 de 4. `NumeroEscalado` muestra
  lo guardado por lo computado y divide lo que se escribe; mientras se
  escribe queda lo tecleado tal cual. También el consumo en kg de los
  materiales con envase.
- Lo guardado sigue siendo por unidad (numeric 14,4): si cambia la medición
  la cantidad acompaña, y es la composición que va al catálogo. En el
  catálogo, o con la medición en cero, la columna vuelve a ser "Cant. por un".
- Probado sin guardar: 6 tapas a $ 1.000 → $ 6.000 en la obra y $ 750 por
  toma.

### Electricidad: herramientas de Corrientes débiles y de Tablero (13/12/2026)
Pedido del usuario: una herramienta de corrientes débiles —portero, timbres,
campanillas, en pared o cielorraso— en verde, y una de tableros, en rojo,
donde se elige el tipo de tablero de cada unidad o sector. El timbre y el TS
salen de Caja en muro.
- `SIMBOLOS` lleva `sistema`: fuerza (Caja en muro y Centro, el color de
  siempre), debiles (verde #15803d) y tablero (rojo #b3121b). `colorDeSimbolo`
  pinta el símbolo, el ícono y el encabezado; `SelectorDeSimbolo` muestra sólo
  los de la instalación del símbolo, así cada herramienta y cada ficha tienen
  los suyos.
- Débiles: Portero eléctrico (1,40), Pulsador de timbre (1,20, módulo
  pulsador Cambre), Campanilla (2,20 o en el cielorraso), Toma de TV y Toma
  de datos (0,30, su módulo). La herramienta pone en el muro si el clic cae en
  uno y el símbolo puede; si no, y puede ir al techo (la campanilla), en el
  cielorraso, con las cotas de los centros. La campanilla y el portero no
  llevan armado Cambre (`llevaArmado`): los cubre el artefacto.
- Tableros: TP (lleno) y TS (medio lleno). Cada uno con su `gabinete`
  (montaje de embutir o exterior, y para 2 a 48 módulos DIN), que es lo que va
  al desglose: "Tablero de embutir 12 módulos DIN". Sin caja ni armado. En el
  plano y el 3D mide como su puerta (filas de 12 módulos de 18 mm).
- Las bocas guardadas antes siguen: la campanilla y el TS de antes salen en
  sus colores nuevos; el TS viejo, con gabinete de embutir de 12.
- Tareas por el nombre: el tablero toma "Tablero de electricidad"; lo débil,
  si el catálogo no tiene una tarea que lo nombre (portero, timbre, TV…), la
  de boca en general.
- Probado sin guardar: la campanilla al muro y al cielorraso; el TS con su
  gabinete; Caja en muro sin timbre ni TS.
- Después: el usuario creó "Boca de portero electrico" en el catálogo y su
  portero había quedado con "Boca de electricidad" fija. Al elegir un símbolo
  la tarea ahora sólo queda puesta si una del catálogo lo nombra
  (`tareaPropia`); si no, queda sin elegir y cuenta en la de boca en general
  por el símbolo, y toma sola la propia cuando se crea.


### Imagen de portada
El listado de obras (`/`) muestra una imagen por obra, **apaisada 16:9**
(08/10/2026; pasó por 16:9, 4:3 y cuadrada antes de volver acá), para que las
tarjetas queden parejas entre sí tenga o no imagen cada una (sin imagen va un
bloque gris del mismo tamaño, no se achica la tarjeta). Se carga desde Editar
obra → Datos obra, con un encuadre a mano en el navegador
(`components/ImagenPortadaForm.tsx`): el usuario arrastra para mover y desliza
para acercar. Lo que se sube a Drive **ya sale armado** a 960×540: no se
guardan coordenadas, es una imagen más, lista para mostrar tal cual.

**El zoom mínimo entra la foto entera, no la que cubre el marco.** Era al
revés —`object-fit: cover`, nunca un borde vacío— y el usuario lo cambió: una
foto de obra recortada a la fuerza pierde justo el edificio. Lo que sobra a
los costados se rellena con el gris de la tarjeta (`#f4f4f4`), así que el
borde no se ve en el listado. Desde ahí se puede acercar hasta llenar el
marco. El alto del marco se **deriva** de la proporción de salida en vez de
escribirse a mano: con un alto redondeado, el encuadre guardado quedaba
corrido respecto del que se vio. Y el lienzo final se dibuja con la misma
cuenta que la vista previa (centrado, corrido por el pan, en la escala del
zoom) en lugar de calcular un rectángulo de recorte: alejada, la foto no cubre
el marco y ese rectángulo caería fuera de la imagen.

La grilla del listado (`obraGrid`) **ocupa todo el ancho, con un techo de
cuatro por fila** (08/10/2026; antes eran tarjetas de 264 px centradas, que en
un monitor ancho dejaban medio pantalla vacía a los costados). Es
`repeat(auto-fit, minmax(max(calc(25% - 18px), 280px), 1fr))`: el `calc`
descuenta las separaciones del 25% —sin eso entran tres y no cuatro—, el `max`
con los 280 px de ancho mínimo hace que baje sola a tres, dos o una columna al
angostarse, y `auto-fit` colapsa las columnas que sobran, así que con tres
obras cada una se estira a un tercio de la pantalla.

Mismas cuatro columnas que gastos/presupuestos/lote_pagos para su comprobante
(`imagen_drive_id`, `imagen_nombre`, `imagen_mime`, `imagen_tamano`), esta vez
en `obras` directo —una imagen por obra, no hace falta tabla aparte—. Subida y
borrado son server actions normales (`subirImagenObra`/`eliminarImagenObra` en
`app/obras/actions.ts`) que el componente llama **directo como función**, sin
`<form action>`: el archivo ya llega recortado desde el cliente, así que no
hay nada que un formulario nativo agregue.

Ojo, esto ya nos pasó: el componente necesita `key={obra.imagen_drive_id}` en
la página de Editar. Guardar redirige a la misma ruta, y sin la key React
reusa la instancia vieja —se queda mostrando "Guardando..." con el recorte
anterior en vez de la portada nueva—. Mismo problema que el filtro de Pagos
del lote, mismo arreglo.

### Solapas agrupadas (hecho en la otra máquina)
Las solapas de una obra están en dos grupos: **Economía** (Balance, Gastos,
Ingresos, Flujo, Lote, Dólares, Beneficio) y **Obra** (Estado, Presupuestos,
Avances, Fotos, Documentos, Rubros, Materiales).

### Prefactibilidades (estudios de terrenos en CABA)
Solapa nueva en la barra general y botón **Estudio prefactibilidad** al lado
de "Nueva obra" en la portada. Los estudios **no tienen nada que ver con las
obras**: son lotes que se evalúan antes de comprar, y la mayoría no llega a
obra. Tabla `prefactibilidades`, sin FK a `obras` ni a `empresas`; **sólo el
administrador** la ve y la toca (los usuarios de empresa ven las obras donde
participan, y un lote en estudio no es de nadie). Si un lote se compra, la
obra se crea aparte, como siempre.

**Se carga sólo la dirección** (24/09/2026). El alta pide calle y altura y
el resto lo contesta la Ciudad: `lib/ciudad.ts` (SÓLO SERVIDOR) normaliza
con USIG, ubica el centroide de la parcela y le pide a la API de Ciudad 3D
la ficha catastral (SMP, frente, fondo, superficie, lo construido según
AGIP) y la normativa (altura máxima y plano límite, superficie edificable en
planta, FOT, mixtura de usos, distritos especiales y APH, catalogación,
afectaciones, plusvalía, parcelas linderas, links al croquis de parcela).
`valoresDesdeCiudad` lo vuelca en las columnas del estudio. La unidad de
edificabilidad sale de la altura con la misma tabla que usa Ciudad 3D (9 →
U.S.A.B 0, 12 → U.S.A.B 1, 14,6 → U.S.A.B 2, 17,2 → U.S.A.M, 22,8 →
U.S.A.A, 31,2 → Corredor Medio, 38 → Corredor Alto; está en
`lib/prefactibilidad.ts`) y **las plantas son las del Código por unidad**:
PB + 2, 3, 4, 5, 7, 10 y 12 respectivamente. No es una división por altura
de piso —a 3 m por planta 14,6 m daban PB + 3, y el estudio a mano de
Andonaegui 1229 dice PB + 4—. Para una altura que no es la de una unidad
(enrase, área especial) se estima con PB de 3,4 m y pisos de 2,8 m, que
reproduce la tabla entera. Las respuestas crudas quedan en `ciudad` (jsonb)
con la fecha y los avisos de lo que no contestó.

**Todo se corrige a mano desde Editar**, y la ficha marca cada dato
corregido con el valor que traía la Ciudad: compara la columna contra
`valoresDesdeCiudad(ciudad)`, no hay una tabla de fuentes. *Actualizar
desde la Ciudad* vuelve a consultar —por SMP si lo hay, que es exacto; si no,
por dirección— y pisa las correcciones. **Lo que la Ciudad no contesta al
actualizar no borra lo que contestó antes** (`fusionarConsultas`): pasó que
un Actualizar con Ciudad 3D caído dejó un estudio sin normativa. Se conserva
pieza por pieza y el aviso dice de qué fecha es lo que quedó. Lo que la Ciudad no da se carga a
mano: valor del terreno, tipo de desarrollo, LFI y LIB numéricas (sí da la
huella, `sup_edificable_planta_m2`, que manda sobre frente × LFI en el
cálculo), patios, usos permitidos. La ficha es de sólo lectura con Editar
como acción, como la del gasto. Estado del estudio: En estudio · Interesa ·
Descartado.

Las cuentas viven en `lib/prefactibilidad.ts`, **puro** como `lib/reparto.ts`,
para probarlas contra lotes de prefactibilidad conocida sin levantar nada.
Primera aproximación con las simplificaciones del alcance inicial: lote
regular entre medianeras, un solo cuerpo a todo el ancho, hasta la LFI (o el
fondo si el lote es más corto) menos el retiro de frente, por PB más las
plantas cargadas. Da superficie del lote (la cargada, o frente × fondo), área
edificable en planta, superficie construible e **incidencia por m²
construible** —el número que compara lotes— y por m² de lote. Lo que no se
puede calcular da `null`, no cero: cero se leería como "no se construye".

La idea completa (spec del 24/09/2026, guardada en la memoria de Claude) tiene
cuatro etapas: 1 normativa; 2 recomendación programática (deptos, oficinas,
locales, cocheras, puntuadas por normativa, geometría, ubicación y
eficiencia, siempre explicando el porqué); 3 económica (vendible, eficiencia
= vendible / construida, plusvalía, tres alternativas A/B/C); 4 diseño
generativo de plantas. Sin IA: reglas y geometría, con los parámetros
editables desde un panel interno.

**El volumen en 3D** (`components/VolumenLote.tsx`, SVG puro, sin librería,
como la torta). El lote es el polígono real del catastro
(`catastro/geometria`, guardado en `ciudad`) pasado a metros en
`lib/geometria.ts`; sin polígono, un rectángulo de frente × fondo. La
huella edificable no viene como polígono sino como superficie, así que se
recorta como la banda desde el frente cuya área es esa (recorte por
semiplano y bisección sobre la profundidad): es lo que hace la LFI en un
lote entre medianeras, sobre la forma real. El frente es el lado más cercano
a la puerta que dio USIG; sin puerta, el lado más corto. Se levanta hasta la
altura máxima con una línea por planta (PB 3,4 m, pisos 2,8 m), el plano
límite va punteado si está más arriba, y se gira arrastrando. Es la
envolvente, no un proyecto: sin patios ni núcleo.

**Plusvalía** (Ley 6062, `plusvaliaUva` en `lib/prefactibilidad.ts`): se
paga en UVA por los m² que el Código nuevo deja construir de más respecto
del CPU. La fórmula salió de los números de `calcular_plusvalia` de Ciudad
3D y cierra exacta: capacidad del CPU = FOT × superficie de la parcela ×
1,25 (premios), y sobre el exceso incidencia (UVA/m²) × alícuota × 0,8. En
Núñez 4167 (053-128-020) da lo mismo que la API para 400, 800, 1.000 y
1.200 m²; en Andonaegui 1229 el CPU permitía 984,75 m² y no paga. La ficha
lo calcula en vivo sobre la superficie construible del estudio —sigue a las
plantas corregidas— y dice "No paga" o cuánto en UVA, pesos (UVA de
ArgentinaDatos, serie del BCRA, guardada en `ciudad.uva`) y dólares al blue.
En la consulta se le pide además a Ciudad 3D el monto para la superficie
estimada (`ciudad.plusvaliaCiudad`) y, si difiere de la fórmula en más de
una UVA, la tarjeta lo dice: es el chequeo de que la fórmula sigue vigente.

**Tipologías** (`lib/tipologias.ts`, puro; el panel es
`components/Tipologias.tsx`). De frente, profundidad edificable (la de la
huella, no el fondo), huella, plantas y mixtura, el motor deduce: el
**núcleo** (ascensor obligatorio desde PB + 4, escalera de dos tramos, m²
por planta y dónde va), la **planta tipo** entre cuatro candidatas —pasante,
frente y contrafrente, dos al frente, cuatro por planta— con el motivo de
cada descarte, las **unidades** con sus m² y dormitorios (por superficie:
hasta 38 monoambiente, 55 un dormitorio, 75 dos, más tres), el **patio
auxiliar** junto al núcleo, los **retiros** (frente, LFI, lo que queda entre
altura máxima y plano límite), y cuatro **alternativas de programa**
—vivienda, vivienda con local, vivienda con cocheras a nivel, oficinas con
local— con PB, unidades, vendible, eficiencia, a favor, en contra, alertas y
un puntaje 0-10 promedio de normativa, geometría, ubicación y eficiencia; la
mejor queda como recomendada. El modelo es una banda del frente, una banda
del medio de 5 m con núcleo y patio, y una banda del contrafrente; las
cocheras van en PB a nivel, en filas de 2,5 × 5 m con calle de 3 m, y el
subsuelo se descarta si la rampa al 20 % no entra. "Avenida" se lee de la
dirección normalizada de USIG (`AV.`).

**La planta tipo se dibuja** (`lib/plantas-tipo.ts` + `components/PlantaTipo.tsx`,
SVG a escala con la calle abajo), porque la arquitectura en texto no se
lee. El núcleo va en su banda —escalera de 2,6 × 5, ascensor de 1,9 × 2,1,
palier— con el patio auxiliar a la derecha si da el lado mínimo; cada
unidad se parte en una fila que mira a la ventana (estar y dormitorios
principales) y una fila de servicios contra el núcleo (paso de 1,2 m, cocina
que se queda con lo que sobra, baño, y el dormitorio que ventila al patio
cuando la unidad da al patio). Cada ambiente se chequea contra los mínimos
del Código y, si no dan, la unidad baja un dormitorio y lo dice en las
notas; **los dormitorios que dice el dibujo mandan sobre los que estimó la
superficie** (una unidad de 5 m de fondo no arma dos filas aunque los metros
den para un dormitorio), y la lista de unidades los lee del dibujo. Los
programas por dormitorios son datos (`PROGRAMAS`): es el catálogo gráfico
que el usuario quiere ir cargando; el paso siguiente es una tabla
`plantas_tipo` con programas y mínimos editables, y de ahí plantas guardadas
por estudio.

**La base de edificios de referencia** (`edificios_referencia`, pantalla
`prefactibilidades/referencias` con alta y ficha de edición por edificio).
El usuario pasó una planilla con 58 edificios construidos en CABA (estudio,
barrio, dirección, lote, superficie, unidades funcionales y el enlace a las
plantas publicadas, casi todos en ArchDaily) y dijo que el motor tenía
"muchos errores de interpretación de espacios, por ejemplo ingreso a
unidades": esta tabla es la base gráfica que se va cargando para
corregirlo. Cada edificio tiene campos de **resolución** (plantas, unidades
por planta, núcleo, ingreso, patios, tipologías, cocheras, local, notas) que
se completan mirando las plantas; `analizado_en` marca los cargados.

**La base no se muestra en el estudio** (25/09/2026). Hubo una sección de
*Edificios comparables* en la ficha (lotes parecidos, cuántas unidades
sacaron, qué daría esa densidad acá) y el usuario la sacó: la planilla la
mandó como **base de información para resolver plantas**, no para mirar
edificios ajenos en cada estudio. Lo que sale de la base entra al estudio
convertido en reglas y en dibujo, no como lista. La pantalla de referencias
sigue, desde el botón del listado.

Lo que enseñaron las tres primeras plantas leídas (Donado 4432, Zabala 3259,
Jorge Newbery 3136), ya aplicado al dibujo: **el ingreso es un pasillo
lateral de 1,2 m pegado a la medianera del núcleo, de la calle al palier**,
que en PB achica la unidad del frente; **el núcleo va contra la medianera en
la banda del medio, siempre pegado a un patio central** de 4 a 5 m que
ocupa casi todo el ancho restante e ilumina cocinas y baños de las dos
unidades, y el palier abre directo a las puertas; **dos monoambientes al
frente entran desde 8,5 m** (Donado lo hace en 8,67, con unidades de 4,1
m); en 8,5 m entran **seis cocheras en PB en dos columnas** con calle
central (Zabala). Por eso la planta baja también se dibuja (pasillo,
puertas desde el palier, y el frente como local, cocheras o unidad achicada
según la alternativa recomendada). Faltan leer 55 plantas más; las que
contradigan una regla van a `parametros-edificacion.ts`.

Todos los números están en `lib/parametros-edificacion.ts`, cada uno con su
fuente: Código de Edificación, Código Urbanístico o criterio propio. **Los
del Código se escribieron de memoria y llevan `verificar: true`** hasta que
el usuario los contraste con el texto vigente; el panel los lista con esa
marca. Es el "panel interno" de la idea original, por ahora como archivo.
Sin mixtura conocida (la Ciudad a veces no la contesta) no se descarta nada:
se avisa.

**Las fuentes, y sus mañas.** USIG (documentado): `normalizar` da la
dirección oficial, `cod_calle` y el punto de la puerta; el geocodificador
2.2 con `metodo=centroide` da el centro de la parcela de una puerta oficial
en Gauss-Krüger, y `rest/convertir_coordenadas` lo pasa a lon/lat. El
centroide hace falta porque el punto de la puerta cae en la vereda y la
consulta de parcela se la lleva un vecino, o nadie. `datos_utiles` da barrio
y comuna (la zonificación que trae es la del código viejo, no sirve). La API
de Ciudad 3D (`epok.buenosaires.gob.ar`) no está documentada: los endpoints
salen del código abierto del frontend (github.com/gcba/Ciudad-3D,
`source/src/utils/apiConfig.js`). Se usan `catastro/parcela` (por `lng/lat`
o por `smp`), `cur3d/seccion_edificabilidad`, `mixtura_usos`,
`fichadecatalogacion`, `monumento_historico_nacional` y
`parcela_en_microcentro`. Quedan sin usar `cuadrosdeuso/rubros` (los usos
permitidos por categoría y mixtura), `parcelas_plausibles_a_enrase` y
`calcular_plusvalia?area_edificar=`. BA Data (GeoJSON del Código Urbanístico
y de Superficie Edificable en Planta) quedó como plan B si la API de Ciudad
3D desaparece; no se usa, y evitó tener que habilitar PostGIS.

- USIG pierde entre un cuarto y un tercio de las conexiones al azar (una
  sola IP, el SYN no vuelve): `pedir` hace pedidos escalonados —otro cada
  1,5 s si el anterior no contestó— y gana el primero.
- Ciudad 3D corta la conexión (ECONNRESET) si se mandan cabeceras propias
  (User-Agent, Accept): se llama con el fetch pelado. Bajo carga tarda
  varios segundos o corta; la parcela y la edificabilidad van con tres
  intentos y las demás con uno solo, y lo que falte se recupera con
  *Actualizar desde la Ciudad*.
- Fuera de toda parcela `catastro/parcela` contesta `{}` con 200, no un
  error.
- La catalogación con `proteccion: "DESESTIMADO"` es un pedido rechazado: no
  cuenta como catalogado, pero se lista como aviso. `ley_3056: "SI"`
  (edificio anterior a 1941) se lista como afectación: demoler pasa por el
  CAAP.
- El paquete oficial `@usig-gcba/autocompleter` usa además
  `datosabiertos-catastro-apis.buenosaires.gob.ar/catastro/parcela/?codigo_calle=&altura=&geocodificar=true&srid=4326`,
  que daría el SMP directo desde la dirección; en la prueba del 24/09 no
  contestó. Vale reintentarlo: ahorraría dos llamadas a USIG.
- Las páginas cuyas acciones consultan llevan `maxDuration = 60`, por el
  límite de 10 s que Vercel pone por defecto.

## Flujo de trabajo entre dos máquinas

Al empezar: `git pull`. Al terminar: `git add -A && git commit && git push`.
Commits en `main` directo (proyecto de una persona; no usar ramas salvo pedido).
Mensajes de commit en español, explicando el porqué, con `Co-Authored-By`.

**En esta máquina `npx` está bloqueado** por la política de ejecución de
PowerShell (`npx.ps1` no carga). Hay que llamar al `.cmd`, que no pasa por esa
política: `.\node_modules\.bin\supabase.cmd <sub>`, `.\node_modules\.bin\tsc.cmd`,
`.\node_modules\.bin\eslint.cmd`.

**Cuando se AGREGA algo al esquema, el orden no se puede invertir** (20/11/2026,
después de romper la pantalla del catálogo de materiales):
1. Escribir la migración en `supabase/migrations/`.
2. Aplicarla (la corre el usuario, ver abajo).
3. Regenerar los tipos.
4. **Recién ahí** escribir código que nombre las columnas nuevas.
5. Commitear el `.sql` **y** los tipos juntos.

El paso 4 no es una formalidad: un `select` que pide una columna que todavía no
existe **falla entero**, así que la pantalla queda en cero con un "Could not
find the 'X' column of 'Y' in the schema cache". Pasó con `materiales.contenido`
y el catálogo mostró 0 de 213 materiales.

**Cuando se BORRA algo, el orden es al revés**: primero sacarlo del código,
después de la base. Si no, el código viejo sigue pidiendo lo que ya no está.

Regenerar los tipos, con la vuelta que hace falta en Windows:

```
.\node_modules\.bin\supabase.cmd gen types typescript --linked | Out-File "$env:TEMP\tipos.ts" -Encoding utf8
```

y después convertir a UTF-8 sin BOM con Node antes de escribir
`lib/database.types.ts`. **El `>` de PowerShell escribe UTF-16** y deja el
archivo como binario para git. Se verifica con `git diff --stat`: si el diff es
el archivo entero, salió mal.

La base es una sola: una migración se aplica **una vez** desde cualquier máquina.
Cuando el pull trae migraciones ya aplicadas por la otra, no hay que hacer nada.
Antes de subir: `tsc --noEmit`, `eslint .` y `npm run build`.

**Qué puede correr Claude y qué no.** `supabase db push` le está bloqueado por
el clasificador del modo automático: **lo corre el usuario**, y no es algo a
esquivar porque la base es producción. Claude escribe la migración, pasa el
comando y espera. Sí puede correr `supabase.cmd migration list` (`local` y
`remote` iguales en la última fila = aplicada), `migration repair` y
`gen types`. **No existe `supabase db query` en el CLI 2.109.1**, aunque este
documento lo dijera antes.

## Pozos en los que ya caímos (no repetir)

- **`create or replace view` sólo agrega columnas al final.** Meter una en el
  medio, Postgres lo lee como renombre y lo rechaza.
- **Antes de borrar una columna, borrar todo lo que dependa de ella**: vistas y
  también triggers declarados con `update of <columna>`.
- **El histórico de Ámbito excluye la fecha de fin** del rango y no devuelve nada
  para un rango de un solo día. Por eso `getCotizacionDeFecha` pide con margen
  (15 días atrás, 1 adelante). Sin esto todo caía al dólar de hoy.
- **El histórico del blue repite fechas**: cotiza varias veces por día y trae una
  fila por movimiento, no una por día. Vienen de la más nueva a la más vieja, así
  que se guarda la **primera** de cada fecha —el último valor de ese día— y las
  siguientes no la pisan; con un `set` a secas ganaba la más vieja. También trae
  menos días que el oficial (el hueco más grande visto es de 5), que el fallback
  al día anterior más cercano ya cubre.
- **Conversión a dólares**: un monto en pesos no siempre da un número redondo de
  dólares (el centavo de dólar vale ~$15). Redondear siempre para abajo para no
  sobrestimar lo que salió de la cuenta.
- **Errores fantasma de `.next`**: si `tsc` pasa pero el dev server muestra
  errores tipo "defined multiple times" o rutas viejas, es caché. Borrar `.next`
  y recargar.
- **Una migración ya aplicada no se edita**: Supabase la registra por el número
  de versión (el timestamp del nombre), no por el contenido. Si se cambia el
  `.sql` —o se lo renombra manteniendo el timestamp— el `db push` la ve aplicada
  y la saltea: la base queda como estaba y el archivo pasa a mentir sobre lo que
  hay. Pasó agregando `contacto` a proveedores y sacándolo al toque. Se arregla
  dejando la vieja tal cual se aplicó y escribiendo **una migración nueva** que
  deshaga. Antes de tocar un `.sql` ya escrito, `npx supabase migration list`
  dice si está aplicado.
- **`window.confirm` no sirve y no avisa.** El navegador de adentro de una app
  —el que se usa para mirar la obra mientras se trabaja— no abre las ventanas
  del sistema: devuelve `false` al instante, sin mostrar nada. Todo lo que
  preguntaba antes de borrar se cortaba solo, en silencio, y parecía que el
  botón no andaba (se cazó con "Borrar del catálogo", 24/11/2026). Se pregunta
  con `useConfirmacion` (`components/Confirmacion.tsx`), que es un cartel de la
  app; como la respuesta llega después, el que pregunta tiene que poder
  esperarla (`async` y `await`, y el `onClick` lo llama con `void`). Lo mismo
  vale para `alert` y `prompt`: no usarlos.
- **PowerShell** mastica mal `git add -A` junto a un heredoc largo, y
  `HEAD@{1}`. Usar archivos explícitos y hashes de commit.
- La MCP de Supabase de esta sesión **no tiene permiso** para consultar/escribir
  la base. Las migraciones las corre el usuario con `db push`.
- **Supabase (plan gratuito) se pausa por inactividad** (~1 semana sin uso). Con
  la base dormida no se puede ingresar (el login queda en "Email o contraseña
  incorrectos" aunque sean correctos) y `supabase db push` da "Connection
  terminated due to connection timeout". Se reactiva desde el dashboard (Project
  → Restore/Resume, tarda 1-2 min). Si el login falla y el CLI da timeout, es el
  primer sospechoso.

### Gráfico de torta "en qué se gastó" (con el lote)
Economía y Dólares tienen un gráfico de torta por rubro que **incluye el lote**
como una porción más (`components/GraficoTorta.tsx`, SVG puro, sin librería). En
Economía va en pesos (el lote se valúa a pesos al dólar de cada pago,
`lote.totalArs`); en Dólares va en USD (`lote.totalUsd`). Debajo se muestra la
**inversión total** = obra + lote.

Decisión: el lote NO se sumó a la tarjeta "Total gastado" de arriba, porque esa
cuadra con "facturado + efectivo" y meterle el lote la rompía. En su lugar está
la "inversión total". Si se quiere, se puede reconsiderar.

Cada rubro se **desglosa por tipo de gasto**, pero sólo en la leyenda, indentado
bajo el rubro atrás de un "+": material y mano de obra tienen ahí su propio
tono (`aclarar`, en `GraficoTorta.tsx`) y color de fila. En el **anillo no**: se
probó pintando el tono también en el arco (una porción, dos tonos) y el tono más
claro se leía como un color suelto que no está en la leyenda —como si a la
torta le faltara repartir un pedazo—, en vez de leerse como parte del rubro. En
el anillo cada rubro es un solo arco, en su color base, así una vuelta completa
son exactamente las filas de la leyenda y nada más.

El "+" aparece **aunque el rubro tenga un solo tipo**. Al principio se desglosaba
sólo con dos o más —partir una porción en una sola parte no cambia nada en el
anillo—, pero en pantalla quedaban rubros con "+" y rubros sin, y a los que no lo
tenían parecía faltarles algo: en 3 De Febrero, Instalación sanitaria y Eléctrica
son mano de obra pura y no se podían abrir. Que todo un rubro haya sido mano de
obra es un dato. El anillo sigue igual (un arco solo es la porción entera, y el
primer tono es el color base); lo que cambia es que se puede abrir. El lote no
lleva desglose, que es una compra sola.

`aclarar()` mezcla el color con blanco (0 lo deja igual, 1 lo vuelve blanco); el
paso entre tonos es 0,34. Lo que las partes no cubran —un ajuste de saldo, que no
es Materiales ni Mano de obra ni Administrativo— se dibuja al final en el color
base, para que el anillo no quede con un hueco. `lib/tipos-gasto.ts` tiene la
lista y el orden, que antes repetían Economía, Dólares y el detalle del rubro.

### Buscar / filtrar gastos y pagos del lote
Las listas grandes se filtran del lado del cliente (todo ya viene cargado, se
filtra en JS). Gastos: `components/GastosLista.tsx`, con **filtro estilo Excel**
en cada columna corta (Rubro, Tipo, Destino, Comprobante, Pagó): el ▾ del
encabezado abre un desplegable con una casilla por valor y un "Todos" para
restaurar; el ▾ queda negro cuando esa columna filtra. El desplegable ofrece
**exactamente el texto que muestra la celda** (`valorDe`), así lo que se ve es
lo que se puede elegir. Sin filtro guardado todas las casillas están tildadas, y
volver a tildarlas todas borra el filtro: "sin filtro" es el estado natural de
la columna. Convive con el buscador de texto —el filtro acota, el buscador
encuentra— y con "ocultar anulados".

La **Fecha** también filtra, pero por mes y no por día (09/12/2026): el valor
es `"2026-09"`, y el desplegable agrupa los meses bajo su año, del más reciente
al más viejo, con sólo los meses que tienen gastos. La casilla del año tilda o
destilda todos sus meses y queda a medias si hay unos sí y otros no. Es la
excepción a "el texto de la celda": la celda dice el día y el filtro el mes.

**Los filtros no se pierden al editar o cargar un gasto** (09/12/2026). El
buscador, "ocultar anulados" y las casillas de cada columna se guardan en el
`sessionStorage`, por obra, y la lista abre como se la dejó: vale para volver
de un formulario y para cualquier vuelta a la solapa mientras dure la pestaña
del navegador. Entrando por una tarjeta del Balance (`ver`) manda la tarjeta:
no se recupera ni se pisa lo guardado. El servidor no ve el almacenamiento, así
que tras una recarga la lista se vuelve a montar ya en el navegador
(`useSyncExternalStore` + `key`) en vez de leerlo en un efecto, que el linter
de React 19 no deja.

La columna **Pagó** distingue de qué lado de la cuenta salió el gasto: "Dinero
en cuenta (dólares)", "(pesos)" o "(mixto)". No es lo mismo haber usado dólares
que pesos —los dólares hubo que venderlos, y a un cambio que decide el gasto—, y
como es el texto de la celda el filtro los separa solo. Lote: `components/PagosLoteLista.tsx` (buscador de texto). Las páginas
(server components) traen los datos y se los pasan al componente cliente; la
acción de borrar el pago del lote viaja como prop.

- **Una migración con el mismo número y otro contenido no corre nunca.** Pasó
  el 13/09: se aplicó `20260913160000` (enganche entre gastos), después se
  descartó ese archivo y se creó otro con el mismo número. Supabase lo dio por
  aplicado y el listado quedaba vacío consultando una tabla inexistente. Si se
  reemplaza una migración ya aplicada: **otro número**, que deshaga lo viejo
  (`drop column if exists`), y `npx supabase migration repair --status reverted
  <número viejo>` para que `db push` no reclame el archivo que ya no existe.
- **La API no ve una tabla nueva hasta que recarga su caché de esquema.** El
  síntoma es "Could not find a relationship between X and Y in the schema
  cache" con la tabla ya creada. Se destraba con `npx supabase db query
  --linked "notify pgrst, 'reload schema';"`.
- **Un error de consulta no puede pasar por "no hay datos".** El listado de
  gastos ignoraba `error` y mostraba "Todavía no hay gastos". Ahora lo deja en
  el log del servidor (`console.error`); hacer lo mismo en cualquier consulta
  cuyo vacío se muestre como estado normal.
- **En `lib/database.types.ts` hay un esquema antes de `public`.** Al insertar
  tipos a mano, va dentro de `public.Tables`, no en el primer `Tables: {` del
  archivo. Y el `select(...)` del cliente tipado tiene que ser un **literal**:
  armado con `+` deja de tiparse y todo el resultado pasa a `GenericStringError`.
- **`cotizacion` tiene cuatro decimales.** Guardar un cambio implícito
  (pesos ÷ dólares) y esperar que `caja_usd × cotizacion` dé los pesos exactos
  falla por hasta medio diezmilésimo por dólar. Por eso el check de la cuenta
  y las comparaciones "¿cubrió todo?" tienen tolerancia (ver Ingresos).

## Pendientes / decisiones abiertas

- **Electricidad, lo que sigue** (ver "Electricidad: las bocas"). Hecho el
  modo, las bocas, el 3D, el pase y el armado por caja. `armarBocas` se
  probó contra la base el 02/12 guardando la planta tipo de Andonaegui (2
  bocas × 4 pisos): "Boca de electricidad" quedó con caja rectangular 1,
  bastidor, tecla, tapa 1 módulo y tapa ciega 0,5 por unidad; el Listado da
  8/4/4/4/4, y se crearon 4 materiales (el catálogo pasó de 214 a 218; la
  caja rectangular y la octogonal ya estaban). Falta que el
  usuario cargue en la composición de "Boca de electricidad" y "Toma de
  electricidad" lo que no es armado (caño, cable, mano de obra) y los
  precios de las piezas. **La escritura del pase al guardar no se probó contra la base**:
  sí la vista previa del botón, que con la boca que guardó el usuario en
  Andonaegui da "Boca de electricidad · se agrega · 4 un". Para después:
  circuitos, tablero, metros de cañería, y llevar las bocas de una planta a
  otra.

- **Capas dibujadas, lo que sigue** (ver "Capas dibujadas sobre las caras").
  Hecho: puntas, quitar tramo, pila y el pase de lo de antes. Falta que el
  usuario pase las capas de Andonaegui (el botón escribe en la base de todas
  las plantas de la obra). Pendiente de decidir: medir la mampostería por el
  eje del ladrillo y no por la línea marcada.

- **Plantas, lo que sigue** (decidido con el usuario el 22/11/2026; hecha sólo
  la etapa 1: plano, escala, muros, ambientes y sus medidas).
  **Etapa 2 — terminaciones y cómputo.** Hecho: las terminaciones de pared,
  por capas (ver "Las caras de los muros y sus capas"), y **mandarlas al
  cómputo** junto con la mampostería, los pisos y los cielorrasos (ver "Del
  plano al cómputo"). **La escritura del pase no está probada contra la
  base**: se probaron las cuentas, las pantallas con acciones de mentira y la
  vista previa con la planta tipo de Andonaegui, que sólo lee. Falta que
  alguien lo pase de verdad y mire cómo queda el cómputo.
  Falta lo que se mide **por el perímetro del ambiente** —el
  zócalo, que en el catálogo va en metros lineales—: es el mismo mecanismo de
  capas, con otra unidad. Y las **mochetas**: los
  costados de un vano tienen superficie —el espesor del muro por el alto de
  la abertura, de cada lado— y hoy no cuentan. Las aberturas son cantidades por sí mismas: las carpinterías se
  computan por unidad y por tipo, y la planilla ya las da así.
  **Etapa 3 — vista 3D.** Hecha en general (ver "El edificio en 3D"),
  girable con el mouse, con three.js; la isométrica fija en SVG, como
  `VolumenLote`, se descartó. **Falta**: ver las terminaciones;
  techo y terreno; y decidir si hace falta verlo también adentro del editor,
  con lo que se está dibujando y no sólo con lo guardado.
  **Estructura, lo que falta**: el hormigón ya va al cómputo (ver "Del plano
  al cómputo"). Falta lo metálico —se cotiza en kg y necesita el peso por
  metro de cada perfil— y bases, fundaciones y encadenados. Ojo con
  Andonaegui: su hormigón ya está medido a mano (251 elementos pegados desde
  Excel), así que al pasarlo van a convivir las dos mediciones —con el aviso
  en ámbar— hasta que se borre una.
  **No detecta muros solo**: el plano se calca a mano, y es a propósito —la
  detección automática desde un PDF o un JPG no es confiable—.

- **Las pantallas del inversor y del comprador** (el rol ya existe desde el
  30/09/2026, la vista no). El inversor ve lo que puso y lo que le falta poner
  —su ficha de la agenda de inversores— más el avance de obra, y nada de la
  economía: ni el balance entre socias, ni los gastos, ni la caja. El comprador,
  lo mismo con lo que lleva pagado de su unidad. Falta decidir tres cosas:
  (a) cómo se ata un usuario a su ficha de `inversores` —hoy la agenda no tiene
  usuario—; (b) si ven una obra sola o la lista de las obras donde pusieron
  plata; (c) qué avance ven, porque el ponderado sale de las cotizaciones
  aprobadas —o del cómputo estimado donde todavía no hay— y las dos cosas son
  información de costos. El RLS es lo primero: hoy no ven
  nada porque no tienen empresa, y abrirles la obra por `puede_ver_obra()` les
  abriría todo.
- **Si un desarrollador tiene que cargar más que gastos.** Hoy sólo tiene la
  policy `gastos_insert_empresa`: lee todo de sus obras y escribe gastos. Si
  "ve todo igual que el administrador" también tiene que significar cargar
  avances, presupuestos o fotos, son policies nuevas, una por tabla.
- **Validar `lib/prefactibilidad.ts` contra estudios a mano.** Primer caso,
  Andonaegui 1229 (061-056-021): el estudio del usuario da PB + 4; la Ciudad
  da 14,6 m (U.S.A.B 2) y huella de 129,75 m². Faltan comparar superficie
  construible y vendible cuando el usuario pase sus números.
- **Verificar los parámetros del Código de Edificación** en
  `lib/parametros-edificacion.ts` (ascensor desde PB + 4, escalera 1,20 m,
  dormitorio 9 y 6,5 m², patio auxiliar 3 m y 12 m², cocheras 2,5 × 5 m con
  calle de 3 m, rampa 20 %) contra el texto vigente, y sacarles la marca. Y
  cuando molesten como archivo, pasarlos a una tabla con pantalla de edición.
- **Prefactibilidades, lo que sigue** (decisiones pendientes al 24/09/2026):
  (a) una tabla editable de parámetros del Código por unidad de edificabilidad
  —alturas, planos límite, retiros, patios— cargada por el usuario, no de
  memoria; con eso `plantas_sobre_pb` deja de cargarse a mano; (b) tres a
  cinco lotes reales con prefactibilidad conocida para validar
  `lib/prefactibilidad.ts`; (c) usos permitidos desde `cuadrosdeuso/rubros`
  de Ciudad 3D, por categoría y mixtura; (d) enrase desde
  `parcelas_plausibles_a_enrase` (devuelve `{"enrase": false}` y, si es
  true, las parcelas linderas con su altura: sumaría una franja al volumen);
  (e) etapa 2:
  las tres alternativas (vivienda + local, vivienda + cocheras, oficinas +
  local) con vendible, eficiencia y explicación.
- **Catálogo de núcleos** (propuesto el 25/09/2026, postergado por el
  usuario). En vez de describir el núcleo con texto en cada edificio de
  referencia, juntar núcleos con medidas: el usuario manda la planta tipo y
  la PB de un edificio (captura, PDF o DWG/DXF), se pasa a una ficha
  —caja, escalera, ascensor, palier y puertas, posición en el lote, patio,
  ingreso en PB, en qué lote se usó—, se dibuja en un catálogo para que él
  confirme la lectura, y el motor elige del catálogo en vez de inventar el
  núcleo. Guardado como archivo (`lib/nucleos.ts`, como los parámetros)
  mientras los cargue Claude. Empezar por Donado 4432, Zabala 3259 y Jorge
  Newbery 3136.
- **Borrar un estudio está en la ficha y pregunta antes** (`BotonConfirmar`,
  el primer confirm de la app). Estuvo al pie de Editar y no se encontraba:
  "no se puede eliminar" quería decir "no veo cómo". Los demás borrados de la
  app siguen sin preguntar; si alguno molesta, el botón ya existe.
- **Probar un acopio con retiros de punta a punta** con datos reales: marcar
  el gasto, cargar dos retiros, mirar la ficha y Materiales. La carga de gasto
  con dos facturas y la de pesos con dólares ya se probaron y se borraron.
- **Renombrar los 19 materiales que ya estaban** con el texto de la planilla
  (hoy conservan su nombre viejo: "Bolsa Cemento 25 kg" contra "Bolsa cemento
  25kg" de la planilla). Es una migración de `update` si se quiere.
- **"Más de una cotización aprobada por rubro"** (más abajo) puede estar
  resuelto: el commit `616719a` "Permitir varias cotizaciones aprobadas por
  rubro y tipo" es de la otra máquina. Revisar la nota antes de tomarla como
  pendiente.

- **Rubros tipo "Colocación de revestimientos"**: se pueden crear por obra, pero
  no están en el catálogo. Si conviene que aparezcan en todas las obras nuevas,
  hay que definir cuáles y hacer una migración.
- **Revisar Pisos, Mesadas y Vidrios**: quedaron con material + mano de obra por
  defecto; si el material va separado de la colocación, desmarcar M.O.
- **Gastos viejos sin tipo de factura**: los "Facturado" previos al IVA quedaron
  sin tipo (crédito fiscal 0, conservador). Al editarlos, el selector arranca en
  Factura A; se van marcando A/B/C a medida que se tocan.
- Ver la nota de "queda margen" (gasto por debajo de lo cotizado) en vivo — nunca
  se dio con datos reales.
- **"Mano de obra con materiales" como tercer tipo de cotización**: hay
  contratistas (un plomero, por ejemplo) que cotizan con los materiales
  incluidos, y hoy hay que partirlo en dos o mentirle al tipo. Toca el `check`
  de `presupuestos.tipo`, el trigger `chequear_presupuesto_coherente` (lo
  cotizaría un Contratista), qué bloques muestra la solapa Presupuestos, y —para
  que la comparación cierre— también `gastos.tipo_gasto`, el form de gastos y la
  fila de "En qué se gastó". Falta decidir si necesita su propia casilla en el
  rubro o alcanza con `usa_mano_obra`.
- **Más de una cotización aprobada por rubro**: hoy lo impide el índice único
  `presupuestos_una_aprobada` (obra, rubro, tipo). El caso real es un contratista
  que deja la obra por la mitad y otro que cotiza para terminarla. Antes de
  sacarlo hay que definir **qué es "lo cotizado"** de ese rubro: no es la suma de
  las dos (el segundo no rehace lo que ya hizo el primero) ni sólo la primera.
  De eso dependen la ejecución presupuestaria, el detalle por rubro y el avance
  ponderado, que se apoyan todos en `obra_presupuesto`.
- **Semana por contratista**: la semana se cuenta desde el arranque de la obra,
  pero en el concepto de los gastos está escrita a mano la del contratista
  ("Semana 2" de Franco, "Semana 8" de Patricio, que entraron después). Marcar
  la semana en el gasto lo alivia —se puede corregir el número—, pero la cuenta
  sigue siendo una sola y la del contratista queda escrita en el texto. Si
  conviene, se puede numerar desde el primer gasto de cada proveedor.
- **Filtrar por semana en Gastos**: ahora que la semana es un dato y no texto,
  puede sumarse a los filtros estilo Excel del listado, al lado de Rubro y Tipo.
  Quedó afuera de esta tanda.
- **Acopios en el gráfico mensual**: lo previo al arranque está separado en la
  tabla semanal, pero en el gráfico por mes suma como un gasto más de febrero.
  Falta decidir si el mes también los distingue.
- **Datos de prueba en 3 De Febrero**: el valor pactado del lote, las cuotas y la
  superficie (160 m²) son de prueba. Reemplazarlos por los reales cuando se
  cargue la obra en serio.
- **Los presupuestos de compra van a llenar la solapa Presupuestos**. Hoy
  `presupuestos` significa "el presupuesto del rubro": la ejecución
  presupuestaria, "Resta pagar", el detalle por rubro y el avance ponderado
  salen todos de la cotización **aprobada**, una sola por obra+rubro+tipo (índice
  único `presupuestos_una_aprobada`). Pero el corralón pasa **un presupuesto por
  entrega**, y ahora que llevan items van a entrar todos en la misma tabla. Por
  ahora quedan en Pendiente, así que no tocan ninguna de esas cuentas y el
  acordeón del rubro los lista como una cotización más. Cuando molesten hay dos
  salidas: separarlos visualmente de la cotización del rubro, o decidir que "lo
  cotizado" de materiales es la suma de varios aprobados —que es el mismo nudo
  de "más de una cotización aprobada por rubro", más arriba—. Los datos ya
  quedan cargados para cualquiera de las dos.
- **Comparar cotizado contra comprado, item por item**: ahora que el presupuesto
  y el gasto guardan las mismas filas, se puede contestar "el ladrillo se cotizó
  a $450 y se facturó a $470" o "pediste 2.500 y vinieron 2.400". No está hecho:
  hoy los items del gasto se traen del presupuesto y ahí se corta.

## Cómo retomar en una sesión nueva

Decir: "leé CONTEXTO.md y el README para ponerte al día". Con eso alcanza para
tener el panorama completo: qué es la app, cómo está armada, qué se decidió y qué
falta.

**Lo último (16/12/2026)**: **remitos, depósitos y traslados**: cada
compra de materiales sigue hasta la obra —qué llegó con cada remito, qué falta,
qué está en un depósito y qué se llevó—. Está en "Remitos, depósitos y
traslados: de la factura a la obra". Migración
`20261216190000_remitos_y_depositos`, aplicada.

**Antes (16/12/2026)**: **Superficies en la planta**: el modo Venta
del editor pasó a ser Superficies, con herramientas de venta, construcción y
lote, cada una en su capa. El lote dibujado reemplaza al cargado a mano. Está
en "Superficies: venta, construcción y lote en la planta". Migración
`20261216180000_superficie_del_lote_desde_las_plantas`, aplicada.

**También antes (16/12/2026)**: **forma de pago de los contratistas**: por
avance (certificados) o por cuota fija en tramos, sin certificado, con el
avance como control; las dos con ajuste CAC desde un mes base. Está en "Forma
de pago: por avance o por cuota, con CAC". Migración
`20261216170000_forma_de_pago_y_cac_en_contratos`.

**También antes (16/12/2026)**: **certificados de obra**. Por contratista y
período, desde la ficha del contratista: un renglón por rubro de mano de obra,
precargado desde Avances, con fondo de reparo y descuento de anticipos; al
aprobarlo queda fijo y se paga desde Gastos con el vínculo puesto. Está en
"Certificados de obra". Migración `20261216160000_certificados_de_obra`,
aplicada.

**También antes (16/12/2026)**: ingreso más seguro. Usuarios creados a mano en el
panel de Supabase (la invitación por email quedó hecha y dormida), cambiar
contraseña en Mi perfil, encabezados de seguridad. Está en "Ingreso y
usuarios". Migración `sin_asignar_no_lee_nada`, aplicada; falta **apagar el
registro público** en el panel.

**Antes todavía (15/12/2026)**: Drive ordenado como el Archivo, por rubro y por
mes. Lo nuevo se sube ya en su carpeta, lo editado se muda solo y lo viejo se
ordenó con `/obras/<obra>/drive/ordenar`. Está en "Drive ordenado por rubro y
por mes". Sin migraciones.

**Más atrás (13/12/2026)**: **superficies de venta en las plantas** (modo
Venta): cubierta, semicubierta y descubierta, cada una a su porcentaje; dan los
m² de venta y de obra de la obra y reemplazan los cargados a mano, avisando.
Se ven en el 3D. Está en "Superficies de venta marcadas en las plantas".
Migración `20261213100000_superficies_de_venta_desde_las_plantas`, aplicada.

**Antes (25/11/2026)**: del cómputo sale **una sola cotización**. Se
tildan tareas en la tabla, su desglose se suma en una lista de materiales y
eso va como items de un pedido "A cotizar", con cantidad y sin precio. La
casilla "Cotización" de cada renglón del desglose se sacó. La casilla nueva
tiene su columna "Cotizar" y viene tildada y apagada en lo que ya se mandó a
cotizar. Los acordeones por rubro del cómputo arrancan cerrados y el subrubro
va arriba del encabezado. Está en "Del cómputo a una sola cotización".
Migración `20261201100000_el_pedido_recuerda_sus_tareas`, aplicada.

**Antes (24/11/2026)**: el 3D como un programa de modelado (una barra,
menús que flotan y se pliegan, el mouse gira y corre la vista, 3D ↔ 2D con el
mismo botón), Desde NPT y Altura en tabiques y columnas, el **bote de pintura**
y el mismo volver en toda la app. Están en "El 3D como un programa de
modelado", "Tabiques de hormigón y columnas", "El bote de pintura" y "Cómo se
sale de una pantalla de detalle". Sin migraciones: todo vive en el dibujo.
Falta que el usuario cargue en el catálogo el enduido y el fijador como
subtareas de los látex.

**Antes (20/11/2026)**: los dos hallazgos que quedaban de la revisión del
cómputo del 07/10 de los que podían costar datos. Armar el cómputo ya no
desploma el avance de la obra: el peso de un rubro pasa a ser su mejor costo
conocido —la cotización aprobada, y si no el estimado del cómputo— en
`lib/avances.ts` y en la vista `obra_resumen`, con la migración
`20261120120000_el_avance_pesa_el_computo` aplicada. Y destildar una tarea
del catálogo pregunta antes, como el tacho de la planilla, pero sólo cuando
hay algo que perder: la cantidad computada, un desglose que ya no es el de
modelo, o pedidos a cotizar; la pregunta nombra qué se borra.

De esa revisión quedan abiertos los once hallazgos de cálculo (el ajuste por
CAC aplicado en unos lugares y no en otros, cantidades que se descartan en
silencio, totales que no coinciden entre pantalla y Excel). El detalle no
quedó escrito: para retomarlos hay que volver a revisar el cómputo.

**Antes (22 y 23/10/2026)**: la revisión general de obra, gastos y economía,
con sus nueve hallazgos arreglados y desplegados —está entera en
`REVISION-2026-10-22.md`, que vale la pena leer porque explica qué quedó
bien resuelto y no hay que tocar—. Lo más grueso: el candado del borrado de
obra cuenta las ocho tablas que cuelgan, `gasto_facturas.monto` pasa a ser
pesos siempre con lo que dice el papel en `monto_usd`, ninguna action se
cree un guardado que el RLS frenó (`lib/permisos.ts`), un desarrollador
puede cargar la pantalla de gastos entera, y el login distingue una contraseña
mal puesta de un servicio que no responde. Las migraciones de esos días están
todas aplicadas.

**Antes, los mismos días**: un gasto que vuelve todos los meses se carga
repitiendo el anterior (el ↻ de la fila y de la ficha abre el alta precargada,
sin relación con el gasto que se repitió), un pago del lote puede llevar la
cotización con la que se hizo, un gasto puede agregarle a la obra un rubro que
no estaba marcado, y la fila del bloque con "Quitar" dejó de correr los montos
del rubro.

**Antes (08/10/2026)**: lo administrativo también se cotiza —cuarto tipo,
con `rubros.usa_administrativo` y migración `20261008120000`—, y las tres
casillas del encabezado del rubro se reemplazaron por un desplegable
"+ Agregar bloque" más un "Quitar" en cada bloque vacío (`BloquesDeRubro.tsx`).

**Antes, el mismo día**: el logo de LAT Desarrollos reemplaza al título en
el login, la portada y la ficha de obra (`components/Logo.tsx`; en pantalla
angosta el que acompaña se esconde, regla en `globals.css`). El listado de
obras pasa a ocupar todo el ancho con techo de cuatro por fila, y la imagen de
portada vuelve a 16:9, con el zoom del encuadre arrancando en la foto entera.

**Antes (06/10/2026)**: cómputo y presupuesto estimado dentro de
Presupuestos, con catálogo de tareas de Cifras #367 e índice CAC. Migraciones
`20261006120000_computo_y_cac`, `20261006130000_computo_precio_integrado` y
`20261006140000_computo_tipo_por_tarea`, `20261006150000_computo_desglose` y
`20261006160000_desglose_modelo` (tipos editados a mano).

**Antes (30/09/2026)**: los cuatro roles de usuario (administrador,
desarrollador, inversor, comprador) con su emoji, `empresa` renombrado a
`desarrollador` y Usuarios cerrado al administrador. Inversor y comprador
todavía no ven nada: sus pantallas son lo que sigue.

**Antes (25/09/2026)**: gastos con descuento automático, comprobante en
efectivo y pesos pagados con dólares; prefactibilidades con base de edificios
de referencia y la planta tipo dibujada ambiente por ambiente.

**Antes (14/09/2026)**: Flujo con selector de período (toda la obra, un
año, año a año) y tarjetas que responden al período.

**Antes (13/09/2026)**, para ubicarse rápido: obras centradas en la
portada; ingreso de todas las socias a la vez; agenda de ingresos (cuotas
previstas con fecha, `ingresos/agenda`); detalle predefinido en gastos e
ingresos (catálogo `detalles` por ámbito); balance entre empresas reducido a
aporte por moneda y diferencia; alta de material sin salir del gasto y
selector de material por rubro en acordeones; precios con o sin IVA y cierre
del detalle contra la factura; campos de plata con puntos de miles
(`InputMonto`, la tecla punto es la coma); número de factura; ficha del gasto
de sólo lectura (todo enlace a un gasto va ahí); catálogo de materiales
cargado desde la planilla; gasto en varias facturas (`gasto_facturas`);
pesos pagados con los dólares de la cuenta; acopios con retiros con fecha;
"← Volver" automático en toda pantalla honda. Todas las migraciones hasta
`20260913190000` están aplicadas.

### Catálogo: flechas para ordenar las tareas (13/12/2026)
Pedido del usuario: ordenar a mano las tareas del catálogo de un rubro.
- Cada fila de `TareasDelRubro` tiene ▲▼ (`FlechasDeOrden`), entre la unidad y
  la composición: la tarea cambia de lugar con la de al lado en su grupo
  (mismo subrubro; las subtareas, entre las de su madre). En las puntas la
  flecha que no va queda oculta, y buscando no hay flechas, pero el lugar se
  guarda para que las columnas sigan alineadas.
- `moverTareaDelCatalogo(tareaId, conId)` intercambia las dos y renumera el
  `orden` de todo el rubro de 1 en adelante, así un orden repetido o con
  huecos no traba el cambio. El orden es el del catálogo: lo usan esta
  pantalla y el cómputo.
- Probado: bajar "Artefacto de iluminación" y volver a subirlo; el orden
  quedó como estaba.

### Unidades funcionales que salen del plano (13/12/2026)
Pedido del usuario: la app apunta a administrar desarrollos en CABA y provincia
"tipo BIM, que todo esté vinculado"; lo primero que eligió fue las unidades
funcionales. Propuesta aceptada: las unidades salen de las superficies de
venta de las plantas; lo que el plano no sabe se carga en una tabla.
- **En el plano**: cada superficie de venta tiene `unidad` ("A", "Cochera 3";
  vacío = común, suma a la obra y no a una unidad). El depto y su balcón llevan
  la misma. La unidad del molde sigue después de cerrar una superficie, para
  marcar seguidas las de un depto. Se reconoce sin mayúsculas ni espacios
  (`claveDeUnidad`). El rótulo del plano dice "A · Cubierta" y el panel suma
  "su unidad".
- **Por piso** (`lib/unidades-funcionales.ts`, `unidadesDelPlano`): la "A" de
  una planta tipo es una unidad por cada piso de la definición que usa esa
  planta (1.º A … 4.º A). Una planta fuera de la definición se toma por sus
  pisos iguales, sin piso: "A (1)", "A (2)", al final de la lista. Lo que mide
  cada una es la suma de sus superficies, por tipo, y la de venta con sus
  porcentajes. Los m² no se guardan: se calculan de los dibujos.
- **La tabla `unidades`** (migración `20261214100000_unidades_funcionales`,
  **falta `db push`**): una fila por unidad que se tocó, reconocida por piso
  y nombre (índice único sin mayúsculas). Tipo (Departamento, Cochera, Local,
  Oficina, Baulera, Otro; la primera vez se adivina por el nombre), estado
  (Disponible, Reservada, Vendida, No a la venta), `precio_usd` (null = m² de
  venta × `valor_venta_m2_usd` de la obra), `comprador_id` → la ficha de
  Inversores (tipo Comprador; `on delete set null`) y observaciones. Lee
  quien ve la obra, escribe el administrador, como los inversores.
- **Pantalla Unidades** (Economía, al lado de Inversores): tarjetas Vendidas
  (x de n, m² de venta), Vendido, Cobrado de lo vendido (lo aportado por los
  compradores de las vendidas) y Por vender (disponibles y reservadas). Cada
  fila se cambia en el lugar y se guarda sola (`guardarUnidad`); el precio, al
  salir del campo, y vacío vuelve al calculado (que se ve de placeholder).
  Elegir comprador en una disponible la pasa a vendida. Lo cobrado de la fila
  es lo de la ficha del comprador (con lo que resta), y lleva a ella.
- Si una unidad desaparece del plano (se borró o se renombró su superficie),
  su fila no se pierde: va a "Ya no están en el plano", con × para borrarla.
- Pozo: `lib/unidades.ts` ya existía (las unidades de medida del catálogo de
  materiales); por eso éstas viven en `unidades-funcionales.ts`.
- **El 3D de ventas, en Unidades** (pedido del usuario, mismo día: "se
  debería mostrar en otro 3D pensado para eso"). Primero se pintó por estado
  en el 3D de la obra (1f7a8a4) y se volvió atrás (d3ebb7c): el 3D de obra
  sigue mostrando las superficies de venta por su tipo. El de ventas es
  `components/Ventas3D.tsx`, arriba de la tabla de Unidades:
  - `getEdificioDeVenta` (en `lib/unidades-de-la-obra.ts`) saca del mismo
    `modeloDePlanta` sólo los muros y la huella de cada superficie de venta,
    así cada unidad cae donde está.
  - Los muros van transparentes, para ubicarse. Cada unidad es un volumen
    del color de su estado (`COLOR_DE_ESTADO`) con su nombre en el medio
    (arriba de todo, visto desde lo alto, parecía del piso de arriba).
  - El panel de la derecha suma m² de venta y cuántas hay por estado. Tocar
    una la resalta (las demás se aclaran) y muestra sus m², su precio
    (cargado o "por m²") y su comprador, con lo que pagó y lo que resta y
    un enlace a su ficha. Sin comprador, un enlace para cargar uno.
  - `?unidad=<clave>` la abre elegida.
- **La unidad se elige de un menú** (pedido del usuario, mismo día: "que el
  nombre sea siempre el mismo", porque puede haber A, B, C, D, E, F). El
  campo Unidad de la superficie, nueva o elegida, es `ElegirUnidad`: Común,
  las unidades que ya hay en la planta, "+ Nueva:" con la letra que sigue a
  la última y con el mismo nombre delante ("Unidad A" → "Unidad B"; "A"…"F"
  → "G"; "Local" no cuenta como una L) y "Otro nombre…", que abre un campo
  para escribirlo (Enter o salir lo pone, Esc no). Va en su propio archivo
  para no tocar los hooks del editor: al cambiar los hooks, la recarga en
  caliente rehace el editor y se pierde lo que no se guardó.
- **El vínculo de vuelta, en la ficha del comprador**: "Sus unidades", con
  tipo, m² de venta, precio y estado. Cada una lleva a Unidades con esa
  unidad elegida en el 3D. De paso, el enlace al comprador de la tabla de
  Unidades apuntaba a `/inversores/<id>`, que no existe: la ficha es
  `/inversores/<id>/editar`.
- Probado: el armado por piso con datos de ejemplo (el balcón al 50 % suma a
  su depto, el hall no es de nadie), el campo Unidad en el editor sin guardar
  y la tabla con filas de ejemplo en una página temporal ya borrada. El 3D de
  ventas, con los ambientes de la planta tipo como unidades A y B metidos un
  rato: los 8 volúmenes con su nombre, el panel por estado y la ficha de
  3.º A. Sin probar con datos guardados: Andonaegui no tiene superficies con
  unidad, así que "Sus unidades" y el comprador en la ficha del 3D esperan a
  la primera venta cargada.

## Inversores y compradores: la ficha elige sus unidades (14/12/2026)

Pedido del usuario: el menú "debería ser inversor y comprador", y desde la
ficha elegir directamente la unidad.

- El menú, el título y el botón dicen "Inversores y compradores" / "Nuevo
  inversor o comprador" (la ruta sigue siendo `/inversores`). Los avisos de
  Ingresos que mandaban a "Inversores" también.
- En el alta y en la ficha, debajo del nombre, "Unidades": las del plano que
  están libres o ya son suyas, como botones para marcar (rótulo y m² de
  venta). Las de otro no aparecen; las "No a la venta", tampoco.
  `unidadesParaElegir` (en `lib/unidades-de-la-obra.ts`) arma la lista.
- Si la ficha no tiene un monto en dólares, marcar unidades lo va
  completando con la suma de sus precios (el cargado o el de m² × valor).
  Escribir el monto corta eso.
- Al guardar, `vincularUnidades` (en las acciones de inversores) usa
  `guardarUnidad`: la marcada pasa a tener ese dueño (disponible → vendida)
  y la desmarcada lo pierde (vendida → disponible; reservada queda). Sólo
  se toca si el formulario trajo la lista (`con_unidades`). En el alta, si
  una no se pudo vincular, se abre la ficha ya creada con el error.
- Inversores también pueden tener unidades (un canje): Unidades ya no filtra
  sólo compradores, y el desplegable de su tabla los separa en
  "Compradores" e "Inversores".
- Probado sin guardar: el alta muestra las cuatro "Unidad A" con 48,04 m²,
  marcar dos completa US$ 220.982 y manda sus claves. El guardado no se
  probó con datos: no se cargan fichas de prueba en la base.

## Plan de pago de cada ficha, con cuotas y CAC (14/12/2026)

Pedido del usuario: las unidades de la ficha en un desplegable "para que sea
más prolijo", y "el inversor se compromete con una unidad que sale a valor
inversor X; ese valor se puede pagar en pesos o dólares; si es en pesos, con
ajuste CAC; pueden ser cuotas… debería tener cierta flexibilidad la carga".

- **Unidades**: un desplegable "Agregar unidad…" y las elegidas al lado, en
  negro con su cruz para sacarlas.
- **Plan de pago** (migración `20261214110000_plan_de_pago.sql`, la corre el
  usuario; hasta entonces el bloque no aparece y nada se rompe): tabla
  `pagos_pactados`, uno por **tramo**: concepto, moneda (ARS/USD), monto de
  una cuota a valores de la firma, cantidad de cuotas, mes de la primera,
  cada cuántos meses, y ajuste (sin ajuste / CAC, sólo en pesos, con su mes
  base). Un anticipo en dólares y 24 cuotas en pesos con CAC son dos tramos.
- En el formulario, `PlanDePagoEditor`: "+ Agregar pago" propone el
  siguiente tramo después de que termina el anterior; el primero viene con
  lo que valen sus unidades en dólares. Con plan, los dos "Comprometido" son
  la suma del plan a valores de la firma y no se editan.
- Al guardar, el plan del formulario reemplaza al guardado (`guardarPlan`,
  antes de vincular las unidades). Sólo si vino en el formulario
  (`con_plan`).
- En la ficha, `CronogramaDePago`: por moneda, el total (con CAC si lo
  lleva), lo vencido a hoy, lo que ya puso y si está "Al día" o "Atrasado";
  abajo cada cuota con su mes, su monto y el monto con CAC. La cuota con CAC
  es el monto × índice de su mes (o el último publicado) / índice del mes
  base, con el CAC que se carga en Cómputo › CAC (hoy no hay ninguno
  cargado: van sin ajustar y se avisa).
- `lib/plan-de-pago.ts` tiene el cálculo, sin base de datos.
- Probado sin guardar: el editor con un anticipo de US$ 110.491 y 24 cuotas
  de $ 1.000.000 con CAC (los comprometidos se llenan solos), y el
  cronograma con un ejemplo e índices inventados: base 100, nov 103 → $
  1.545.000; dic 105,5 → $ 1.582.500; atrasado $ 1.627.500. El guardado no
  se probó: falta la tabla.
- Pendiente posible: que cada aporte se impute a una cuota; hoy se compara
  lo vencido contra el total que puso en esa moneda.

## Beneficio vinculado con todo (14/12/2026)

Pedido del usuario: "¿la ficha beneficio está vinculada con todo el resto? Es
fundamental que todo funcione como una unidad". No lo estaba: tomaba las
superficies y el terreno, pero no las unidades, las fichas, los gastos ni lo
cobrado. Y con la planta tipo marcada y la baja no, la obra pasaba a medir la
mitad (192 m² de venta en vez de 378) y el beneficio daba negativo.

- **Superficies**: las del plano mandan sólo con **todo el edificio
  marcado** (las plantas que usa algún piso, o todas sin pisos).
  `medirSuperficiesDeLaObra` devuelve `faltan`, y
  `recalcularSuperficiesDeLasPlantas` deja en null las de las plantas hasta
  que no falte ninguna: valen las cargadas a mano. Lo guardado en la obra se
  rehace la próxima vez que se guarda una planta, los pisos o la obra.
- **`lib/beneficio-de-la-obra.ts`** junta todo: superficies, Lote, totales
  en dólares de Gastos, avance, Unidades con sus fichas y el dólar de hoy.
- **Dos columnas, Plan y Hoy**:
  - Plan: como antes (valor de venta y objetivo por m² de la obra).
  - Hoy, venta (`ventaDeUnidades` en `lib/beneficio.ts`): con dueño, lo que
    firmó su ficha (cada ficha una vez; si no firmó por nada, el precio de
    lista de sus unidades); libres, a lista; "No a la venta", nada. Los pesos
    pactados suman al dólar de hoy. Con plantas sin marcar, los m² que faltan
    para la superficie de venta entran al valor del plan, y se dice.
  - Hoy, costo de obra (`costoDeObraReal`): lo gastado llevado al 100 %
    según el avance, como el proyectado de Estado. Sin avance, el plan.
  - Terreno: Lote, igual en las dos.
- Arriba, aviso con enlace a las plantas sin superficies marcadas. Cada fila
  lleva a su pantalla (Unidades, Estado, Lote). Abajo, "Ventas": pactado,
  por vender, cobrado y falta cobrar (este lleva a Inversores y compradores).
- Probado en Andonaegui: Plan US$ 133.400 (15 %) con los m² a mano; Hoy US$
  133.399 con 4 unidades a lista más 185,84 m² sin marcar al valor del plan.

## Cocheras en el editor de plantas (15/12/2026)

Pedido del usuario: "en el caso que sean cocheras me imagino ya un rectángulo
de 2,5 x 5 que se ubica en la planta baja y se va numerando automáticamente".

- Herramienta **Cochera** en el modo Venta: un rectángulo de 2,5 × 5 m sigue
  al puntero por su centro y se pone con un clic. Se siguen poniendo de a
  una, sin elegir la recién puesta.
- Cada una es una superficie más (`nombre` "Cochera", tipo del panel) con su
  unidad propia: "Cochera 1", "Cochera 2"… la siguiente al número más alto
  de la planta (`siguienteCochera` en `lib/cocheras.ts`). Así sale sola en
  Unidades, se le asigna comprador y entra en Beneficio; su precio es el de
  sus m² hasta que se escriba otro en Unidades.
- Se pega: si una esquina cae cerca de un punto del dibujo —otra cochera, un
  muro—, se corre entera (`ubicarCochera`). Las superficies de venta ahora
  también atraen en el imán (`verticesMenos`): el balcón contra su depto.
- Panel: tipo y sentido (parada 2,5 × 5 o acostada 5 × 2,5). El sentido va
  en `moldeDeSuperficie.acostada` y no en un estado nuevo, para no sumarle
  hooks al editor (se perdería lo no guardado al recargarse).
- En el plano el rótulo dice "Cochera 3" y no "Cochera 3 · Cochera".

## 3D de Unidades más prolijo (15/12/2026)

Pedido del usuario: "se debería ver más prolijo… quizás el nombre de la
unidad se ve al pasar el mouse y quizás diferenciar la cochera del volumen de
la unidad funcional con otro grafismo".

- Los nombres están escondidos: aparece el de la unidad bajo el mouse (que
  además se aclara un poco y pone la manito) y el de la elegida. Girando la
  vista con el botón apretado no cambia.
- La unidad de tipo Cochera no se levanta como un volumen: es una losa de
  12 cm, del color de su estado, con el contorno blanco, la P y su número
  pintados encima (`marcaDeCochera` en `components/Ventas3D.tsx`).
- Después, más simple todavía (pedido del usuario, 15/12/2026: "solo el
  volumen de venta verde"): sin muros ni líneas, y los volúmenes macizos
  (transparentes se veían las caras de adentro superpuestas). Sólo se
  aclaran las demás cuando hay una elegida; la que está bajo el mouse se
  ilumina un poco. `getEdificioDeVenta` sigue armando los muros, sin uso.

## Todo el ancho en toda la app y Unidades a la vista (15/12/2026)

Pedido del usuario: "si toma todo el borde, que lo tome en toda la app (por
ejemplo en cómputo toma todo el ancho)", y en Unidades "que se vea completo
el módulo del 3D, que no se vea cortado y tenga que bajar".

- `AppShell` ya no tiene tope de 1480 px: todas las pantallas usan el ancho
  entero con los márgenes de siempre, y arrancan en el mismo lugar. Se sacó
  la opción `aLoAncho`, que sólo usaba el cómputo.
- Unidades: con 3D, las cuatro tarjetas (vendidas, vendido, cobrado, por
  vender) pasan al panel de al lado del 3D (`resumen` de `Ventas3D`), arriba
  de los estados. El 3D mide el alto de la ventana menos el encabezado
  (`max(440px, calc(100vh - 330px))`), así se ve entero al entrar. Sin 3D,
  las tarjetas siguen arriba como antes.

## Encabezado de la obra más bajo (15/12/2026)

Pedido del usuario: sacar el barrio o la ubicación del título de la obra
"para tener más altura y que entren más cosas en todas las pantallas; con el
nombre del emprendimiento y el logo de LAR está bien".

- `ObraHeader` ya no muestra `obra.ubicacion` (sigue cargada en la obra y se
  ve en Editar obra). El nombre y el logo van centrados en alto, con menos
  aire abajo: unos 45 px más para el contenido en cada pantalla de obra.
- El 3D de Unidades ahora mide `calc(100vh - 290px)` para seguir ocupando
  justo el resto de la ventana.

## Cuenta corriente de inversores y compradores (15/12/2026)

Pedido del usuario, mirando cómo lo resuelve otra plataforma de desarrollos:
llevar la cuenta corriente por cliente y unidad. Con nuestro diseño, sin
tablas nuevas.

- **`cuentaCorriente`** (`lib/plan-de-pago.ts`): toma el plan, el CAC y lo
  que puso en cada moneda, e **imputa lo puesto a las cuotas en orden, la
  más vieja primero**. Cada cuota queda Pagada, Parcial, Vencida o A vencer,
  con lo pagado y lo pendiente. Por moneda: total, vencido, cobrado, saldo
  vencido (el atraso) y saldo. Además cuántas pagó, la próxima por vencer y
  el estado (Al día, Atrasado, Saldado). Pesos y dólares no se mezclan.
- **Lista** (Inversores y compradores): ahora "Cuentas corrientes". Por
  persona: unidades (con enlace al 3D), estado, cuotas pagadas, cobrado,
  vencido sin cobrar, saldo y próximo pago. Arriba: cobrado, vencido sin
  cobrar, por cobrar y cuántos están al día. Sin plan, el saldo es lo firmado
  menos lo puesto, como antes. `getPlanesDeLaObra` lee todos los planes de una.
- **Ficha**: "Cuenta corriente" con una rueda de cuotas pagadas y la próxima,
  las tarjetas por moneda, y la tabla de cuotas con Pagado, Pendiente y
  Estado (la próxima, resaltada).
- Probado con datos de ejemplo en una página temporal (ya borrada): no hay
  ninguna ficha con plan cargado todavía. Pendiente para más adelante: estado
  "Cedido", avisos de pago.

## Ingresos unidos con la cuenta corriente (15/12/2026)

Pedido del usuario: "¿los ingresos no se deberían vincular además con los
de los inversores y compradores?". Ya lo estaban de un lado (un ingreso de
comprador elige su ficha y suma en su cuenta); faltaba el otro.

- **`lib/cobros.ts`**: `getCuotasACobrar` (de cada ficha con plan, las
  cuotas vencidas sin pagar enteras y la próxima) y `getCobroDe` (la cuota
  más vieja sin pagar de una ficha, con lo pendiente y su detalle "Anticipo ·
  3 de 36").
- **Ingresos**: sección "A cobrar" arriba de "Lo que entró", con quién, la
  cuota, cuándo vence, lo pendiente y si está vencida. "Registrar cobro"
  abre `ingresos/nuevo?cobro=<ficha>`.
- **Ingreso nuevo** con `?cobro=`: sale con el origen (Comprador o Inversor),
  la ficha, el detalle, el monto pendiente y la moneda de esa cuota
  (`cobro` en `IngresoForm`). Al guardarlo paga esa cuota en la cuenta
  corriente, porque lo puesto se imputa en orden.
- **Ficha**: botón "Registrar cobro" en su Cuenta corriente, al mismo lugar.
- Probado con la ficha de Julián Serra en Andonaegui (36 cuotas de
  $ 5.000.000 con CAC desde dic. 2026), sin guardar ningún ingreso.

## Ficha de inversor o comprador: para leer, y Editar aparte (15/12/2026)

Pedido del usuario: "cuando ingreso a la ficha esta información ya debería
estar cargada, salvo que quiera editar el plan de pago; mostraría
directamente la cuenta corriente, saldo pendiente de pago, cuotas".

- **`inversores/[inversorId]`** (nueva) es la ficha: tipo, nombre,
  observaciones y "Editar ficha"; la cuenta corriente con "Registrar cobro";
  sus unidades y sus cobros (con "Registrar cobro" también). Sin plan de
  pago: comprometido, cobrado, saldo pendiente y "Cargar plan".
- **`inversores/[inversorId]/editar`** queda sólo con el formulario y "Dar de
  baja". Guardar (crear o editar) vuelve a la ficha; los errores, al
  formulario.
- Todos los enlaces a una ficha (lista, Ingresos, Unidades, 3D) van a la
  ficha y no al formulario.
- Cuenta corriente: suma "Saldo pendiente" por moneda, y la tabla muestra
  hasta la próxima cuota y dos más; el resto, plegado en "Ver las N
  restantes", con las mismas columnas (`tableLayout: fixed`).
- Después (pedido del usuario: "siempre manejemos la misma lógica de
  diseño"): el resumen de la cuenta va en las cuatro tarjetas de siempre
  (`ui.statsGrid`) a todo el ancho —cuotas pagadas con la rueda, saldo
  pendiente, atrasado o al día, cobrado—, y "Editar ficha" va junto a
  "Registrar cobro" arriba de la tabla de cuotas. Sin plan, igual: tarjetas
  y los dos botones juntos.

## Resumen para mandarle a un inversor o comprador, con registro (15/12/2026)

Pedido del usuario: "de cada ficha que se va generando, comprador, inversor,
etc., se pueda ir armando un resumen en 3D para enviarle, y que se pueda tener
un registro también". Primera etapa de "todo vinculado" con las personas;
después siguen contratistas y proveedores con la misma lógica.

- **`inversores/[inversorId]/resumen`**: una hoja sola, sin la barra de la
  app, para bajar en PDF (el de imprimir del navegador; los botones llevan
  `data-no-imprimir`). Trae el logo, el nombre, el 3D del edificio con **sus
  unidades en verde** y lo demás gris, sus unidades (m² y precio), las
  tarjetas de la cuenta, todas las cuotas y los pagos recibidos. Sin plan:
  comprometido, pagado y saldo.
- **`lib/resumen-de-ficha.ts`** arma los datos (`DatosDelResumen`, todo
  serializable) y la escena del 3D. **`components/Resumen3D.tsx`** dibuja el
  3D una vez con three.js (reusa `extruir` y `marcaDeCochera` de Ventas3D) y
  lo pasa a JPG, así sale igual en el PDF y se guarda.
- **Registro**: tabla `resumenes_enviados` (migración
  `20261215100000_resumenes_enviados.sql`, **hay que correr `npx supabase db
  push`**). "Guardar en el registro" vuelve a armar los datos en el servidor
  y guarda esa foto más la imagen del 3D; `?registro=<id>` la reabre tal como
  se mandó. La ficha lista los "Resúmenes enviados" con fecha y hora.
- En la ficha, "Resumen" va junto a "Editar ficha" y "Registrar cobro".

## Ficha de contratista o proveedor, con resumen y registro (15/12/2026)

Segunda etapa del pedido del usuario: "lo mismo para los contratistas de las
obras o proveedores, que todo se vaya vinculando y teniendo una relación".

- **`proveedor/[proveedorId]`** pasa a ser una ficha con la lógica de la de
  un comprador. Las cuatro tarjetas son cotizado, pagado, falta pagar y
  **avance de sus rubros**: el acumulado de cada rubro cotizado, pesado por
  lo que cotizó. Debajo, "Le corresponde $X" (cotizado × avance) o, si se le
  pagó más que eso, "Adelantado $Y" en rojo. Después vienen sus rubros (con
  la barra de avance, según avance, pagado y falta pagar), sus cotizaciones
  (todas, con su estado y "Ver"), sus pagos y los resúmenes enviados.
  Botones: "Resumen" y "Registrar pago".
- **`lib/ficha-de-proveedor.ts`** arma todo (`FichaDeProveedor`, también
  serializable). **`components/CuentaDelProveedor.tsx`** tiene las tarjetas
  y la tabla de rubros, que son las mismas en la ficha y en el resumen.
- **"Registrar pago"** abre `gastos/nuevo?pagar=<id>`, con la fecha de hoy y
  él ya elegido. Si cotizó un solo rubro en la obra, también trae el rubro y
  el tipo de gasto.
- **`proveedor/[proveedorId]/resumen`**: la misma hoja que la del comprador,
  sin 3D por ahora, con el mismo PDF y el mismo "Guardar en el registro".
- `resumenes_enviados` ahora tiene `proveedor_id`, e `inversor_id` dejó de
  ser obligatorio: tiene que estar uno de los dos. Se cambió la misma
  migración `20261215100000`, porque todavía no se había corrido.
- Su nombre lleva a la ficha desde Gastos (como antes), un rubro,
  **Presupuestos**, el **detalle de un gasto** y el catálogo de contratistas
  ("Ver ficha" en cada renglón).
- Después (pedido del usuario: "en Gremios tengo el resumen de cómo viene
  cada contratista; tocar en Hugo y que me lleve a su resumen"): en Gremios,
  tanto en Mano de obra como en Materiales, cada nombre lleva a su ficha. La
  Agenda ya tenía "Ver ficha".

## Imagen de cada unidad, en vez del 3D, en el resumen del comprador (15/12/2026)

Pedido del usuario: "el 3D en el resumen del cliente si compra una unidad no
queda bien; para cada unidad que se vincula con un cliente subamos una imagen
de la unidad en JPG, para que se identifique con esa imagen y no con el 3D".

- Migración **`20261216100000_imagen_de_la_unidad.sql`** (hay que correr
  `npx supabase db push`):
  - `unidades` suma `imagen_drive_id`, `imagen_nombre` e `imagen_mime`.
  - `resumenes_enviados` suma `imagenes_drive_ids text[]`.
- **Unidades**: la tabla tiene una columna "Imagen". Al tocarla se elige un
  JPG, PNG o WebP de hasta 15 MB, que se sube a Drive (carpeta `unidades` de
  la obra) con `subirImagenDeUnidad`. Si la unidad todavía no tenía fila, se
  crea. Con imagen, muestra la miniatura; tocarla la cambia. La anterior no
  se borra de Drive, porque puede estar en un resumen ya enviado.
- `getUnidadesDeLaObra` lee la imagen en una consulta aparte: si falta la
  migración, sólo falla eso y no las unidades.
- `/archivos/<id>` reconoce las imágenes de unidades y las de los resúmenes
  guardados (`imagenes_drive_ids`).
- **Resumen del comprador**: muestra la imagen de cada unidad suya (con el
  rótulo si son varias), y si no hay imagen, nada. El 3D salió:
  `Resumen3D.tsx` se borró, y "Guardar en el registro" anota los ids de las
  imágenes en vez de una foto del 3D. La columna `imagen` de
  `resumenes_enviados` queda sin uso.

## Una sola separación entre bloques en toda la app (15/12/2026)

Pedido del usuario: "que las fichas tengan siempre la misma separación, en
los laterales y en los altos; quiero que mantengamos una misma separación en
toda la app, una unidad estética simple y clara". En Unidades sin unidades,
las tarjetas quedaban pegadas al recuadro de abajo.

Se resolvió con reglas generales en `app/globals.css` y no pantalla por
pantalla:
- `.marco-de-pantalla > * + *`: 20px entre bloques uno debajo del otro, lo
  mismo que entre tarjetas de una fila (`ui.statsGrid`). Lo que trae su
  margen en línea, como los títulos de sección (`ui.toolbar`, 32px), lo
  conserva.
- `h3 + *` dentro de un recuadro, salvo en filas flex o grid: 16px. El reset
  de Tailwind dejaba los títulos de cada recuadro pegados a su tabla (en la
  portada de la obra: "Ejecución presupuestaria", "Balance entre empresas",
  "Terreno").
- `table + p`: 14px para la nota al pie de una tabla.

Se midieron con un script todas las pantallas de 3 de Febrero y Andonaegui y
las de afuera de la obra. Los únicos huecos chicos que quedan son a
propósito: la volanta y el título (8px) y los renglones de una lista con su
línea divisoria.

## Repetir una unidad en la planta (15/12/2026)

Pedido del usuario: "en 3 de Febrero cargué una planta con siluetas de venta
y esa misma silueta se repite en las 3 unidades; podría estar bueno poder
copiar las siluetas para que sea más rápido".

- Herramienta **Repetir unidad** en el modo Venta, después de Cochera. Un
  clic en una superficie toma **su unidad entera** (todas las superficies
  con la misma unidad: el depto, la galería, los patios); sin unidad, sólo
  esa. También desde la superficie elegida, con el botón de duplicar junto
  a Borrar ("Repetir su unidad").
- La copia sigue al puntero por su centro y se pega como una cochera: si
  una esquina cae cerca de un punto del dibujo —la esquina de la unidad de
  al lado—, se corre entera. Cada clic pone una y se sigue poniendo; Esc la
  suelta para tomar otra.
- Cada una sale con la **unidad que sigue** (`siguienteUnidad`): "Unidad 1"
  → "Unidad 2" → "Unidad 3" (la siguiente a la más alta de la planta),
  "A" → "B", "1.º A" → "1.º B"; sin número ni letra al final, " 2". Nombre,
  tipo y porcentaje van igual.
- Panel: la unidad que sale, Sentido (igual o **espejada**, para la de
  enfrente) y Giro (de a 90°), y cuántas superficies y m² de venta lleva.
- `lib/repetir-unidad.ts`. La copia vive en `moldeDeSuperficie.copia`, no
  en un estado nuevo, por lo mismo que `acostada`. Sin migraciones.
- Probado en 3 de Febrero: la Unidad 1 (5 superficies, 55,18 m² de venta)
  se puso al lado como Unidad 2 y la siguiente salía Unidad 3; se deshizo.

## Mover una superficie de venta entera (15/12/2026)

Pedido del usuario: "al seleccionar un área no la puedo mover; se mueven
sus bordes pero no la figura entera".

- Con Seleccionar, agarrar una superficie **de adentro** y arrastrarla la
  corre entera (`superficieEntera` en el `Agarre`, cursor de mover). Los
  puntos y los lados se siguen agarrando como antes.
- Se pega como una cochera: si una esquina cae cerca de un punto del
  dibujo (sin contar los suyos), se corre para que coincidan.
- Un solo paso en el historial por arrastre: Ctrl+Z la devuelve de una vez.
  Un clic sin mover sólo la elige.
- Probado en 3 de Febrero con el patio de ingreso de la Unidad 1: se movió,
  se pegó a la esquina de la galería y volvió con Ctrl+Z.

## Las figuras enteras se apoyan en las líneas guía (15/12/2026)

Pedido del usuario: "las siluetas deberían detectar las líneas guía
también". Dibujar una superficie punto por punto y mover una esquina ya se
pegaban a las guías (`ajustar` con `lineasDeApoyo`); lo que no las miraba era
lo que se lleva entero: arrastrar una superficie, la copia de Repetir unidad
y la cochera, que sólo buscaban esquinas.

- **`lib/pegar-figura.ts`**, `corrimientoParaPegar(esquinas, puntos, lineas,
  tolerancia)`: primero esquina con esquina (como antes); si no hay, de a un
  eje contra las líneas derechas de `lineasDeApoyo()` —las guías y las caras
  de muros horizontales o verticales—. Un lado cerca de una guía vertical se
  corre de costado hasta ella, uno cerca de una horizontal, de arriba abajo,
  y las dos a la vez. Una cara de muro sólo atrae a lo largo de su largo.
- La usan el arrastre entero de la superficie, `ubicarCopia` y
  `ubicarCochera` (ahora reciben las líneas).
- Probado en 3 de Febrero, en una pestaña aparte y sin guardar: con una guía
  vertical, el borde del patio arrastrado y el de la copia de la Unidad 1
  quedaron justo sobre ella.

## Unidades de toda la obra en el desplegable (15/12/2026)

Pedido: en 3 de Febrero son 3 casas en dúplex, así que planta baja y planta alta son la misma Unidad 1, 2 y 3. El desplegable **Unidad** de una superficie ahora ofrece también las unidades escritas en las otras plantas de la obra, no sólo las de la planta abierta. La página de la planta las pasa al editor en `venta.unidades`, y el editor las junta con las suyas en `unidadesDeLaObra` (sin repetir, por `claveDeUnidad`).

**Repetir unidad** y la **cochera** siguen numerando sólo con las de la planta: copiar la Unidad 1 en la planta alta da Unidad 2, no Unidad 4.

"+ Nueva" en `ElegirUnidad` ya no propone "A" cuando las unidades van con número. Con Unidad 1 a 3 propone "Unidad 4" (usa `siguienteUnidad`).

Pendiente de mirar: con la **Definición de pisos** cargada, `unidadesDelPlano` agrupa por piso y nombre, así que la Unidad 1 de PB y la de PA salen como dos unidades funcionales. Sin pisos se suman.

## Mesa técnica: 2D y 3D con estilo profesional (15/12/2026)

El editor de plantas y el visor 3D pasan a una sola identidad, tomando a Archicad como referencia. El cambio es sólo visual: ninguna función cambió.

- Estilos comunes en `lib/mesa-tecnica.ts` (colores `MESA`, barras, paletas, botones). Un solo acento, azul #2563EB, para lo activo. El naranja de manijas e imanes del dibujo (`ACENTO`) quedó igual.
- Arriba, una barra de título con volver, la planta y las pestañas 2D / 3D como documentos. Debajo, una barra con los modos en un control segmentado y las ayudas que antes flotaban sobre el plano: escuadra, guías, auxiliares y capas.
- 2D: herramientas agrupadas y con nombre (Elegir, Dibujar, Modificar, Medir y ubicar). La pista de la herramienta pasa a una barra de estado al pie. Los rótulos de las superficies de venta se ajustan al tamaño de la figura y ya no se pisan.
- 3D: la regla y su lectura van en la barra de estado, el botón "2D" flotante es ahora una pestaña, y los menús y el panel quedan planos sobre fondo #E4E7EB.
- Todo en modo claro: el menú lateral de la obra sigue siendo el de siempre. `Volver` y `BotonDefinirPisos` aceptan `aspecto` para tomar el estilo de la mesa.
- Pendiente: llevar esta identidad al resto de la app.

## La identidad de la mesa técnica en toda la app (15/12/2026)

El resto de las pantallas toma el aspecto del 2D y el 3D. Es sólo estética: la estructura, los textos, los tamaños y las funciones quedan tal cual. Todo es modo claro (el usuario no quiere menús oscuros).

- La página va sobre el gris #F3F4F6, con los paneles en blanco encima: borde fino #D9DDE3, esquinas de 6 a 8 px y sin la sombra que los hacía flotar. Se hace en `components/ui.ts` (SOMBRA, BORDE, RADIO, botones, inputs, tablas), `AppShell`, la portada y el login.
- Los menús laterales (`ObraSidebar`, `AppSidebarRail`) son blancos, con la fila activa en azul suave (#E8F0FE / #1D4ED8).
- Las barras de avance usan el azul de acento. El botón principal es el tinta #1C2026, como el Guardar del 2D.
- Los grises sueltos de las pantallas pasan a la escala de la mesa (#1C2026, #4A525D, #5B6470, #8B939E, #D9DDE3, #E3E6EA…). Lo hizo un reemplazo mecánico de colores y radios; no tocó el 2D, el 3D ni `Ventas3D`. El verde y el rojo de la plata siguen iguales.

## Documentos de la ficha de inversores y compradores (15/12/2026)

La ficha de cada inversor o comprador suma una sección **Documentos**, entre "Sus unidades" y "Sus cobros". Tiene un renglón por boleto de compraventa, factura de compra, escritura y otro, con sus archivos y el botón Subir. Cada renglón acepta varios archivos: un boleto con anexos, varias facturas.

- Tabla `inversor_documentos` (migración `20261216110000_documentos_del_inversor.sql`, la corre el usuario con `npx supabase db push`). La ven quienes ven la obra y la cargan los administradores, igual que la ficha.
- Los archivos van a Drive, a "Inversores y compradores / <nombre>" (`carpetaDrive.inversor`). Se abren con el visor de la app (`/ver/<id>`, `lib/archivos.ts`) y el reordenamiento de Drive los acomoda (`lib/orden-drive.ts`).
- Quitar un documento borra la fila y el archivo de Drive, con confirmación. Si se borra la ficha entera, sus filas se van con ella (cascade), pero los archivos quedan en Drive.
- Acciones: `subirDocumentoDelInversor` y `quitarDocumentoDelInversor`, en `app/obras/[obraId]/inversores/actions.ts`. Componente: `components/DocumentosDelInversor.tsx`.
- **Nombre libre (15/12/2026, migración `20261216120000_documentos_con_nombre_libre.sql`):** `tipo` deja de ser una lista cerrada y pasa a ser el nombre del documento. El usuario lo pidió para cargar, por ejemplo, el documento de identidad. No hay renglones fijos: aparecen sólo los documentos cargados, pero las columnas (Documento, Archivos) se ven siempre, con un renglón de guiones si no hay nada. "Otro" desaparece. Al tocar un archivo se abre un **visor encima de la ficha**: un PDF en un iframe de `/archivos/<id>` o una imagen, con el tipo, el nombre, Descargar, anterior y siguiente («1 de 3», con las flechas del teclado) y la cruz o Esc para cerrar. Ya no navega a `/ver`. El botón **Cargar archivo**, junto al título, abre un renglón con una lista (`DOCUMENTOS_SUGERIDOS`, más los nombres ya usados en la ficha) y la opción "Otro nombre…", que muestra un campo para escribirlo. Después se elige el archivo. Cada nombre nuevo queda como un renglón más, con su propio Subir. Un nombre escrito con otras mayúsculas o espacios se suma al documento que ya existe.

## Valor de cada unidad en la ficha: por m², pactado o al costo (15/12/2026)

El usuario lo pidió así: "toma el valor según los m² pero los valores de las unidades pueden variar… podría estar la posibilidad que ese comprador adquiera una unidad al costo". Eligió un valor por unidad y, al costo, el costo estimado prorrateado.

- **Formas** (`FORMAS_DE_PRECIO` en `lib/unidades-funcionales.ts`):
  - Por m²: `precio_usd` null, m² de venta × valor de venta del m² de la obra.
  - Pactado: `precio_usd` cargado.
  - Al costo: columna nueva `unidades.al_costo` (migración `20261216130000_unidades_al_costo.sql`).
  - El valor de una unidad sale siempre de `precioDeUnidad(datos, medida, valorM2, costoM2Venta)`, que usan la ficha, el resumen, Unidades, Ventas 3D y Beneficio.
- **Al costo**: (terreno + m² de construcción × costo del m² de la obra) ÷ m² de venta de la obra, por los m² de venta de la unidad. Lo calcula `getCostoDelM2DeVenta(obra)` en `lib/beneficio-de-la-obra.ts`, con las mismas superficies y el mismo terreno que Beneficio (función `getSuperficiesYTerreno`). No se guarda: se mueve solo.
- **Editar ficha**:
  - Cada unidad elegida es un renglón con sus m², la forma y el valor (editable si es pactada).
  - El comprometido en dólares sigue la suma de las unidades mientras no se escriba otro. Si difiere, aparece "Tomar el valor de sus unidades".
  - Al guardar, `vincularUnidades` graba la forma y el valor en cada unidad (`forma:<clave>`, `precio:<clave>`). Una unidad que deja de ser del comprador pierde lo de al costo.
- **Ficha**: "Sus unidades" muestra Forma y Valor.
- **Unidades**: una al costo muestra su valor de costo con la marca "al costo"; escribirle un precio la pasa a pactada.
- **Sin la migración**: `guardarUnidad` guarda igual lo que no es al costo, y para al costo avisa que falta correrla.

## Tabla de Unidades: sin Imagen, con Saldo y tipologías propias (15/12/2026)

- **Imagen**: el usuario pidió sacar la columna. La acción `subirImagenDeUnidad` y la columna `unidades.imagen_drive_id` siguen, y el resumen del comprador sigue mostrando las imágenes ya subidas, y la imagen ahora se sube desde la ficha del comprador: columna Imagen de "Sus unidades", componente `ImagenDeUnidad`.
- **Saldo**: columna aparte de Cobrado, para que la fila no crezca. Muestra lo que resta, "Pagado" en verde si ya está saldado, o "—" sin comprometido. La marca "al costo" va en la misma línea que el precio. La columna para borrar existe sólo en "Ya no están en el plano".
- **Tipos**: `TIPOS_DE_UNIDAD` suma Casa y Dúplex, y `TipoDeUnidad` pasa a ser texto libre. "Agregar tipología…" en el desplegable abre un campo: Enter o salir del campo guarda, Escape cancela. Si el nombre ya existe con otras mayúsculas, se usa el que está.
  - El desplegable ofrece los de siempre más los que ya usa la obra.
  - Migración `20261216140000_tipologias_de_unidad.sql`: el control de la base pasa de la lista cerrada a "no vacío, hasta 60 letras".
  - `guardarUnidad` limpia el tipo con `limpiarTipo`.

## Costo de obra proyectado: lo gastado + lo que falta al plan (15/12/2026)

`proyectarCosto` (lib/beneficio.ts) = gastado + costo del plan × (1 − avance). Antes era gastado ÷ avance, y con 3 % de avance en 3 De Febrero daba una obra de US$ 2,5 millones y un beneficio de −914 %. Lo usan el Beneficio (`costoDeObraReal`, ahora recibe el costo del plan) y el m² proyectado de Estado (`calcularValorM2`, con el objetivo × superficie). Sin plan u objetivo queda la regla de tres de antes.

## Herramienta Herrería en el editor de plantas (16/12/2026)

Pedido del usuario: una herramienta Herrería con barandas (se define la altura) sobre las que se montan puertas y portones. Elegido: sólo "Baranda abierta" como tramo; módulos "Puerta de abrir" y "Portón de 2 hojas"; cómputo **global por tipo** (el plano cuenta cuántas hay); se traza como **línea libre**.

- Modelo: `lib/planta-herreria.ts` → `Dibujo.herreria = { tipos, tramos, modulos }` (en el JSON de la planta, sin migración). Tipos B1 / PH1 / PT1 con alto, ancho (módulos) y tarea. Tramo = segmento a→b (se encadenan como muros); módulo = en su tramo a una fracción `t`, con `lado` y `mano`.
- 2D (`EditorPlanta`): herramienta "herreria" en Dibujar; en el panel "Qué es" elige Baranda/Puerta/Portón y el tipo (o "Nuevo tipo…"). Selección `tipo: "herreria" | "modulo"`; capa de vista "herreria".
- 3D (`lib/planta-3d.ts`): postes cada ~1,20 m, pasamanos y zócalo; hojas cerradas. Clase de sólido "herreria", una ficha por tipo (`herreria:<tipoId>`).
- Cómputo (`delPlano`): un renglón por tipo con tarea; gl o u = cuántas (barandas por corrida), ml = metros, m² = paño. `esGlobal` cuenta "gl".
- Pendiente: solapa Documentación (PDF de detalle por tipo, visible en 2D y 3D). El 3D no se probó en pantalla porque requería guardar una planta real.

## Rubros sin avance: trámites, impuestos y honorarios (16/12/2026)
`rubros.lleva_avance` (migración `20261216200000_rubros_sin_avance`, aplicada).
En false: Gastos Administrativos, Impuestos, Asesor Estructural, Trámites y
Gestiones Municipales, Estudio de Suelos y Terreno. Esos rubros no aparecen en
Avances ni pesan en el avance general (`getAvancePorRubro` filtra, y la vista
`obra_resumen` también: las dos fórmulas tienen que decir lo mismo). En la
ficha del proveedor no cuentan para lo "adelantado". Se cambia con el tilde
**Avance** de Rubros y Tareas, y el cambio va a todas las filas con ese nombre
(plantilla y todas las obras, sin mayúsculas ni acentos): un trámite es trámite
en cualquier obra. La plantilla lo pasa a las obras nuevas
(`sembrar_rubros_de_obra`). En pantallas angostas la lista de rubros va de a
uno por renglón (`.grilla-de-rubros` en `app/celular.css`).

## Copiar y espejar varias cosas en la planta (16/12/2026)

Pedido del usuario: copiar elementos —muros, por ejemplo— y espejarlos, para
armar una unidad y repetirla espejada al lado. Elegido por el usuario: elegir
con **rectángulo y Shift+clic**, los botones **en el panel**, el eje
**vertical, horizontal o una línea marcada**, y que el rectángulo tome **todo
lo visible** de cualquier modo.

- **Elegir varios**: con Seleccionar, arrastrar desde un lugar vacío tira un
  rectángulo. De izquierda a derecha (línea llena) toma lo que queda entero
  adentro; de derecha a izquierda (punteado), lo que toca. Shift+clic suma o
  saca uno; Shift con el rectángulo suma. Lo oculto en Capas no se elige. Una
  sola cosa queda como una selección común, con su ficha.
- Lo que vive encima de otra cosa va con ella: las aberturas, las bocas en
  muro, los tramos de capa y las caras con capas propias (`Dibujo.caras`) con
  su muro; las puertas y portones con su baranda. Shift+clic sobre una
  abertura, una capa o una boca en muro elige su muro.
- **Panel "N elementos"**: Copiar lo elegido, Borrar, y Espejar con tres
  botones (sobre una vertical, una horizontal o una línea) para "Lo elegido"
  (se da vuelta en su lugar, sobre su centro) o "Una copia" (sale pegada al
  borde de la derecha o de abajo: la unidad de al lado). La línea se marca con
  dos clics que se pegan como al dibujar.
- **Copiar**: como Repetir unidad, la copia sigue al puntero por su centro,
  con Sentido (igual o espejada) y Giro, se pega a esquinas y guías
  (`corrimientoParaPegar`) y cada clic pone otra. Esc termina y deja elegida
  la última. También Ctrl+C / Ctrl+V, con una cosa o con varias.
- Lo copiado sale con ids nuevos y conserva tipos, tareas y terminaciones. Las
  columnas, vigas y losas siguen la numeración (`siguienteNombre`); las
  superficies de venta salen con la unidad que sigue (`siguienteUnidad`).
- **Espejar sin dar vuelta las caras**: un muro espejado cambia de punta
  (a ↔ b), así su lado 1 sigue siendo el mismo y las capas, el revestimiento,
  el zócalo y el `lado` de aberturas y bocas no cambian; lo que va a lo largo
  se mide desde la otra punta (t → 1 − t, cantos a ↔ b). Lo que cambia es la
  mano de puertas y portones. Las columnas cambian de ancla (si ↔ sd, ii ↔
  id), giran al revés y sus lados vistos 1 ↔ 3; las vigas, sus puntas vistas.
- `lib/copiar-elementos.ts` (sin React): `llevarPiezas` (copia o en su
  lugar), `borrarPiezas`, `piezasEnRectangulo`, `movidaDeCopia`,
  `espejoSobre`. En el editor, lo elegido entre varios es un tipo más de
  `Seleccion` (`Varios`), con el rectángulo, la copia y la línea adentro, y
  las herramientas `pegar` y `espejo` no van en la caja: **no se sumaron
  hooks al editor** (la recarga en caliente lo rehace y se pierde lo no
  guardado). El portapapeles y el Shift del toque van fuera de React.
- La herramienta **Copiar** de Modificar sigue siendo la de terminaciones.
- Probado en LAR Andonaegui, Planta tipo, en una pestaña aparte: el
  rectángulo tomó la unidad (51 elementos); la copia espejada al lado dio
  vuelta la mano de las puertas, las capas y las bocas; Shift+clic, Ctrl+C /
  Ctrl+V con el imán y el espejo sobre una línea en diagonal. Se guardó una
  copia espejada, el 3D la mostró con el balcón, las barandas, las ventanas,
  las losas y las columnas del otro lado, y se deshizo y se volvió a guardar.
- **Entre dos puntos** (pedido del usuario, 16/12/2026): un cuarto botón de
  Espejar, para lo elegido o una copia. Dos clics que se pegan como al
  dibujar: el punto de lo elegido que se lleva (1) y dónde tiene que caer (2).
  El eje es la mediatriz de 1–2 —perpendicular, por el punto medio—, así el 1
  queda justo sobre el 2: la esquina de una unidad sobre la de la otra, del
  otro lado del palier. Mientras se marca se ven el eje y lo espejado
  (`espejoEntre` en `lib/copiar-elementos.ts`). Probado en Andonaegui, sin
  guardar: la copia de la unidad izquierda cayó sobre la del frente.
- Pendiente: arrastrar varios a la vez (hoy se copian, se espejan o se borran).

## Mover desde las esquinas y cotas a lo de al lado (16/12/2026)

Pedido del usuario: "que todas las herramientas del 3d y 2d permitan un
dibujo rápido para un control más eficiente de la obra": columnas que se
muevan de los vértices, muros de los bordes, guías con cotas para saber
cuánto mover un muro.

- **Columna por una esquina**: con la columna elegida (en Estructura) sus
  cuatro esquinas son manijas. La que se agarra es la que se pega a
  esquinas, caras y guías; la columna va entera (`alAncla` en el agarre).
- **Muro por una esquina de su cuerpo**: con el muro elegido, cuadraditos en
  las esquinas de sus caras. Agarrado de uno, el muro va entero, sin
  estirarse ni girar, y lo que se pega es esa esquina (`esquina` en el
  agarre `muroEntero`). Las esquinas que caen a menos de 8 px de una punta
  no se muestran: ahí manda la punta, que lo estira. Con poco zoom, entonces,
  sólo quedan las puntas y el medio.
- **Cotas a lo de al lado**: con un muro o una columna elegidos se ve, de
  cada cara, la distancia a la línea paralela más cercana que tiene
  enfrente: la cara de otro muro, el lado de una columna visible o una línea
  auxiliar (`lib/cotas-al-lado.ts`). Se actualizan mientras se arrastra.
  Tocando una se escribe la medida y lo elegido se corre hasta que mida eso
  (`llevarACota`). En el muro van a un cuarto del largo, porque en el medio
  está la cota de su largo. No se muestran distancias de menos de 5 mm.
- Probado en Andonaegui, sin guardar: un muro de 3,76 m se corrió escribiendo
  1,20 y desde su esquina, sin cambiar el largo ni el agarre; la columna C04
  se corrió escribiendo 0,10 y desde una esquina. Todo se deshizo.

## Copiar y espejar con una sola cosa elegida (17/12/2026)

- Con una sola cosa elegida, Propiedades suma al final el bloque "Copiar y
  espejar": Copiar (la copia que sigue al puntero) y los cuatro espejos, para
  lo elegido y para una copia, igual que con varios.
- No aparece en lo que vive encima de otra cosa (abertura, capa, módulo de
  herrería, boca en un muro): copiarlo se llevaría el muro o el tramo entero.
- Probado en Andonaegui, sin guardar, con la banquina de la cocina: la copia
  espejada salió al lado y Copiar dejó la copia siguiendo al puntero. Se
  deshizo.

## El pase al cómputo perdía las subtareas y las capas de los tipos de muro (17/12/2026)

- `getPase` buscaba nombre y unidad sólo de las tareas que el dibujo nombra;
  las subtareas y las capas de los tipos de muro se sumaban después, sin
  unidad. Salían "Una tarea que ya no está en el catálogo" y no se pasaban.
  Ahora usa el catálogo entero (`getTareasDelCatalogo`, que ya se leía).
- En Andonaegui apareció para pasar "Premezcla impermeable, grueso y fino
  exterior (manual)", 44,76 m², de un tipo de muro. Siguen sin pasarse, con
  su nombre: "Pastinado de juntas" (gl) y "Buña Perimetral Z" (ml), subtarea
  del cielorraso de placa de yeso (m²): una subtarea sólo copia la medida de
  su madre si mide lo mismo.

## La buña perimetral, subtarea del cielorraso, va por su borde (17/12/2026)

- Pedido del usuario: una subtarea en metros de un cielorraso en m² se mide
  por el **perímetro del cielorraso** (el contorno propio, o el del
  ambiente), no se deja afuera.
- `medirCaras` devuelve `bordesDeCielorraso` (metros de borde por capa de
  cielorraso, sólo ambientes; los cajones no suman). `delPlano` le pone
  `borde` al renglón del cielorraso, y la subtarea en ml sale de ahí.
- En Andonaegui: Buña Perimetral Z para Durlock, 191,96 ml del plano (4
  pisos); el cómputo tenía 52,64 ml. No se pasó nada: sólo se miró la vista
  previa.

## Desglose: en la unidad de la tarea va una por cada una (17/12/2026)

- Pedido del usuario: cargar la mano de obra de hormigón directo por m²
  ($210.000) y que se multiplique por lo computado, sin desglosar.
- En `DesgloseTarea`, elegir para un renglón la unidad de la tarea (m² en
  una tarea de m², "m2" o "m²") pone la cantidad en 1 por unidad: en la obra
  queda lo computado (465,12) y sólo se escribe el precio. Se puede cambiar
  después (una membrana con desperdicio, 1,10 m² por m²).
- Sólo al cambiar la unidad: un renglón ya guardado en m² con otra cantidad
  queda como está. El de Andonaegui tenía 0,98 en la obra ($441 por m²).

## Cómputo: el total de cada rubro, alineado (17/12/2026)

- La fila "Subtotal" del rubro estaba corrida una columna (el nombre ocupaba
  3 y no 4): los materiales caían bajo Unitario y la mano de obra pegada al
  total. Ahora es "Total {rubro}", cada suma bajo su Subtotal, el total del
  rubro en 15 px bajo Total, sobre una banda gris (`filaPie`).
- Subtotal pasa de 104 a 128 px y Total de 124 a 150: con decenas de millones
  los montos se pisaban.

## Herramienta Escalera en el modo Estructura (17/12/2026)

Pedido del usuario: "la parte de la escalera para armarla me gustaría detallar
altura de alzada y altura de pedada, descanso y ver si en los bordes de los
escalones agregar ángulos L de nariz para que no se rompa". Elegido con el
usuario: **recta, en L y en U**; **la app calcula los escalones** (se pone la
pedada y la alzada máxima); al cómputo pasan **m³ de hormigón y ml de ángulo
de nariz**.

- Modelo: `lib/planta-escaleras.ts` → `Dibujo.escaleras` (en el JSON de la
  planta, sin migración). Cada una: arranque `p` (el medio del borde del primer
  escalón), `giro` (hacia dónde sube), forma, vuelta (para qué lado dobla el
  segundo tramo), ancho, pedada, alzada máxima, altura (null = piso a piso del
  piso de la obra), alzadas del primer tramo (null = la mitad), descanso, ojo
  (U), garganta, nariz + perfil, y dos tareas: `tarea` (hormigón) y
  `tareaNariz`.
- `calcularEscalera`: alzadas = techo(altura / alzada máxima), todas iguales.
  Cada tramo de `m` alzadas tiene `m − 1` pedadas (la última alzada llega al
  descanso o al piso). En L el descanso es un cuadrado del ancho del tramo; en
  U cubre los dos tramos y el ojo. Avisa si 2a + p sale de 60–65 cm, si la
  pedada o el ancho no llegan al mínimo del Código (0,26 y 1,20) y si la
  planta no es de ningún piso (toma su altura de piso a techo).
- **El hormigón, escalón por escalón**: cada uno es un prisma de su pedada,
  de su cara de arriba hasta el fondo de la losa rampa, que corre a la
  garganta medida a plomo (`e·√(1 + (a/p)²)`) por debajo de la línea de los
  rincones de los escalones; cortado en el piso o en el fondo del descanso.
  Da la cuenta de siempre (pedada × (a/2 + e/cos α) por escalón).
- **Losa rampa y losa del descanso, cada una con su espesor** (pedido del
  usuario el mismo 17/12, con el 3D en la mano: "puede ser de losa 10 o 12 y
  el descanso también tiene una losa de altura x"): `espesor` es la garganta
  de la rampa y `espesorDescanso` la del descanso (las guardadas antes toman
  el de la rampa). Donde la rampa que llega encuentra el descanso, su fondo
  sigue de largo por debajo hasta cruzarse con el del descanso: una cuña que
  también es hormigón. La que sale del descanso arranca de su fondo.
- **El fondo inclinado en el 3D** (el usuario marcó con una cruz el fondo
  dentado): `Solido.fondo` es la altura del fondo en cada punto de la huella
  (`desde` queda como la más baja). `geometriaDe` arma esa pieza a mano
  (`conFondoInclinado`, con posición, normal y uv como la extruida, para que
  se funda) y `aristasDe` la sabe mirar (`planoPor`): por debajo se ve la losa
  lisa, sin una línea en cada escalón. Controlado: U de 1,20, 17 alzadas en
  3,00 m, descanso 1,20, ojo 0,10, 12 y 12 cm = 1,537 m³ (antes 1,50: la
  cuña del descanso no se contaba) y el volumen dibujado da lo mismo.
- **Nariz**: una por cada escalón y una en el borde del descanso
  (alzadas − 1; no en la llegada al piso de arriba, que es de la losa).
  Metros = narices × ancho. Tarea en ml o por unidad.
- 2D (`EditorPlanta`): herramienta "escalera" en Estructura → Dibujar. Dos
  clics: el arranque y hacia dónde sube (con imán y escuadra). Se dibuja con
  contorno, una línea por escalón, la nariz en gris acero y la línea de huella
  con su flecha. Seleccionar la elige y la arrastra; el panel tiene Girar 90°,
  Subir al revés y Borrar. Va con la capa de vista "estructura". **No entra
  todavía en Copiar/Espejar ni en el rectángulo de Varios** (`piezaDe` la
  deja afuera).
- **Moverla de las esquinas** (pedido del usuario, 17/12/2026: "mover de los
  vértices del perímetro para ubicarla más fácil y detectar las líneas tanto
  de muros como de estructura y guías"): elegida con Seleccionar, muestra un
  cuadradito en cada esquina del perímetro (`CalculoDeEscalera.vertices`),
  como la columna. Se mueve entera: la esquina agarrada es la que se pega.
  Del cuerpo, se pega a dos líneas a la vez si las tiene cerca, cada una por
  su esquina (`correrADosLineas`, en `planta-trazo`); si no, por el
  arranque o la esquina que menos se corrija. `imanDeEscalera` suma a lo de
  siempre los bordes de las losas, las otras escaleras y el cruce de dos
  líneas cualesquiera que pasen cerca.
- `escalones` son las pedadas enteras, para el 2D: las `piezas` están
  partidas donde el fondo de la rampa se quiebra, y dibujarlas mostraba
  líneas que no son escalones.
- 3D (`lib/planta-3d.ts`): clases de sólido "escalera" (hormigón, un poco más
  claro que la losa) y "nariz" (acero), las dos en la capa Estructura. Ficha
  con forma, altura, escalones, tramos, proyección, hormigón y nariz. Sus
  tareas van con proyección y volumen (hormigón) y con metros y unidades
  (nariz), para el avance.
- Cómputo (`delPlano`): un renglón por escalera y piso con `agregarPieza`
  ("E1"), en m³ o —si la tarea va en m²— la proyección; la nariz en otro
  ("E1 · nariz"), en ml o u. Cada piso con su altura de piso a piso. Una
  escalera sin tarea suma a "piezas sin tarea".

## Herramienta Base en el modo Estructura (29/12/2026)

Pedido del usuario, con un croquis de "datos geométricos" y una planta de
bases de un plano: "me gustaría sumar a estructura en el 2D y 3D como
herramienta las bases… la base debería configurar sus lados, su talón, su
tronco, qué tipo de base es si es excéntrica o aislada", y "la columna no está
centrada siempre al centro de la base, eso se debería poder configurar".

Elegido con el usuario:
- **El nivel de fundación es un piso más** en la definición de pisos (ej.
  "Fundación"), con su planta de bases. Las bases van en esa planta; su 0,00
  es el nivel de fundación (el fondo de la base).
- **Las vigas de fundación se hacen con la herramienta Viga** y la platea del
  ascensor con Losa. La columna que apoya en la base se dibuja después con
  Columna: la base se pone suelta.
- **El tronco llega hasta el fondo de la viga de fundación** que pasa por
  encima: su altura no se carga.
- **La limpieza se configura en la misma base**, con su espesor y su propia
  tarea del cómputo ("Hormigón de limpieza", que se crea en el catálogo).
- **Las bases se pegan** una a otra (las de medianera, de a pares), no hay
  base combinada.

- Modelo: `lib/planta-bases.ts` → `Dibujo.bases` (en el JSON de la planta,
  sin migración). Cada una: eje `p` (el de la columna), `giro`, **las cuatro
  cotas del eje a cada borde** (`izquierda`, `derecha`, `arriba`, `abajo`, en
  metros, sin girar), tronco B1 × B2 centrado en el eje, D (`altura`), T
  (`talon`), `limpieza` (espesor; 0 sin limpieza), `tarea` (base + tronco,
  m³) y `tareaLimpieza` (m³ o m²).
- **El corrimiento se carga como en el plano**: A1 = izquierda + derecha, A2
  = arriba + abajo. Una cota igual a medio tronco es un lado **al ras**: el
  tronco toca el borde y esa cara de la pirámide va a plomo, sola, en el 2D,
  el 3D y el cómputo. **El tipo no se guarda**: se deduce (`tipoDeBase`):
  ningún lado al ras es aislada (centrada o "columna corrida"), uno es de
  medianera, dos que se tocan es de esquina. En el panel el tipo es un atajo
  (`cotasPorTipo`) que acomoda las cotas sin cambiar A1 ni A2; cambiar A1/A2
  (`conLados`) o el tronco (`conTronco`) mantiene al ras los lados que lo
  estaban.
- `calcularBase`: el hormigón de la pirámide es el del **prismatoide**,
  h/6 · (abajo + arriba + 4 · el del medio), exacto aunque el tronco esté
  corrido. Base = A1·A2·T + pirámide; tronco = B1·B2·(fondo de viga − D).
  Controlado con una base de 1,20 × 1,20, D 60, T 30, tronco 25 × 25: 0,612
  m³ de base; los sólidos del 3D suman lo mismo que la fórmula.
- `troncosHasta` (en `planta-estructura.ts`): de cada base, el fondo más bajo
  de las vigas (no tabiques) que pisan su tronco; sin viga, la cara de arriba
  de la estructura (`pisoAPiso − bajoNpt`, o el techo de la planta), que es
  donde arranca la columna de la planta de arriba. Devuelve también la
  columna de hormigón que tiene encima, para el C1/C2 del rótulo.
- 2D (`EditorPlanta`): herramienta "base" en Estructura → Dibujar. Un clic en
  el eje; la base que va a salir sigue al puntero y **se pega por sus
  bordes** (`ubicarBase`: contra dos líneas a la vez con `correrADosLineas`,
  si no por el eje o la esquina que menos se corrija; atraen lo de siempre,
  las otras bases y los bordes de las losas). Se dibuja como en la planilla:
  contorno, aristas de la pirámide, tronco rayado, eje, rótulo (B1, A1/A2,
  D/T, B1/B2 y C1/C2 si tiene columna) y las cotas del eje a cada borde, del
  lado que no da a la medianera; en la de medianera de abajo el rótulo va
  debajo. Seleccionar la elige, la arrastra entera o de una esquina (la que
  se agarra es la que se pega). **No entra todavía en Copiar/Espejar.** Las
  tareas del molde arrancan con la del catálogo que diga "Bases" (m³) y la
  que diga "limpieza" y "hormigón".
- 3D: clases "base" y "limpieza" (capa Estructura). Las caras de la pirámide
  son prismas con **la tapa inclinada** (`Solido.techo`, como `fondo` pero
  arriba): `conFondoInclinado` y `aristasDe` los saben armar. Ficha con tipo,
  A1 × A2, D/T, tronco, columna, nivel, hormigón y limpieza; las tareas van
  con superficie y volumen para el avance.
- Cómputo (`delPlano`): un renglón por base y piso ("B1") en m³, y la
  limpieza aparte ("B1 · limpieza") en m³ o m². Una base sin tarea suma a
  "piezas sin tarea".
- **Tronco en cuña** (pedido del usuario, 29/12/2026: "el tronco puede
  tener una medida inferior y otra superior"): `troncoAnchoArriba` y
  `troncoProfundidadArriba` (null = igual que abajo; nunca más ancho que
  abajo). Se angosta hacia el eje, salvo del lado al ras de la medianera, que
  sigue a plomo (`troncoDeArriba`). El hormigón del tronco también es un
  prismatoide; en el 3D las caras van con la tapa inclinada, como las de la
  pirámide. La viga y la columna se buscan sobre el tronco de arriba
  (`huellaDeTronco`). El rótulo suma "B1/B2 sup.".
- **Esquema en el panel** (`EsquemaDeBase`): planta y corte dibujados con
  las medidas cargadas, con las letras de los campos.
- **A1 y A2 quedan fijos al cambiar una cota** (pedido del usuario,
  29/12/2026): al cargar Arriba, Abajo toma lo que falta para A2, y lo mismo
  con Izquierda y Derecha para A1 (`conCota`). Así se corre la columna dentro
  de la base sin cambiar su tamaño. Ninguna cota baja de medio tronco: a lo
  sumo queda al ras. Para cambiar el tamaño están A1 y A2.
- **"=" entre cada par de cotas** (pedido del usuario, 29/12/2026): entre
  Izquierda y Derecha, y entre Arriba y Abajo, un botón las iguala —la
  columna al centro en ese sentido, sin cambiar A1 ni A2—
  (`igualarCotas`). Apagado si ya son iguales. Probado en LAR III, B5, en
  una pestaña aparte y sin guardar: 0,80 / 0,20 → 0,50 / 0,50.
- **Las bases se copian y se espejan** como columnas y vigas (pedido del
  usuario, 29/12/2026: "para agilizar el armado"): una base elegida tiene
  "Copiar y espejar" en el panel, el rectángulo y Shift+clic las toman (por
  su contorno, con Estructura a la vista) y van con Ctrl+C / Ctrl+V. La copia
  conserva todas las medidas y tareas, sigue la numeración (B13 → la que
  siga a la más alta) y se pega por su eje. Espejada cambia izquierda ↔
  derecha; si queda dada vuelta (media vuelta), se guarda con giro 0 y
  arriba ↔ abajo, que es como se lee en el panel (`lib/copiar-elementos.ts`).
  Probado en LAR III, Bases, en una pestaña aparte y sin guardar.
- Pendiente: que una columna dibujada sobre una base arranque sola en la
  punta del tronco (hoy hay que darle su "Desde NPT"); si se superponen, su
  hormigón se cuenta dos veces.

## Plano de base desde un DWG o DXF (29/12/2026)

Pedido del usuario: "quiero poder cargar archivos DWG (en vez de, o además
de, PDF) como plano de base en el editor de plantas, para armar el 2D y el
3D más rápido", con las líneas del DWG como vectores para que el imán se
pegue a ellas, y la escala saliendo sola de las unidades del archivo.

Elegido con el usuario, entre leerlo en el navegador, aceptar sólo DXF o
convertirlo en el servidor: **leerlo en el navegador con libredwg en
WebAssembly** (`@mlightcad/libredwg-web`). Lee DWG desde R13 hasta el formato
2018, que es en el que guarda AutoCAD hasta hoy, y también DXF. Probado con
los DWG del usuario, de 2007 (AC1021) y de 2013 (AC1027).

- **Peso y licencia.** El wasm pesa 7,9 MB y se baja recién cuando alguien
  elige un DWG o un DXF (import dinámico en `lib/leer-cad.ts`, como pdf.js).
  Turbopack lo empaqueta solo: no hay nada en `public/` ni en `next.config`.
  **libredwg es GPL-3.0**: se manda al navegador el wasm del paquete tal cual.
  Para una herramienta interna no cambia nada; si algún día la app se vende a
  terceros, hay que revisarlo.
- **Lo que se lee** (`aplanarCad` en `lib/planta-dwg.ts`): del espacio modelo,
  líneas, polilíneas (LW y 2D/3D, con arcos por comba), arcos, círculos,
  elipses, splines (de Boor, con pesos), SOLID y los **bloques**, con su
  base, escala, giro, grilla y anidados (hasta 12 niveles). Lo de un bloque
  en la capa 0 toma la capa de su inserción. Una normal hacia abajo espeja la
  X. Todo queda en segmentos rectos por capa. Las esquinas reales (puntas,
  vértices y centros de círculos) se guardan aparte, sin los puntos
  intermedios de un arco. Los textos (TEXT, MTEXT, ATTRIB) van sólo a la
  imagen. **Las cotas, los rayados, los viewports y las imágenes no se
  traen**: ensuciarían el imán.
- **Alta de planta** (`NuevaPlantaForm` + `ElegirPlantaDelCad`): se elige el
  DWG y se ve todo el espacio modelo. Como un DWG trae casi siempre otras
  plantas, cortes y la carátula, **se arrastra un recuadro** alrededor de la
  planta, que es lo mismo que elegir la página de un PDF. Las capas se
  prenden y se apagan; arrancan apagadas las que vienen así en el archivo y
  Defpoints. Arriba de 150.000 líneas se avisa que conviene apagar capas.
- **La escala no se marca.** La imagen la dibuja la app (`dibujarCad`, lado
  mayor de 4000 px como un PDF), así que se sabe cuántos píxeles mide cada
  unidad del archivo. La escala se guarda a lo ancho del borde de arriba de la
  imagen, con sus metros. Lo único dudoso es la unidad, porque **el INSUNITS
  del archivo miente seguido**: el "Proyecto Libertador" dice milímetros y
  está dibujado en metros. `unidadProbable` toma la del archivo si con ella lo
  elegido mide entre 2 y 300 m; si no, la primera que lo logra, en el orden
  metro, centímetro, milímetro. La pantalla muestra "Lo elegido mide 21,15 ×
  8,62 m" y la unidad se cambia a mano. La escala del archivo le gana a la
  heredada de otra planta.
- **Las líneas se guardan aparte** (`FondoCad`): segmentos, capa por segmento
  y esquinas, en píxeles de la imagen con un decimal. Las esquinas incluyen
  **los cruces entre líneas** (`crucesDeSegmentos`, con grilla; cada cruce se
  cuenta en la celda donde cae, y una celda de más de 400 líneas se saltea
  porque es un rayado). Van en **un JSON comprimido con gzip en Drive**
  (`CompressionStream`), en la columna nueva `plantas.lineas_drive_id`
  (migración `20261229120000_lineas_del_dwg_en_plantas.sql`), y no dentro del
  dibujo: son decenas de miles de números que no cambian, y el dibujo se
  vuelve a guardar en cada cambio. Comprimido por el techo de **4,5 MB por
  pedido en Vercel**: la planta entera del Av. Libertador eran 4,4 MB de
  JSON. Se sirven por `/archivos/<id>` con el mismo permiso que la imagen.
  Borrar la planta las borra de Drive.
- **El imán** (`EditorPlanta`): se bajan al abrir (`DecompressionStream`) y
  se suman a `lineasDeApoyo` y `verticesMenos`, así que atraen en todas las
  herramientas como lo dibujado. **Sus esquinas no guían**
  (`esquinasSinGuia` en `planta-trazo.ts`, un WeakSet que `ajustar` saltea al
  buscar alineaciones): son miles, y siempre habría alguna a la misma altura
  que el puntero. Con "Plano de fondo" oculto no atraen ("oculto no se
  toca").
- **En el editor las líneas se dibujan como vectores** (pedido del usuario,
  29/12/2026: el JPG "se ve muy pixelado para ubicar muros"): un solo
  `<path>` con todas, de grosor fijo en pantalla (`non-scaling-stroke`, así
  no se rehace con el zoom), y los textos como `<text>` (`FondoCad.textos`,
  con su giro en grados de pantalla). Con eso la imagen no se muestra. Las
  plantas subidas antes de guardar los textos no los traen: muestran la
  imagen tenue debajo, por sus textos; subirla de nuevo los trae.
- **Girar el plano gira también las líneas** (`fondoGirado`, el mismo giro
  que `planoGirado`) y las reemplaza en Drive. Si todavía no cargaron, no deja
  girar: quedarían derechas debajo del plano girado.
- **Fuera por ahora**: sumarle un DWG a una planta que ya existe hecha desde
  un PDF (habría que alinear los dos), MLINE y textos como algo a lo que
  pegarse.

## Nivel de la losa: desde dónde y a qué cara (29/12/2026)

Pedido del usuario: "para las losas se debería poder elegir desde dónde se
toma el nivel … si desde la parte superior o inferior de la losa".

- Cada losa dice **desde dónde se mide** (`Losa.nivelDesde`): del piso
  terminado que sostiene, con `bajoNpt` —lo de siempre, y lo que tienen las
  losas de antes—, o del NPT de esta planta, con `nivel` (con su signo). Y
  **qué cara queda en ese nivel** (`Losa.nivelDe`): la de arriba o el fondo.
  Una losa de fundación se carga con fondo 0 desde el NPT de la planta.
- `nivelesDeLosa` recibe lo propio de la losa (`nivelPropioDeLosa`); sin
  valor propio va con lo de toda la planta, que es siempre la cara de arriba
  desde el piso que sostiene.
- **Cambiar de referencia no mueve la losa**: el número se vuelve a contar
  desde lo nuevo (con la medida de `medirEstructura`). Si va con lo de la
  planta, sólo cambia la elección.
- El 3D muestra el campo que corresponde (`bajoNpt` o `nivel`), con su
  nombre; `planta-edicion` acepta `nivel` con signo.
- El panel de la losa quedó más prolijo: Espesor y Nivel en un par de
  rótulos cortos, y debajo "Nivel medido desde" y "Hasta" a todo el ancho;
  la medida dice "Fondo a cara de arriba".
- Probado en LAR III, Bases, L01, en una pestaña aparte y sin guardar: a "NPT
  de la planta" quedó en −0,90 a −0,30 con nivel −0,3; a "Fondo", −0,9; con
  0, de ±0,00 a +0,60; y de vuelta a "Piso de arriba", −2,2 sin moverse.

## Medir en el 3D: imán a esquinas y bordes (29/12/2026)

Pedido del usuario: en el 3D "falta una herramienta Medir, fundamental para
ver medidas y cosas". Medir ya estaba desde el 01/12/2026, pero era un botón
chico abajo, en la barra de estado, que no se encontraba; se pegaba sólo a
los vértices del triángulo tocado (15 cm) y no mostraba nada antes de tocar
ni la medida en el modelo. Elegido con el usuario: **el imán a esquinas y a
bordes**, y **varias medidas que quedan hasta borrarlas** (en vez de una por
vez, como el 2D).

- **El botón** va arriba, al lado de Ver / Avance / Pintar, y puesto se ve en
  el violeta de Medir del 2D (`VIOLETA`, el mismo color). Toda la regla es
  violeta: puntas, recta, catetos y número.
- **El imán** (`pegarLaRegla`): primero la esquina que se vea a menos de 12 px
  del mouse; si no hay, el punto más cercano de un borde a menos de 9 px; si
  no, donde el rayo da en la cara. Se mide en **píxeles de pantalla**, como el
  imán del 2D, así que pega igual de lejos que de cerca: lo que un punto se
  aparta del rayo dividido lo lejos que está es un ángulo, sin proyectar
  nada. Las esquinas y los bordes son **las aristas que dibuja el 3D**
  (`aristasVistas`, juntadas en coordenadas del mundo cada vez que se arma
  el edificio, así que siguen a los pisos que se miran y a las capas
  prendidas) más los vértices del triángulo tocado, porque donde se juntan
  dos cosas del mismo material no hay arista pero sí esquina. **Lo tapado no
  atrae**: lo que queda antes de la cara tocada, o en ella, se ve; lo que
  queda más atrás se confirma con un rayo hasta el punto (como mucho cuatro
  por vez).
- **Antes de tocar** se ve dónde caería el punto: lleno en una esquina, un
  aro con su centro en un borde, un aro solo en una cara (`marcaDeLaRegla`,
  del mismo tamaño en pantalla a cualquier distancia). La barra de abajo dice
  "En una esquina · nivel +3,06". **Con el primer punto puesto** la medida
  sigue al mouse, punteada como en el 2D, con su número en el medio y en la
  barra el total, en planta y en altura. Eso se escribe directo en el DOM y
  en la escena (`lecturaEnVivo`, el grupo `guia`), sin pasar por React:
  rehacer la pantalla en cada cuadro del mouse sería lento.
- **Las medidas tomadas quedan** (`medidas`), con sus catetos punteados si
  van en diagonal y su número en el medio (`rotuloDeNivel` en violeta y
  centrado), por encima de todo para que no las tape un muro. Quedan aunque
  se guarde la regla, hasta "Borrar las N medidas" (abajo a la derecha) o
  Supr, que borra la última. La barra de abajo dice la última: total, en
  planta, en altura y **de qué nivel a qué nivel** (`formatNivel`). No se
  guardan ni pasan por la base; recargar las borra.
- **Teclas** (en la ventana, salvo escribiendo en un campo): Esc suelta el
  punto empezado y, si no hay, guarda la regla; Supr borra la última medida.
  En una pantalla angosta la ayuda de las teclas es lo primero que se achica.
- **Costo**: en Andonaegui (cinco pisos dibujados) buscar dónde se pega
  tarda 4,6 ms por cuadro en promedio, con picos de 20 ms cuando hay que
  confirmar con rayos lo que queda detrás.
- Probado en local, sin guardar nada: en LAR III (Bases), de la esquina de
  la losa a lo alto de una columna, 9,95 m (9,74 en planta, 2,03 en altura,
  de −1,90 a +0,13), con su cateto; Supr borró la segunda medida, Esc soltó
  un punto empezado y guardó la regla, y la medida siguió dibujada hasta
  "Borrar la medida". Y en Andonaegui, por la junta de la fachada, de losa a
  losa: 2,93 m, en planta 0,00, pegado al borde.

## Enderezar el plano con una línea (29/12/2026)

Pedido del usuario: "cuando calco las plantas se ven mal, no se alinea
correctamente en la vertical" (calcando Vigas de Fundación contra Planta
Baja, en LAR III). No era la escala ni el calco: **la Planta Baja vino del
DWG torcida 0,44°** —todas sus líneas largas, entre 0,437° y 0,440°— y Vigas
de Fundación derecha (0,000°). El calco sólo se corre y gira de a cuartos:
con el punto guía encima, del otro lado del plano la medianera se separaba
25 píxeles de la imagen. Elegido con el usuario, entre esto y un calco con
giro libre: **enderezar el plano torcido**, que además deja dibujar derecho.

- **"Enderezar con una línea"**, debajo de ↺ / ↻ Girar 90°, en la solapa
  Planta ("Orientación del plano") y al calcar. Es una herramienta
  (`"enderezar"`) que no va en la caja: dos clics sobre una línea que
  tendría que ser derecha —una medianera, el frente—, con el imán a esquinas
  y líneas pero **sin la escuadra ni las alineaciones**, que la dejarían
  derecha de antemano (también se esconde "A escuadra"). Calcando, el calco
  sigue a la vista. Esc o "Cancelar" vuelven a Punto guía o a Seleccionar.
- **Manda la línea del plano** (`enderezarPorLinea`): si los dos puntos caen
  a menos de un imán de una misma línea del DWG o de un muro, de al menos la
  mitad de largo, se toma el ángulo de esa línea y no el de los clics. De
  lejos el imán puede pegar cada punta a otra cosa: probado, dos clics de
  punta a punta dieron 0,61° y con la línea 0,44°. Las auxiliares no
  cuentan, que son derechas siempre. Sin línea (un PDF sin nada dibujado),
  valen los dos puntos.
- Pregunta antes ("La línea del plano está torcida 0,44°. ¿Girar el plano
  0,44° a favor del reloj para dejarla horizontal?") y gira lo que falta
  hasta la horizontal o la vertical más cercana, **con todo lo dibujado
  encima**, y se guarda en el momento, como Girar 90° (`girarElPlano`, la
  misma acción `girarPlano`). El giro guardado (`Dibujo.giro`) queda como
  estaba: la planta gira esas décimas en el edificio, que es lo que se
  quería corregir. Con menos de 0,01° dice que ya está derecha.
- **El giro acepta cualquier ángulo**: `girarLibre` (exacto de a cuartos,
  con seno y coseno si no) y `marcoGirado` (el corrimiento y el tamaño
  nuevo: la imagen crece lo justo para que entren sus cuatro esquinas, que
  quedan en blanco; 4000 × 1288 enderezada 0,44° da 4010 × 1319), en
  `lib/planta-dibujo.ts`. Los usan `planoGirado`, `fondoGirado` (las
  líneas y los textos del DWG) y el lienzo que gira la imagen. Las
  auxiliares siguen horizontales o verticales y pasan por donde fue a parar
  su medio.
- **Arreglado de paso**: `planoGirado` no movía las bases, las escaleras
  ni los tramos de herrería —se sumaron después que el giro—, así que
  girar de a cuartos una planta que los tuviera los dejaba en otro lado.
  Ahora van con el plano, y las bases y las escaleras suman el giro al
  suyo, como las columnas.
- Probado con números (las funciones transpiladas y llamadas sueltas): la
  medianera de la PB queda con 0,000 de pendiente y el mismo largo, la
  escala mide igual, todo queda adentro de la imagen nueva, las líneas del
  DWG caen donde el dibujo, y de a cuartos da exactamente lo de antes. En el
  navegador, en la Planta Baja de LAR III y en una pestaña aparte: los dos
  clics, la pregunta con 0,44° y Cancelar, y Esc vuelve a Seleccionar sin
  dejar nada sin guardar. **El giro de verdad no se probó**: escribe en la
  base y en Drive, y es del usuario hacerlo en su planta.

## El calco, nítido con las líneas del DWG (29/12/2026)

Pedido del usuario: "cuando muestro el plano que se calca de fondo queda
muy pixelado". El calco dibujaba sólo la imagen de la otra planta (4000 px
de ancho), que de cerca se desarma; el plano propio ya se veía nítido porque
encima van sus líneas del DWG como vectores.

- Al elegir "Calcar contra …" (`calcarContra`) se bajan las líneas del DWG
  de esa planta, si salió de uno (`calco.lineas`, que arma la página con su
  `lineasDriveId`), y se dibujan en magenta con el grosor fijo en pantalla,
  dentro del mismo grupo que ya corre, gira y escala el calco. Si traen los
  textos, la imagen no se dibuja; si no, queda tenue debajo. Mientras
  llegan, o si no se pueden abrir, se ve la imagen como antes. Un calco de
  PDF sigue con la imagen.
- La bajada y el dibujo son los mismos del plano propio, sacados a dos
  funciones sueltas al final del editor: `bajarFondoCad` y
  `dibujarFondoCad(fondo, colorDeLíneas, colorDeTextos)`. No hay hooks
  nuevos: un estado (`lineasDelCalco`, con la url de la que son) y la
  bajada en el clic.
- Probado en Vigas de Fundación calcando Planta Baja (LAR III), en una
  pestaña aparte y sin guardar: 3085 líneas y 8 textos en magenta, sin la
  imagen, y de cerca se ven finas. Quedó "Guardado".

## El 3D apila por el punto guía aunque falte en algunas (29/12/2026)

Pedido del usuario: "en planta está todo alineado Planta Baja con Bases y
Vigas de Fundación, pero en el 3D se ve desfasado". En LAR III faltaba el
punto guía en Planta tipo, Planta 4° y Terraza, y con una sola sin él el 3D
apilaba **todas** por la esquina de su huella. Bases y Vigas no ocupan lo
mismo —las zapatas, las vigas—, así que sus esquinas no coincidían: la
columna de Vigas quedaba corrida del tronco de su base.

- Ahora las que tienen punto guía van siempre por él, y la que no lo tiene
  apoya la esquina de su huella, girada por su `Dibujo.giro`, en la esquina
  de las que sí, ya alineadas (`esquinaDeLasGuiadas`, en
  `lib/planta-3d.ts`). `modeloDePlanta` recibe en `porGuia` `true`, `false` o
  `{ esquina }`. Si ninguna tiene punto guía, todo sigue como antes.
- Lo mismo en el 3D de venta (`getEdificioDeVenta`), que tiene que caer
  igual. El aviso del 3D dice "Sin punto guía, van por su esquina: …".
- Probado en el 3D de LAR III, leyendo el modelo que manda la página: la
  columna de Vigas (x −8,855 a −8,155, y −1,269 a −1,129) cae sobre el
  tronco de su base (−8,854 a −8,154, −1,27 a −1,14), al milímetro.

## Nivel de la viga: con signo y a qué cara (30/12/2026)

Pedido del usuario, con la ficha de viga de Archicad al lado: "hay que tener
una referencia desde dónde se toma el nivel … las vigas de fundación se
encuentran a −0,30 m; si la viga tiene 40 cm, ¿cómo se ubica con respecto a
ese nivel?". La viga tenía sólo "Cara de arriba (m)", sin signo
(`CampoMetros desdeCero`): no decía desde dónde, y una de fundación no se
podía bajar del piso.

- **Desde dónde**: siempre el NPT de la planta (`Viga.nivel`, ahora con su
  signo, `CampoNivel`). La nota lo dice, con el nivel de la planta en la obra
  entre paréntesis si es de un solo piso.
- **A qué cara** (`Viga.nivelDe`, "arriba" | "fondo"; las de antes, arriba):
  el desplegable "Medido a". La cuenta está en `caraDeArribaDeViga`
  (`lib/planta-estructura.ts`), que usa `medirEstructura`. **Cambiar de cara
  no mueve la viga**: el número se vuelve a contar, como en la losa. Vacío,
  va con su losa como siempre.
- Abajo, "Fondo a cara de arriba" (sobre el NPT de la planta) y **"En la
  obra"**, lo mismo sumado al nivel de la planta: una de 40 con la cara de
  arriba en 0 en una planta a −0,30 lee −0,70 a −0,30.
- El 3D nombra el campo por su cara, como el de la losa.
- No se hizo: que el molde de Viga lleve el nivel, para dibujar varias de
  fundación ya ubicadas; ni la referencia en columnas y tabiques, que ya
  tienen "Desde NPT" con signo.
- Probado: tipos, y el panel en V-122 de Vigas de Fundación (LAR III), sólo
  mirando: nivel 0,4 a la cara de arriba, ±0,00 a +0,40, en la obra −0,30 a
  +0,10. **No se probó cambiar el nivel ni la cara**: el editor guarda solo.

## Hasta dónde llega el tronco de la base (30/12/2026)

Pedido del usuario: "en las bases tampoco tengo hasta dónde llega el tronco
con respecto al nivel de piso terminado". El tronco subía solo hasta el fondo
de la viga que lo pisa **en la misma planta**; en LAR III las vigas de
fundación están en otra planta (Vigas de Fundación), así que en Bases no hay
viga y el tronco se iba hasta la cara de arriba de la estructura: +2,63 sobre
una planta a −2,50, o sea +0,13 en la obra, por encima de las vigas.

- `Base.troncoNivel` (null = solo, como antes): hasta dónde llega, en metros
  sobre el NPT de la planta, que es el fondo de la base. Lo aplica
  `troncosHasta`, así que vale igual en el 2D, el 3D y el cómputo. Va en el
  molde: las bases nuevas salen con el de la última.
- En el panel, bajo el tronco: **"Llega hasta (m)"** con signo; vacío, se lee
  ahí el que sale solo. Al lado, cuánto sube; abajo, **"En la obra, fondo a
  tronco"** si la planta es de un solo piso.
- La nota ya no dice que es "el fondo de la viga" cuando no hay viga.
- Pendiente: que el tronco busque solo la viga de la planta de arriba; y la
  ficha del 3D no deja cambiarlo (sólo lo muestra en "Nivel").
- Probado: tipos, y el panel en una base de Bases (LAR III), sólo mirando:
  vacío, +2,63, sube 168 cm, en la obra −2,50 a +0,13. **No se probó
  escribir el nivel**: el editor guarda solo.

## El tronco corta en la viga de la planta de arriba (30/12/2026)

Pedido del usuario, mirando en el 3D el tronco atravesar la viga: "esas
intersecciones entre viga de fundación y base se computan una sola". El
tronco sólo veía las vigas de su propia planta; con las de fundación en otra
(LAR III: Bases a −2,50, Vigas de Fundación a −0,30) seguía de largo y el
nudo se contaba en la viga y en el tronco. **La regla**: el nudo es de la
viga; el tronco va hasta su fondo.

- `troncosHasta` recibe además `deArriba`: las vigas del **piso que está
  justo encima** en la definición de pisos, ya en el plano de las bases. Gana
  el fondo más bajo entre las propias y las de arriba; `Base.troncoNivel`, si
  está, sigue mandando.
- Cómo se llevan de un plano al otro (`lib/planta-estructura.ts`):
  `vigasEnObra` las pasa a metros del edificio —alrededor del punto guía,
  giradas por `Dibujo.giro`, igual que el 3D— con el fondo en el nivel de la
  obra; `alPlanoDe` las trae al plano de otra planta. `vigasSobre` hace todo
  para el 3D, el cómputo y el avance (`marcarEnElPlano`); el editor recibe
  las de `vigasDelPisoDeArriba` y las convierte él, porque su punto guía y
  su escala pueden cambiar mientras se dibuja.
- **Hacen falta el punto guía y la escala en las dos plantas**, y que las
  dos estén en la definición de pisos. Si falta algo, como antes.
- Sólo mira un piso hacia arriba, y la columna sobre la base sigue sin
  descontarse (pendiente de la sección de Bases).
- Probado con las funciones reales y datos armados (dos plantas con guías
  distintas, la de vigas girada 90°): la base bajo la viga corta en 1,80, la
  de afuera sigue en 2,20 y la que tiene el nivel a mano lo conserva. El pase
  al cómputo no se corrió.
- **Ojo, corrección**: el mismo día se anotó acá que en LAR III "las 19
  bases quedan en +2,20" por este corte. No era prueba de nada: las 19
  tienen `troncoNivel` 2,2 cargado a mano, que gana siempre. Con las vigas
  como están guardadas (fondo en −0,70 y −0,75 de la obra, o sea 1,80 y 1,75
  sobre Bases), las bases que tienen una viga encima se meten 40 cm en ella
  mientras tengan el 2,2: hay que vaciarles "Llega hasta".

## Unir varias vigas en un punto (30/12/2026)

Pedido del usuario, con cuatro vigas de fundación que llegan a una columna
cada una hasta la cara: "en vigas faltaría una herramienta que las una
todas". Esquina une de a dos; acá son tres o cuatro en un nudo.

- Con **dos o más vigas elegidas** (rectángulo o Shift+clic), el panel suma
  la sección "Vigas" con **"Unir las N en un punto"**. Lleva la punta más
  cercana de cada una al cruce de sus líneas, exacto: con la punta
  compartida, `huellaDeVigaUnida` llena el nudo. Se deshace con Ctrl+Z.
- `unirEnUnPunto` (`lib/planta-trazo.ts`, al lado de `unirEnEsquina`): con
  dos, el cruce; con más, el punto más cerca de todas las líneas (mínimos
  cuadrados), que es el que menos tuerce a cada una. El nudo se busca primero
  de a pares —el cruce al que llegan más puntas—: una viga elegida de más
  tiraría del cruce de todas. Las que quedan a más de 1,5 m no se mueven.
- Avisa cuánto se corrió de su línea la que más (si pasa de medio
  centímetro) y cuáles quedaron lejos. El aviso usa el estado de Esquina
  (`avisoDeEsquina`), a propósito: un hook nuevo rehace el editor en caliente.
- Lo que se une es la **línea de referencia** de cada viga, que puede ser su
  eje o una cara: dos en línea marcadas por caras opuestas no quedan
  alineadas por unirlas.
- Probado con números: cuatro que paran a 10 px de un nudo quedan en un
  punto, corridas medio píxel; dos dan el cruce exacto; dos paralelas, nada;
  una lejos queda afuera. En el navegador sólo se vio el botón con dos vigas
  elegidas: **no se apretó**, el dibujo es del usuario.

## Las vigas se unen en inglete, sin diente (30/12/2026)

Pedido del usuario, mirando el nudo de V-121 con una diagonal: "en las
uniones se debería recortar ese diente". `huellaDeVigaUnida` estiraba la
punta a escuadra lo que asomaba el ancho de la otra: en ángulo recto llena el
rincón justo, pero una viga que llega en diagonal sacaba una esquina por
fuera de la cara de la otra, y del otro lado no llegaba.

- Ahora **cada costado de la viga va hasta donde corta la cara de afuera de
  la otra**: la punta queda en inglete sobre esa cara. En ángulo recto da
  exactamente lo de antes. Si en la punta hay varias, hasta la primera cara
  que encuentra, para no asomar por ninguna. Con una casi en línea (menos de
  unos 11°) no hay cara que cruzar cerca y sigue como antes.
- **Siguen siendo cuatro puntos en el mismo orden**: los lados que se marcan
  vistos (`vistas`, por número de lado) no cambian. No se recorta el
  polígono a propósito: eso sumaba lados.
- Cambia apenas el hormigón y el encofrado de las vigas en diagonal: el
  largo sale del área de la huella. Lo ya pasado al cómputo no se mueve
  hasta volver a pasarlo.
- Los muros (`cuerpoDeMuro`) tienen su propia cuenta y no se tocaron.
- Probado con números: L a 90° por el eje, igual que antes; una diagonal
  contra una horizontal marcada por su cara, la diagonal termina al ras
  (y = 0) y la horizontal en inglete; dos en línea, sin cambio. Y en Vigas
  de Fundación (LAR III), en el nudo de V-121: el diente ya no está.

## Pasar una columna a otra planta (30/12/2026)

Pedido del usuario, con el panel de columna de Archicad de referencia: "una
columna la dibujo en vigas de fundación y la tengo que cambiar a planta
baja; ese cambio se debería poder hacer desde el elemento".

- En el panel de la columna hay un selector **Planta**, con las plantas de
  la obra y el NPT de sus pisos. Elegir otra **pasa la columna a esa
  planta**, en el mismo lugar del edificio, y la saca de ésta. Pregunta
  antes, porque se guarda en el momento.
- La cuenta va por el punto guía, el giro y la escala de las dos plantas
  (`columnaAlEdificio` / `columnaDelEdificio`, en `lib/planta-estructura.ts`),
  igual que el 3D y las vigas de arriba. Las plantas sin escala o sin punto
  guía aparecen apagadas.
- **Los niveles no se convierten**: "Desde NPT" y "Altura" quedan como
  estaban y pasan a medirse desde el piso de la planta nueva. Es lo que se
  quiere al corregir en qué piso está; no es "mostrarla en otro piso sin
  moverla".
- Son dos guardados: primero se suma en destino (`sumarColumnaAPlanta`, va
  contra lo guardado allá) y después se guarda ésta sin ella. Si falla el
  segundo queda en las dos —se ve y se borra—, nunca en ninguna. Deshacer
  después la trae de vuelta acá sin sacarla de la otra. Si la planta de
  destino está abierta en otra pestaña con cambios sin guardar, al guardarla
  ahí se pisa la columna recién llegada.
- Sólo columnas, de a una. Vigas, losas y bases no tienen el selector.
- Probado con números: ida y vuelta entre dos planos con guía, giro (90°) y
  escala distintos, cae donde tiene que caer y vuelve al mismo punto; sin
  guía o sin escala, no pasa. En el editor se vio el selector en C25 de
  Vigas de Fundación (LAR III), con Planta Baja disponible. **El pase en sí
  no se apretó**: movía una columna del usuario y guardaba.

## Nudos de tres o más vigas (30/12/2026)

El usuario, con cuatro vigas unidas en C22 (Vigas de Fundación, LAR III):
"estas vigas las interseca mal". El inglete de más arriba cortaba cada
costado contra "la primera cara" de **todas** las demás: con dos vigas anda,
con tres o más mezclaba caras de vigas distintas y dejaba puntas torcidas,
en pico, y huecos.

- Con **dos** vigas en la punta sigue la cuenta de antes, sin tocar.
- Con **tres o más**, `nudoDeVigas` (en `lib/planta-estructura.ts`) las
  ordena al girar alrededor del nudo y corta cada costado contra el de la
  **vecina** de ese lado: es el contorno de verdad. Con la vecina en línea,
  ese costado termina a escuadra en el nudo.
- Después la punta **avanza derecho para tapar el medio**, hasta la primera
  de: el rincón entre otras dos que le quede adentro del ancho; la cara de
  otra viga por la que saldría (si salen los dos costados, a escuadra en la
  primera salida); o el nudo, si otra viga la sigue en línea. Lo que se
  pisan entre ellas se sigue contando una vez (`medirEstructura`).
- Siguen siendo cuatro puntos, convexos, en el mismo orden.
- Probado con números, muestreando el nudo punto por punto: tres a 120°,
  cruz de cuatro (anchos iguales y distintos), T de tres, tres del mismo
  lado y uno parecido al de C22: todas convexas y sin hueco. Queda un diente
  de milímetros cuando una viga cruza justo el escalón entre dos en línea de
  distinto ancho. En el plano del usuario se leyeron los cuatro polígonos de
  C22: terminan a escuadra en el nudo, sin picos. **No se vio en pantalla**
  (el panel estaba angosto) ni en el 3D.

## Mover la viga entera desde el cuerpo (30/12/2026)

Pedido del usuario: "las vigas se deberían poder mover desde el centro
también, para no mover cada vértice". Con Seleccionar, una viga sólo se
agarraba de sus dos puntas.

- Arrastrarla **del cuerpo** la lleva entera, sin cambiar de largo ni de
  dirección (`Agarre` nuevo, `vigaEntera`). De las puntas se la sigue
  estirando. Vale igual para los tabiques, que son vigas.
- Se pega por sus puntas y por las esquinas de su cuerpo a las esquinas de
  lo demás, a las líneas guía y a las caras derechas (`corrimientoParaPegar`,
  como una superficie).
- **Se mueve sola**: las vigas que comparten una punta con ella no la
  siguen, quedan donde estaban y el nudo se suelta.
- Un clic sin arrastrar sigue siendo sólo elegirla. Una entrada en el
  historial por arrastre.
- Probado en Vigas de Fundación (LAR III), en una pestaña aparte: V137
  arrastrada del medio se corrió entera, y Ctrl+Z la devolvió a su lugar. No
  se guardó nada. El imán al soltar cerca de una esquina no se miró.
- **Un punto lleno en el medio de la viga elegida**, sobre su línea de
  referencia: el usuario probó el arrastre del cuerpo y pidió igual "algo en
  el centro para mover todo junto" —no se veía que se podía—. Agarra lo
  mismo que el cuerpo (`vigaEntera`). Las puntas van huecas y el del medio
  lleno, para distinguirlos. Se comprobó que está dibujado en la viga
  elegida del usuario (v134); arrastrarlo no se probó aparte.

## Medir en el 3D: cruces entre volúmenes y escuadra a una cara (30/12/2026)

Pedido del usuario, midiendo en LAR III un tabique que atraviesa una viga de
fundación: "debería detectar las interferencias de volúmenes, por ejemplo las
verticales, y que detecte la cara de un volumen para medir, por ejemplo ese
tabique hasta la losa". El imán sólo veía las aristas dibujadas y los
vértices del triángulo tocado: donde un volumen pasa por otro de otra clase
no hay arista de ninguno, y el punto caía "en un borde" cualquiera.

Todo en `pegarLaRegla` (`components/Edificio3D.tsx`), con este orden:
esquina → **cruce** → escuadra (con el mouse encima) → borde → **encuentro**
→ **escuadra** (hasta 24 px) → cara.

- **Cruce** (se marca como una esquina, 12 px; la barra dice "Donde se cruzan
  dos volúmenes"): el punto donde una arista de `aristasVistas` perfora el
  plano de la cara tocada, de lado a lado (las que sólo se apoyan ya son
  esquinas). También el rincón donde la cara tocada se junta con otras dos.
- **Encuentro** (como un borde, 9 px; "Donde se encuentran dos caras"): la
  línea en que la cara tocada corta a otra de las que se ven alrededor del
  mouse. Las otras caras salen de seis rayos en un anillo de 9 px
  (`alrededor`), que se tiran sólo si no hubo esquina ni borde. El plano de
  una cara sigue más allá de ella, así que una pared del fondo que se ve por
  al lado no cuenta: lo que se vio de la otra cara tiene que estar a menos
  de 40 px de la línea.
- **Escuadra** ("A escuadra de la cara", un aro con la te invertida): con el
  primer punto puesto, el segundo cae al pie de la perpendicular a la cara
  tocada si el mouse anda a menos de 24 px del pie. Es la distancia del
  punto a la cara: del tabique a la losa, sin buscar a ojo el punto de abajo.
- En los tres el punto tiene que estar **sobre algo que se ve** (`enCara`:
  lo primero que hay en esa dirección está ahí), no en el plano en el aire.
- El primer punto le llega al imán por `medidor.current.desde`.

Probado en LAR III en una pestaña aparte: barriendo el modelo con el mouse
salen "Donde se cruzan dos volúmenes" y "Donde se encuentran dos caras", y
con un primer punto puesto, "a escuadra de la cara" con 0,00 m en planta y
1,60 m en altura. **No probado**: el caso exacto de la captura (tabique,
viga y base) mirado de cerca, ni caras inclinadas (la pirámide de una base).
El costo no se midió bien: en esa pestaña cada movimiento tardaba unos
350 ms también en el vacío, donde lo nuevo no corre.

### La regla y el nivel de piso terminado (30/12/2026)

Pedido del usuario, enseguida de lo anterior: "debería detectar también el
nivel de piso terminado, quizás indicar que está midiendo desde ese nivel".
El NPT no es la cara de nada —queda arriba de la losa—, así que no había
dónde pegarse.

- **El imán** (`pegarLaRegla`, `cotas`): el punto donde una arista cruza la
  altura de un NPT (como una esquina, 12 px, después del cruce) y la línea
  en que la cara tocada la corta (como un borde, 9 px, después de los
  bordes). La barra dice "En el piso terminado · NPT de Planta Baja ±0,00".
  Son los NPT de los pisos que se miran (`nivelesVistos`), **se vean o no
  sus planos azules**: el plano sigue sin ser tocable.
- **Desde dónde se mide**: si el primer punto está justo en un NPT (a 1,5 mm,
  haya caído ahí por el imán o por una esquina que coincide), la barra
  empieza con "Desde el NPT de Planta Baja ±0,00 ·", y si el segundo cae en
  otro, termina con "hasta el NPT de…". En vez de "nivel −0,30" dice el NPT
  cuando lo es, y la medida tomada dice "De NPT de… a NPT de…"
  (`nivelConNpt`).
- De paso, la línea entre dos planos y lo que se aparta del mouse quedaron
  en `lineaEntre` y `sobreLinea`, que usan los encuentros y los niveles.

Probado en LAR III en una pestaña aparte: barriendo salió "En el piso
terminado · NPT de Planta Baja ±0,00"; con el primer punto ahí, "Desde el
NPT de Planta Baja ±0,00 · … · hasta el NPT de Vigas de Fundación −0,30", y
la medida tomada, "De NPT de Planta Baja ±0,00 a NPT de Vigas de Fundación
−0,30". **No probado**: con un solo piso a la vista, ni medir sobre el plano
azul en el vacío (no engancha: ahí no hay nada que tocar).
