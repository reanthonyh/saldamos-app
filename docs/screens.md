# Pantallas de Saldamos

Este documento define el contenido de cada pantalla del MVP: qué información muestra, qué acciones ofrece y qué mensajes aparecen. No define diseño visual ni disposición de elementos.

## Supuestos

- Moneda: soles (S/).
- Los participantes se definen al crear el grupo y no se editan después.
- La interfaz es solo en español.

## Rutas

| Ruta | Pantalla |
| --- | --- |
| `/` | Inicio |
| `/g/:codigo` | Grupo, con las pestañas Gastos, Saldos y Liquidar |
| `/g/:codigo` con código inexistente | Grupo no encontrado |

"Agregar gasto" no es una ruta: es una superposición sobre la pantalla de grupo.

## 1. Inicio (`/`)

**Contenido**

- Nombre de la aplicación.
- Formulario "Crear grupo": nombre del grupo, lista de participantes con un campo para agregar cada uno, y botón "Crear grupo".
- Formulario "Entrar a un grupo": campo para el código y botón "Entrar".
- Lista de grupos recientes con nombre y código, solo si el usuario ya visitó alguno. Se guarda en el navegador.

**Acciones**

- Crear grupo: crea el grupo y lleva a `/g/:codigo`.
- Entrar a un grupo: lleva a `/g/:codigo` si el código existe.
- Abrir un grupo reciente: lleva a su pantalla.

**Validaciones**

- Nombre vacío: "Ponle un nombre al grupo."
- Menos de dos participantes: "Agrega al menos dos participantes."
- Código vacío: "Escribe el código del grupo."
- Código inexistente: "No existe un grupo con ese código."

**Estados**

- Vacío: no se muestra la lista de grupos recientes.
- Cargando: el botón "Crear grupo" muestra "Creando…" y no se puede pulsar otra vez.
- Error al crear: "No pudimos crear el grupo. Inténtalo de nuevo."
- Éxito: redirige a la pantalla del grupo.

## 2. Grupo (`/g/:codigo`)

Las tres pestañas comparten un encabezado.

**Encabezado (en todas las pestañas)**

- Nombre del grupo.
- Código del grupo, con una acción para copiarlo. Como no hay inicio de sesión, el código es la única forma de entrar al grupo.
- Pestañas: Gastos, Saldos y Liquidar.

### 2.1 Pestaña Gastos

**Contenido**

- Lista de gastos, del más reciente al más antiguo. Cada gasto muestra:
  - Descripción.
  - Quién pagó.
  - Monto total.
  - Cantidad de personas entre las que se dividió.
  - Acción para eliminar.
- Botón "Agregar gasto", que abre la superposición de nuevo gasto.

**Acciones**

- Agregar gasto: abre la superposición.
- Eliminar gasto: pide confirmación antes de borrarlo. Al confirmar, el gasto sale de la lista y los saldos se recalculan.

**Mensajes**

- Gasto de ejemplo en la fila: "Pagó Ana · dividido entre 4".
- Confirmación de eliminación: "¿Eliminar este gasto? Los saldos se recalcularán."

**Estados**

- Vacío: "Aún no hay gastos. Agrega el primero."
- Cargando: se muestran tres filas de marcador de carga.
- Error al cargar: "No se pudieron cargar los gastos." con la acción "Reintentar".
- Error al eliminar: "No se pudo eliminar el gasto. Inténtalo de nuevo." El gasto sigue en la lista.
- Éxito: la lista se actualiza sin mensaje adicional.

### 2.2 Pestaña Saldos

**Contenido**

- Una fila por participante, con:
  - Nombre.
  - Total pagado.
  - Total que le corresponde pagar.
  - Saldo final, con texto explícito.
- Total al pie, que siempre debe mostrar S/ 0.00.

**Textos de saldo**

- Saldo negativo: "Debe S/ 20.00".
- Saldo positivo: "Le deben S/ 20.00".
- Saldo cero: "Está al día".

El saldo siempre se expresa con texto, no solo con un color o un signo.

**Estados**

- Cargando: filas de marcador de carga.
- Error: "No se pudieron calcular los saldos." con la acción "Reintentar".
- Vacío y éxito: no aplican, porque un grupo siempre tiene al menos dos participantes.

### 2.3 Pestaña Liquidar

**Contenido**

- Lista de transferencias en lenguaje natural, por ejemplo: "Ana paga a Luis S/ 20.00".
- Nota al pie: "Se muestran como máximo n−1 transferencias, donde n es el número de participantes."

**Estados**

- Vacío (todos los saldos en cero): "Todo saldado. Nadie debe nada."
- Cargando: dos filas de marcador de carga.
- Error: "No se pudo calcular la liquidación." con la acción "Reintentar".

## 3. Agregar gasto (superposición)

Se abre desde la pestaña Gastos y no cambia la ruta.

**Contenido**

- Título: "Agregar gasto".
- Campo Descripción.
- Campo Monto (S/).
- Selector "¿Quién pagó?", con los participantes del grupo.
- Lista de casillas "¿Entre quiénes dividimos?", con todos los participantes marcados por defecto.
- Vista previa del reparto, que aparece cuando el monto es válido. Indica cuánto le toca a cada persona y quién recibe el centavo sobrante. Por ejemplo: "S/ 33.34 cada uno. El centavo sobrante va a Ana."
- Acciones: "Cancelar" y "Guardar gasto".

**Validaciones (en línea, mientras se escribe)**

- Descripción vacía: "Describe el gasto."
- Monto en cero o vacío: "El monto debe ser mayor que cero."
- Ninguna persona seleccionada: "Selecciona al menos una persona."

El pagador puede estar o no entre las personas seleccionadas.

**Estados**

- Vacío: campos en blanco y sin vista previa.
- Cargando: el botón "Guardar gasto" muestra "Guardando…" y se deshabilita.
- Error del servidor: "No se pudo guardar el gasto. Tus datos siguen aquí, inténtalo de nuevo."
- Éxito: la superposición se cierra y el gasto aparece en la lista.

## 4. Grupo no encontrado

**Contenido**

- Mensaje: "No encontramos este grupo. Revisa el enlace o el código."
- Enlace para volver a Inicio.

## Reglas comunes

- Cada pantalla implementa sus estados de vacío, cargando, error y éxito, cuando apliquen.
- Los textos de esta especificación son los que se muestran en la interfaz. No se agregan textos adicionales.
- Ningún estado se comunica solo con color o con un icono.
